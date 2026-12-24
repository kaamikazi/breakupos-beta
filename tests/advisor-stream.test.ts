import { describe, expect, it } from 'vitest'
import { encodeAdvisorEvent, readAdvisorEvents, type AdvisorEvent } from '@/lib/advisor-stream'

function streamOf(bytes: Uint8Array, chunkSize: number) {
  return new ReadableStream<Uint8Array>({
    start(controller) {
      for (let i = 0; i < bytes.length; i += chunkSize) controller.enqueue(bytes.slice(i, i + chunkSize))
      controller.close()
    },
  })
}

async function collect(text: string, chunkSize: number) {
  const events: AdvisorEvent[] = []
  for await (const event of readAdvisorEvents(streamOf(new TextEncoder().encode(text), chunkSize))) events.push(event)
  return events
}

describe('advisor stream', () => {
  const events: AdvisorEvent[] = [
    { type: 'delta', text: 'Line one\nline “two” 💔' },
    { type: 'delta', text: ' and more' },
    { type: 'error', error: 'Stopped' },
  ]
  const encoded = events.map(encodeAdvisorEvent).join('')

  it('survives being split anywhere, even inside a character', async () => {
    for (const size of [1, 2, 3, 7, 1000]) expect(await collect(encoded, size)).toEqual(events)
  })

  it('drops a half-written last line', async () => {
    expect(await collect(encoded.slice(0, -5), 10)).toEqual(events.slice(0, 2))
  })
})
