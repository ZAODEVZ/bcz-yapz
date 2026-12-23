import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import EpisodePage from '@/app/ep/[slug]/page'

// Length YouTube reports for em3cqiZLpCw (35:33).
const VIDEO_SECONDS = 2133

describe('episode 35 timestamp links', () => {
  it('never offers a seek past the end of the video', async () => {
    const page = await EpisodePage({
      params: Promise.resolve({ slug: '35' }),
    })
    const html = renderToStaticMarkup(createElement(() => page))
    const seeks = [...html.matchAll(/<button[^>]*>\[(?:(\d+):)?(\d+):(\d+)\]/g)].map(
      (m) => Number(m[1] ?? 0) * 3600 + Number(m[2]) * 60 + Number(m[3])
    )
    expect(seeks.length).toBeGreaterThan(10)
    expect(seeks.filter((s) => s >= VIDEO_SECONDS)).toEqual([])
    // The line itself stays, as plain text.
    expect(html).toContain('[35:38]')
  })
})
