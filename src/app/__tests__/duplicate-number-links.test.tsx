import { describe, it, expect, vi } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import type { Episode } from '@/lib/types'

// Two files sharing number 7. /ep/7 is not a page, so nothing may link to it.
const shared = vi.hoisted(() =>
  ['2026-01-01-a', '2026-01-02-b'].map((slug) => ({
    slug,
    hasYoutube: false,
    displayDate: slug.slice(0, 10),
    thumbnailUrl: '/thumbnails/default.jpg',
    durationMin: null,
    frontmatter: { episode: 7, guest: slug, topics: ['music'] },
  }))
)

vi.mock('@/lib/episodes', () => ({ getAllEpisodes: async () => shared }))
vi.mock('@/lib/transcript', () => ({
  parseTranscript: () => ({ paragraphs: [{ startSec: 5, text: 'hello' }] }),
}))

import sitemap from '../sitemap'
import { GET as searchIndex } from '../search-index.json/route'
import { EpisodeList } from '../_components/EpisodeList'
import { FeaturedEpisode } from '../_components/FeaturedEpisode'
import { searchHitHref } from '@/lib/episode-path'
import NumberPage from '../[num]/page'

const episodes = shared as unknown as Episode[]

describe('links when two episodes share a number', () => {
  it('lists each slug in the sitemap, never the shared number', async () => {
    const urls = (await sitemap()).map((e) => e.url)
    expect(urls).toContain('https://bczyapz.com/ep/2026-01-01-a')
    expect(urls).toContain('https://bczyapz.com/ep/2026-01-02-b')
    expect(urls).not.toContain('https://bczyapz.com/ep/7')
  })

  it('links the featured card and the list cards by slug', () => {
    const html = renderToStaticMarkup(
      <>
        <FeaturedEpisode episode={episodes[0]} episodes={episodes} />
        <EpisodeList episodes={episodes} chaptersBySlug={{}} />
      </>
    )
    expect(html).toContain('href="/ep/2026-01-01-a"')
    expect(html).toContain('href="/ep/2026-01-02-b"')
    expect(html).not.toContain('href="/ep/7"')
  })

  it('points search hits at the slug', async () => {
    const { docs } = await (await searchIndex()).json()
    expect(docs.map((d: Parameters<typeof searchHitHref>[0]) => searchHitHref(d, 5))).toEqual([
      '/ep/2026-01-01-a#t-5',
      '/ep/2026-01-02-b#t-5',
    ])
  })

  it('sends the bare number to a slug page, not to /ep/7', async () => {
    await expect(NumberPage({ params: Promise.resolve({ num: '7' }) })).rejects.toMatchObject({
      digest: expect.stringContaining(';/ep/2026-01-01-a;'),
    })
  })
})
