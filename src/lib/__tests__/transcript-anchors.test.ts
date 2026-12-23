import { expect, it } from 'vitest'
import { getAllEpisodes } from '../episodes'
import { parseTranscript } from '../transcript'

it('gives every transcript line its own id and keeps the first at t-N', async () => {
  let repeats = 0
  for (const { slug } of await getAllEpisodes()) {
    const paragraphs = parseTranscript(slug)?.paragraphs ?? []
    const anchors = paragraphs.map((p) => p.anchor)
    expect(new Set(anchors).size, slug).toBe(anchors.length)
    for (const { startSec, anchor } of paragraphs) {
      expect(anchors, slug).toContain(`t-${startSec}`)
      if (anchor !== `t-${startSec}`) repeats++
    }
  }
  // The archive has lines that share a second; without them this proves nothing.
  expect(repeats).toBeGreaterThan(0)
})
