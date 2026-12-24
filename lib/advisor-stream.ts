import type { AIAdvice } from '@/types'

// The advisor replies with one JSON object per line: text as it is written, then either the
// saved advice or an error. Shared by the route and the chat, so keep this client-safe.

export type AdvisorEvent =
  | { type: 'delta'; text: string }
  | { type: 'done'; advice: AIAdvice }
  | { type: 'error'; error: string }

export const ADVISOR_STREAM_TYPE = 'application/x-ndjson'

export function encodeAdvisorEvent(event: AdvisorEvent): string {
  return `${JSON.stringify(event)}\n`
}

/** Yields events from a response body, whatever way the network happened to split it. */
export async function* readAdvisorEvents(body: ReadableStream<Uint8Array>): AsyncGenerator<AdvisorEvent> {
  const reader = body.getReader()
  const decoder = new TextDecoder()
  let buffered = ''
  try {
    for (;;) {
      const { done, value } = await reader.read()
      buffered += done ? decoder.decode() : decoder.decode(value, { stream: true })
      const lines = buffered.split('\n')
      buffered = lines.pop() ?? ''
      for (const line of lines) {
        if (line.trim()) yield JSON.parse(line) as AdvisorEvent
      }
      if (done) {
        // A leftover half line means the connection dropped, so there is no event in it.
        return
      }
    }
  } finally {
    await reader.cancel().catch(() => undefined)
  }
}
