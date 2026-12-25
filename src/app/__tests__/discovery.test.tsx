import { describe, expect, it, vi } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { getAllEpisodes } from '@/lib/episodes'
import { countGuests } from '@/lib/archive'
import { adjacentEpisodes, episodeCanonicalPath } from '@/lib/episode-path'
import { SiteNav } from '../_components/SiteNav'
import EpisodePage from '../ep/[slug]/page'
import GuestsPage from '../guests/page'
import TopicsPage from '../topics/page'
import { metadata as homeMetadata } from '../page'
import sitemap from '../sitemap'

vi.mock('../_components/Comments', () => ({ Comments: () => null }))

async function episodeHtml(slug: string) {
  return renderToStaticMarkup(await EpisodePage({ params: Promise.resolve({ slug }) }))
}

describe('archive discovery', () => {
  it('counts two people credited on one episode, and a returning guest once', () => {
    const by = (guest: string) => ({ frontmatter: { guest, topics: [] } })
    expect(countGuests([by('Erik and Jonathan'), by('Alexandra'), by('Alexandra')])).toBe(3)
  })

  it('offers a skip link and the shared navigation', () => {
    const html = renderToStaticMarkup(<SiteNav />)
    expect(html.indexOf('href="#main-content"')).toBeLessThan(html.indexOf('<nav'))
    for (const href of ['/live', '/#search', '/#archive', '/guests', '/topics', '/subscribe']) {
      expect(html).toContain(`href="${href}"`)
    }
  })

  it('links the episodes before and after by number', async () => {
    const html = await episodeHtml('20')
    expect(html).toMatch(/href="\/ep\/19"[^>]*>\S* Ep 19/)
    expect(html).toMatch(/href="\/ep\/21"[^>]*>Ep 21/)
  })

  it('has no neighbour past either end, or where a number is shared', async () => {
    const all = await getAllEpisodes()
    const at = (n: number) => all.find((ep) => ep.frontmatter.episode === n)!
    expect(adjacentEpisodes(at(1), all).previous).toBeUndefined()
    const last = Math.max(...all.map((ep) => ep.frontmatter.episode ?? 0))
    expect(adjacentEpisodes(at(last), all).next).toBeUndefined()
    expect(adjacentEpisodes(at(1), [...all, at(2)]).next).toBeUndefined()
  })

  it('says a missing transcript is pending, and only then', async () => {
    expect(await episodeHtml('33')).toContain('Transcript pending. Watch the replay above.')
    expect(await episodeHtml('20')).not.toContain('Transcript pending')
  })

  it('lists every guest and topic in the built directories', async () => {
    const all = await getAllEpisodes()
    const guests = renderToStaticMarkup(await GuestsPage())
    const topics = renderToStaticMarkup(await TopicsPage())
    for (const ep of all) {
      expect(guests).toContain(`href="${episodeCanonicalPath(ep, all)}"`)
      for (const topic of ep.frontmatter.topics) expect(topics).toContain(`href="/topic/${topic}"`)
    }
  })

  it('points canonicals and the sitemap at the numbered addresses', async () => {
    expect(homeMetadata.alternates?.canonical).toBe('/')
    const all = await getAllEpisodes()
    const paths = (await sitemap()).map(({ url }) => new URL(url).pathname)
    const episodePaths = paths.filter((path) => path.startsWith('/ep/')).sort()
    expect(episodePaths).toEqual(all.map((ep) => episodeCanonicalPath(ep, all)).sort())
  })
})
