import { describe, it, expect } from 'vitest'
import { EpisodeFrontmatterSchema, type Episode } from '../types'
import { CREATORZ, creatorzEpisodes } from '../series'

const base = { title: 't', show: 'BCZ YapZ', guest: 'g', host: 'Zaal' }
const ep = (slug: string, series?: string): Episode => ({
  slug,
  frontmatter: EpisodeFrontmatterSchema.parse(series ? { ...base, series } : base),
  hasYoutube: false,
  displayDate: null,
  thumbnailUrl: '/x.png',
  durationMin: null,
})

describe('series frontmatter', () => {
  it('defaults every existing episode to yapz', () => {
    expect(EpisodeFrontmatterSchema.parse(base).series).toBe('yapz')
  })
  it('accepts creatorz and rejects anything else', () => {
    expect(EpisodeFrontmatterSchema.parse({ ...base, series: 'creatorz' }).series).toBe('creatorz')
    expect(() => EpisodeFrontmatterSchema.parse({ ...base, series: 'other' })).toThrow()
  })
})

describe('creatorzEpisodes', () => {
  it('keeps only ZAO CreatorZ episodes, in the given order', () => {
    const list = [ep('a'), ep('b', 'creatorz'), ep('c', 'yapz'), ep('d', 'creatorz')]
    expect(creatorzEpisodes(list).map((e) => e.slug)).toEqual(['b', 'd'])
  })
})

describe('CREATORZ copy', () => {
  it('has no em dash or emoji', () => {
    for (const t of Object.values(CREATORZ)) {
      expect(t).not.toContain('\u2014')
      expect(t).not.toMatch(/\p{Extended_Pictographic}/u)
    }
  })
})
