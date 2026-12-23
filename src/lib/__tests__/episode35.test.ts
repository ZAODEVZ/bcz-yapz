import { describe, it, expect } from 'vitest'
import { getAllEpisodes } from '../episodes'
import { getAllUpcoming } from '../upcoming'
import { parseTranscript } from '../transcript'

describe('episode 35', () => {
  it('is published once, with a transcript, and has no countdown entry left', async () => {
    const published = (await getAllEpisodes()).filter((e) => e.frontmatter.episode === 35)
    expect(published).toHaveLength(1)
    expect(parseTranscript(published[0].slug)).not.toBeNull()
    expect(published[0].frontmatter.summary).not.toMatch(/worldwide/i)
    expect(getAllUpcoming().some((u) => u.episode === 35)).toBe(false)
  })
})
