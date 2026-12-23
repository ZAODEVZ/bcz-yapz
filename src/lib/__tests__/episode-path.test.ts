import { describe, it, expect } from 'vitest'
import { getAllEpisodes } from '../episodes'
import {
  episodeCanonicalPath,
  episodeStaticParams,
  resolveEpisodeParam,
  rssPermalink,
  searchHitHref,
} from '../episode-path'
import type { Episode } from '../types'

function stub(slug: string, episode?: number): Episode {
  return {
    slug,
    hasYoutube: false,
    displayDate: null,
    thumbnailUrl: '',
    durationMin: null,
    frontmatter: { episode },
  } as Episode
}

describe('episode paths', () => {
  it('uses the frontmatter number when the recording date is later', async () => {
    const episodes = await getAllEpisodes()
    const tom = episodes.find((ep) => ep.slug === '2026-12-08-tom-jubjub')
    const gigi = episodes.find((ep) => ep.slug === '2026-10-30-gigi-lit-studio')
    expect(tom?.frontmatter.episode).toBe(33)
    expect(episodeCanonicalPath(tom!, episodes)).toBe('/ep/33')
    expect(gigi?.frontmatter.episode).toBe(22)
    expect(gigi?.displayDate).toBe('2026-10-30')
    expect(episodeCanonicalPath(gigi!, episodes)).toBe('/ep/22')

    for (const n of [23, 24, 25]) {
      const laterNumber = episodes.find((ep) => ep.frontmatter.episode === n)
      expect(laterNumber?.displayDate && gigi?.displayDate).toBeTruthy()
      expect(laterNumber!.displayDate! < gigi!.displayDate!).toBe(true)
    }
  })

  it('gives every episode in the catalog its own positive number', async () => {
    const episodes = await getAllEpisodes()
    const numbers = episodes.map((ep) => ep.frontmatter.episode)
    expect(numbers.every((n) => typeof n === 'number')).toBe(true)
    expect(new Set(numbers).size).toBe(episodes.length)
    // Gaps are allowed: a number can be held for an episode still in review.
    expect(numbers.every((n) => Number.isInteger(n) && (n ?? 0) >= 1)).toBe(true)
  })

  it('resolves every episode number to its own slug, including 22', async () => {
    const episodes = await getAllEpisodes()
    const gigi = resolveEpisodeParam(episodes, '22')
    expect(gigi.type).toBe('episode')
    if (gigi.type === 'episode') {
      expect(gigi.episode.slug).toBe('2026-10-30-gigi-lit-studio')
      expect(gigi.canonicalPath).toBe('/ep/22')
    }

    for (const episode of episodes) {
      const n = episode.frontmatter.episode
      expect(typeof n).toBe('number')
      const resolved = resolveEpisodeParam(episodes, String(n))
      expect(resolved.type).toBe('episode')
      if (resolved.type === 'episode') {
        expect(resolved.episode.slug).toBe(episode.slug)
      }
    }
  })

  it('renders /ep/33 and redirects the descriptive Tom slug', async () => {
    const episodes = await getAllEpisodes()
    const rendered = resolveEpisodeParam(episodes, '33')
    expect(rendered.type).toBe('episode')
    if (rendered.type === 'episode') {
      expect(rendered.episode.slug).toBe('2026-12-08-tom-jubjub')
      expect(rendered.canonicalPath).toBe('/ep/33')
    }

    const redirect = resolveEpisodeParam(episodes, '2026-12-08-tom-jubjub')
    expect(redirect.type).toBe('redirect')
    if (redirect.type === 'redirect') {
      expect(redirect.to).toBe('/ep/33')
      expect(redirect.episode.slug).toBe('2026-12-08-tom-jubjub')
    }

    expect(resolveEpisodeParam(episodes, '999').type).toBe('missing')
    expect(resolveEpisodeParam(episodes, '0').type).toBe('missing')
    expect(resolveEpisodeParam(episodes, '033').type).toBe('missing')
    expect(resolveEpisodeParam(episodes, 'no-such-guest').type).toBe('missing')
  })

  it('keeps an unnumbered slug on its own path and rejects a duplicate number', () => {
    const raw = resolveEpisodeParam([stub('raw-guest')], 'raw-guest')
    expect(raw.type).toBe('episode')
    if (raw.type === 'episode') expect(raw.canonicalPath).toBe('/ep/raw-guest')

    const shared = [stub('a', 4), stub('b', 4)]
    const dup = resolveEpisodeParam(shared, '4')
    expect(dup.type).toBe('missing')
    const slugA = resolveEpisodeParam(shared, 'a')
    expect(slugA.type).toBe('episode')
    if (slugA.type === 'episode') expect(slugA.canonicalPath).toBe('/ep/a')
    expect(episodeCanonicalPath(shared[0], shared)).toBe('/ep/a')
    expect(episodeStaticParams(shared)).toEqual([{ slug: 'a' }, { slug: 'b' }])
  })

  it('does not publish a zero, negative, or fractional episode number', () => {
    for (const n of [0, -3, 1.5]) {
      const episode = stub('odd-guest', n)
      expect(episodeCanonicalPath(episode, [episode])).toBe('/ep/odd-guest')
      expect(episodeStaticParams([episode])).toEqual([{ slug: 'odd-guest' }])
      const resolved = resolveEpisodeParam([episode], 'odd-guest')
      expect(resolved.type).toBe('episode')
      if (resolved.type === 'episode') expect(resolved.canonicalPath).toBe('/ep/odd-guest')
    }
  })

  it('lists both the slug and the number for static generation', async () => {
    const episodes = await getAllEpisodes()
    const params = episodeStaticParams(episodes)
    expect(params).toContainEqual({ slug: '2026-12-08-tom-jubjub' })
    expect(params).toContainEqual({ slug: '33' })
  })

  it('keeps the RSS permalink on the descriptive slug', async () => {
    const episodes = await getAllEpisodes()
    const tom = episodes.find((ep) => ep.slug === '2026-12-08-tom-jubjub')
    expect(tom).toBeTruthy()
    expect(rssPermalink(tom!)).toBe('https://bczyapz.com/ep/2026-12-08-tom-jubjub')
  })

  it('points a search hit at the numbered path and keeps the timestamp', () => {
    expect(searchHitHref({ path: '/ep/33' }, 120)).toBe('/ep/33#t-120')
    expect(searchHitHref({ path: '/ep/raw-guest' }, 5)).toBe('/ep/raw-guest#t-5')
  })
})
