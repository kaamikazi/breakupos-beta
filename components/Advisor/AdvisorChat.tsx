'use client'

import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { AdviceCard } from './AdviceCard'
import { AdviceDraft } from './AdviceDraft'
import { PlanGate } from '@/components/shared/PlanGate'
import { InlineAlert } from '@/components/shared/InlineAlert'
import { toast } from 'sonner'
import { readAdvisorEvents } from '@/lib/advisor-stream'
import type { AIAdvice, AdviceType, AdvisorMode, AdvisorTone } from '@/types'

const QUICK_PROMPTS: { label: string; question: string; type: AdviceType; mode: AdvisorMode }[] = [
  { label: 'Analyze red flags', question: 'Analyze my red flags. Am I ignoring something?', type: 'red_flag_analysis', mode: 'advice' },
  { label: 'Should I text first?', question: 'Should I make a move? What should I do next?', type: 'move_recommendation', mode: 'advice' },
  { label: 'Draft my reply', question: 'Draft a reply that is calm, clear, and not needy.', type: 'draft_reply', mode: 'draft_reply' },
  { label: 'Analyze this message', question: 'Analyze the pasted message and tell me what signals matter.', type: 'message_analysis', mode: 'analyze_message' },
  { label: 'Exit strategy', question: 'How do I exit this cleanly without drama?', type: 'exit_strategy', mode: 'advice' },
]

const TONE_LABELS: Record<AdvisorTone, string> = {
  gentle: 'Gentle',
  brutal: 'Brutal',
  therapist: 'Therapist-ish',
  best_friend: 'Best friend',
}

const MODE_LABELS: Record<AdvisorMode, string> = {
  advice: 'Advice',
  draft_reply: 'Draft my reply',
  analyze_message: 'Analyze this message',
}

/** An error whose message can be shown as is. */
class AdvisorRequestError extends Error {}

interface AdvisorChatProps {
  situationId: string
  isPro: boolean
  initialAdvice: AIAdvice[]
}

