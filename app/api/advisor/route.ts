import { NextRequest, NextResponse, after } from 'next/server'
import Anthropic from '@anthropic-ai/sdk'
import { z } from 'zod'
import { createServerSupabaseClient, createServiceClient } from '@/lib/supabase-server'
import { checkAIQuota, ensureProfileForUser } from '@/lib/quota'
import { anthropic, ADVISOR_SYSTEM_PROMPT, SAFETY_DISCLAIMER } from '@/lib/anthropic'
import { ADVICE_TYPE_VALUES, FIELD_LIMITS } from '@/lib/domain'
import { getClientIp, jsonError, parseJson, rateLimit } from '@/lib/api'
import { ADVISOR_STREAM_TYPE, encodeAdvisorEvent, type AdvisorEvent } from '@/lib/advisor-stream'
import { logServerError } from '@/lib/logging'
import type { AIAdvice } from '@/types'

/** An error whose message is meant for the user. */
class AdvisorError extends Error {}

const advisorSchema = z.object({
  situation_id: z.string().uuid(),
  question: z.string().trim().min(1).max(FIELD_LIMITS.advisorQuestion),
  advice_type: z.enum(ADVICE_TYPE_VALUES).default('general'),
  tone: z.enum(['gentle', 'brutal', 'therapist', 'best_friend']).default('gentle'),
  mode: z.enum(['advice', 'draft_reply', 'analyze_message']).default('advice'),
  message_text: z.string().trim().max(6000).optional().default(''),
})

export async function POST(req: NextRequest) {
  const supabase = await createServerSupabaseClient()
  const { data: { user } } = await supabase.auth.getUser()

  if (!user) return jsonError('Unauthorized', 401)

  await ensureProfileForUser(user)

  const limit = rateLimit(`advisor:${user.id}:${getClientIp(req)}`, 30, 60 * 60 * 1000)
  if (limit.limited) return jsonError('AI advisor rate limit reached. Try again later.', 429)

  const canUse = await checkAIQuota(user.id)
  if (!canUse) {
    return NextResponse.json(
      { error: 'AI advice limit reached. Upgrade to Pro for unlimited advice.' },
      { status: 403 }
    )
  }

  const parsed = await parseJson(req, advisorSchema)
  if (parsed.error) return parsed.error

  const serviceClient = createServiceClient()

  const { data: situation } = await serviceClient
    .from('situations')
    .select('*')
    .eq('id', parsed.data.situation_id)
    .eq('user_id', user.id)
    .single()

  if (!situation) return jsonError('Not found', 404)

  const { data: interactions } = await serviceClient
    .from('interactions')
    .select('*')
    .eq('situation_id', parsed.data.situation_id)
    .eq('user_id', user.id)
    .order('date', { ascending: false })
    .limit(10)

  const contextBlock = `
SITUATION CONTEXT:
Name: ${situation.name}
Stage: ${situation.stage}
Vibe: ${situation.vibe}
Emotional Investment (1-10): ${situation.emotional_invest}
Compatibility Score: ${situation.compatibility}/100
Red Flags: ${situation.red_flags?.length ? situation.red_flags.join(', ') : 'none'}
Green Flags: ${situation.green_flags?.length ? situation.green_flags.join(', ') : 'none'}
Memory summary: ${situation.memory_summary || 'none yet'}
Days known: ${situation.first_contact ? Math.floor((Date.now() - new Date(situation.first_contact).getTime()) / 86400000) : 'unknown'}
Contact method: ${situation.contact_method}
No-contact mode: ${situation.is_breakup_mode ? 'yes' : 'no'}

RECENT INTERACTIONS (last 10):
${interactions?.length
  ? interactions.map(i => `- ${i.date}: ${i.type} (${i.sentiment})${i.note ? ` - "${i.note}"` : ''}`).join('\n')
  : 'No interactions logged yet.'
}

MODE: ${parsed.data.mode}
TONE: ${parsed.data.tone}
PASTED MESSAGE OR THREAD:
${parsed.data.message_text || 'none'}

USER QUESTION: ${parsed.data.question}
`

  const { situation_id, question, advice_type, mode } = parsed.data

  // Writes the answer, saves it, and returns the saved row.
  const answer = async (onText: (text: string) => void) => {
    const stream = anthropic.messages.stream({
      model: 'claude-sonnet-4-6',
      max_tokens: parsed.data.mode === 'draft_reply' ? 450 : 320,
      system: `${ADVISOR_SYSTEM_PROMPT}

Tone guidance:
- gentle: warm, steady, low shame.
- brutal: blunt but not cruel.
- therapist: reflective, boundaried, safety-aware.
- best_friend: casual, protective, practical.

For draft_reply, write 2-3 reply options and explain which one is safest.
For analyze_message, summarize signals, risks, and the next move.
Include this safety note when relevant: ${SAFETY_DISCLAIMER}`,
      messages: [{ role: 'user', content: contextBlock }],
    })
    stream.on('text', onText)
    const message = await stream.finalMessage()

    const advice = message.content.map(block => (block.type === 'text' ? block.text : '')).join('')
    if (message.stop_reason === 'refusal' || !advice.trim()) {
      throw new AdvisorError('The advisor could not answer that. Try asking it another way.')
    }

    const { data: savedAdvice, error } = await serviceClient
      .from('ai_advice')
      .insert({ situation_id, user_id: user.id, question, advice, advice_type })
      .select()
      .single()

    if (error) {
      logServerError('Saving advice failed', { route: 'advisor', code: error.code })
      throw new AdvisorError('The answer could not be saved. Copy it if you want to keep it.')
    }

    const memorySummary = [
      situation.memory_summary,
      `${new Date().toISOString().split('T')[0]}: ${mode} / ${advice_type} - ${question.slice(0, 120)}`,
    ]
      .filter(Boolean)
      .join('\n')
      .slice(-1000)

    await serviceClient
      .from('situations')
      .update({ memory_summary: memorySummary })
      .eq('id', situation_id)
      .eq('user_id', user.id)

    return savedAdvice
  }

  const encoder = new TextEncoder()
  let work: Promise<void> = Promise.resolve()
  const body = new ReadableStream<Uint8Array>({
    start(controller) {
      let open = true
      const send = (event: AdvisorEvent) => {
        if (!open) return
        try {
          controller.enqueue(encoder.encode(encodeAdvisorEvent(event)))
        } catch {
          open = false // the reader left; keep going so the answer is still saved
        }
      }
      work = answer(text => send({ type: 'delta', text }))
        .then(advice => send({ type: 'done', advice: advice as AIAdvice }))
        .catch(error => {
          if (!(error instanceof AdvisorError)) {
            logServerError('Advisor request failed', {
              route: 'advisor',
              status: error instanceof Anthropic.APIError ? error.status : undefined,
            })
          }
          send({ type: 'error', error: error instanceof AdvisorError ? error.message : 'Advisor unavailable right now' })
        })
        .finally(() => {
          if (!open) return
          try { controller.close() } catch { /* already closed by the reader */ }
        })
    },
  })

  // Someone who leaves mid-answer has still used one, so finish and save it for their history.
  after(() => work)

  return new Response(body, {
    headers: {
      'Content-Type': `${ADVISOR_STREAM_TYPE}; charset=utf-8`,
      'Cache-Control': 'no-store, no-transform',
      'X-Accel-Buffering': 'no',
    },
  })
}
