import type { Episode } from './types'

// ZAO CreatorZ: Zaal's official interviews with ZAO creators, and Zaal sharing
// about them. An offshoot of BCZ YapZ, not on a schedule: an episode drops
// when Zaal records one, sometimes with people joining in (Zaal, 17 Dec 2026).
// Tag an episode with `series: creatorz` in its transcript frontmatter.
export const CREATORZ = {
  slug: 'creatorz',
  name: 'ZAO CreatorZ',
  title: 'ZAO CreatorZ interviews',
  lede:
    'Official interviews with ZAO creators, and Zaal sharing what they are building. No schedule. A new one drops when Zaal records it, and sometimes people join in.',
} as const

export function creatorzEpisodes(episodes: Episode[]): Episode[] {
  return episodes.filter((ep) => ep.frontmatter.series === 'creatorz')
}