export function AdvisorChat({ situationId, isPro, initialAdvice }: AdvisorChatProps) {
  const [question, setQuestion] = useState('')
  const [messageText, setMessageText] = useState('')
  const [adviceType, setAdviceType] = useState<AdviceType>('general')
  const [tone, setTone] = useState<AdvisorTone>('gentle')
  const [mode, setMode] = useState<AdvisorMode>('advice')
  const [advice, setAdvice] = useState<AIAdvice[]>(initialAdvice)
  const [loading, setLoading] = useState(false)
  // The answer being written, or one that was cut off before it could be saved.
  const [draft, setDraft] = useState<{ question: string; text: string; failed: boolean } | null>(null)

  const askAdvisor = async (q: string, type: AdviceType, selectedMode = mode) => {
    if (!q.trim()) return
    if (selectedMode === 'analyze_message' && !messageText.trim()) {
      toast.error('Paste the message text first.')
      return
    }

    setLoading(true)
    setDraft({ question: q, text: '', failed: false })
    try {
      const res = await fetch('/api/advisor', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          situation_id: situationId,
          question: q,
          advice_type: type,
          tone,
          mode: selectedMode,
          message_text: messageText,
        }),
      })
      if (!res.ok || !res.body) {
        const data = await res.json().catch(() => null)
        throw new AdvisorRequestError(typeof data?.error === 'string' ? data.error : 'Failed to get advice')
      }
      let saved = false
      for await (const event of readAdvisorEvents(res.body)) {
        if (event.type === 'delta') {
          setDraft(prev => prev && { ...prev, text: prev.text + event.text })
        } else if (event.type === 'error') {
          throw new AdvisorRequestError(event.error)
        } else {
          saved = true
          setAdvice(prev => [event.advice, ...prev])
          setDraft(null)
          setQuestion('')
        }
      }
      if (!saved) throw new AdvisorRequestError('The connection dropped before the answer finished.')
    } catch (error) {
      toast.error(error instanceof AdvisorRequestError ? error.message : 'Advisor unavailable right now')
      // Keep whatever was already written on screen; clear an empty one.
      setDraft(prev => (prev?.text ? { ...prev, failed: true } : null))
    } finally {
      setLoading(false)
    }
  }

  return (
    <PlanGate isPro={isPro} feature="AI Advisor">
      <div className="space-y-4">
        <InlineAlert tone="warning" className="p-3 text-xs">
          Safety note: if this involves abuse, stalking, harassment, threats, self-harm, or immediate danger, prioritize real-world support and emergency resources.
        </InlineAlert>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="text-xs text-subtle mb-1 block">Tone</label>
            <Select items={TONE_LABELS} value={tone} onValueChange={v => setTone(v as AdvisorTone)}>
              <SelectTrigger className="bg-card border-input text-foreground">
                <SelectValue />
              </SelectTrigger>
              <SelectContent className="bg-card border-input">
                <SelectItem value="gentle" className="text-foreground">Gentle</SelectItem>
                <SelectItem value="brutal" className="text-foreground">Brutal</SelectItem>
                <SelectItem value="therapist" className="text-foreground">Therapist-ish</SelectItem>
                <SelectItem value="best_friend" className="text-foreground">Best friend</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div>
            <label className="text-xs text-subtle mb-1 block">Mode</label>
            <Select
              items={MODE_LABELS}
              value={mode}
              onValueChange={v => {
                const nextMode = v as AdvisorMode
                setMode(nextMode)
                setAdviceType(nextMode === 'draft_reply' ? 'draft_reply' : nextMode === 'analyze_message' ? 'message_analysis' : 'general')
              }}
            >
              <SelectTrigger className="bg-card border-input text-foreground">
                <SelectValue />
              </SelectTrigger>
              <SelectContent className="bg-card border-input">
                <SelectItem value="advice" className="text-foreground">Advice</SelectItem>
                <SelectItem value="draft_reply" className="text-foreground">Draft my reply</SelectItem>
                <SelectItem value="analyze_message" className="text-foreground">Analyze this message</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          {QUICK_PROMPTS.map(p => (
            <Button
              key={`${p.type}-${p.mode}`}
              size="sm"
              variant="outline"
              className="border-input text-soft hover:bg-muted text-xs"
              onClick={() => {
                setMode(p.mode)
                setAdviceType(p.type)
                askAdvisor(p.question, p.type, p.mode)
              }}
              disabled={loading}
            >
              {p.label}
            </Button>
          ))}
        </div>

        {(mode === 'draft_reply' || mode === 'analyze_message') && (
          <Textarea
            value={messageText}
            onChange={e => setMessageText(e.target.value)}
            placeholder="Paste the message or conversation text here..."
            className="bg-card border-input text-foreground text-sm resize-none"
            rows={5}
          />
        )}

        <div className="space-y-2">
          <Textarea
            value={question}
            onChange={e => setQuestion(e.target.value)}
            placeholder={mode === 'draft_reply' ? 'What do you want this reply to accomplish?' : 'Ask about this specific situation...'}
            className="bg-card border-input text-foreground text-sm resize-none"
            rows={3}
            onKeyDown={e => {
              if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
                e.preventDefault()
                if (!loading) askAdvisor(question, adviceType)
              }
            }}
          />
          <div className="flex items-center justify-between gap-3">
            <span className="hidden text-xs text-faint sm:inline">Ctrl/⌘ + Enter to send</span>
            <Button
              onClick={() => askAdvisor(question, adviceType)}
              disabled={loading || !question.trim()}
              className="bg-pink-500 hover:bg-pink-600 text-white"
              size="sm"
            >
              {loading ? (draft?.text ? 'Writing...' : 'Thinking...') : 'Ask Advisor'}
            </Button>
          </div>
        </div>

        {draft && <AdviceDraft {...draft} />}

        {advice.length > 0 && (
          <div className="space-y-3">
            <h4 className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Advice History</h4>
            {advice.map(a => <AdviceCard key={a.id} advice={a} />)}
          </div>
        )}
      </div>
    </PlanGate>
  )
}
