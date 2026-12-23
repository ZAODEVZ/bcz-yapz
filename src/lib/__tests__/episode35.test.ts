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

  it('has its video, and the handle given on air is in the transcript', async () => {
    const ep = (await getAllEpisodes()).find((e) => e.frontmatter.episode === 35)!
    expect(ep.frontmatter.youtube_url).toBe('https://www.youtube.com/live/em3cqiZLpCw')
    expect(ep.frontmatter.youtube_video_id).toBe('em3cqiZLpCw')
    const text = parseTranscript(ep.slug)!.paragraphs.map((p) => p.text).join(' ')
    expect(text).toContain('@aaronjrafferty')
    expect(text).not.toMatch(/omitted\]/)
  })
})
