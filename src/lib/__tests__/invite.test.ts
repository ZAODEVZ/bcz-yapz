import { describe, expect, it } from 'vitest'
import { calendarFile, commentSlug, episodeCommentSlug, googleCalendarUrl, guestInvite } from '../invite'
import { getAllEpisodes } from '../episodes'
import { getAllUpcoming, parseUpcoming } from '../upcoming'

const STUDIO = 'https://studio.example.com/private-room'
const u = parseUpcoming('35-someone', `---
episode: 35
title: Someone on things
guest: Someone
starts_at: 2027-01-21T01:30:00Z
duration_min: 60
watch_url: https://twitch.tv/bettercallzaal
summary: Music, apps; and a long chat about everything that happened over the year
topics: [Music, Apps]
---
`)!

describe('invite', () => {
  it('names comments after the episode number, unless episode_slug is set', () => {
    expect(commentSlug(u)).toBe('episode-35')
    expect(commentSlug({ ...u, episode_slug: '2027-01-20-someone-else' })).toBe('2027-01-20-someone-else')
  })

  it('keeps the same comment key when the show moves to another day', () => {
    const moved = { ...u, starts_at: '2027-01-28T01:30:00Z' }
    expect(commentSlug(moved)).toBe(commentSlug(u))
  })

  it('keeps the upcoming comment key when the published slug differs', () => {
    expect(episodeCommentSlug({ slug: '2027-01-20-someone-org', frontmatter: { comment_slug: commentSlug(u) } })).toBe(commentSlug(u))
    expect(episodeCommentSlug({ slug: '2027-01-20-someone-org', frontmatter: {} })).toBe('2027-01-20-someone-org')
  })

  it('has no published episode that lost the key of its upcoming page', async () => {
    const episodes = await getAllEpisodes()
    for (const up of getAllUpcoming()) {
      for (const ep of episodes.filter((e) => e.frontmatter.episode === up.episode)) {
        expect(episodeCommentSlug(ep), ep.slug).toBe(commentSlug(up))
      }
    }
  })

  it('writes a valid calendar file', () => {
    const ics = calendarFile(u)
    expect(ics).toContain('DTSTART:20270121T013000Z\r\n')
    expect(ics).toContain('DTEND:20270121T023000Z\r\n')
    expect(ics.replace(/\r\n /g, '')).toContain('Music\\, apps\\; and a long chat')
    for (const line of ics.split('\r\n')) expect(new TextEncoder().encode(line).length).toBeLessThanOrEqual(75)
  })

  it('links to Google Calendar with the right hours', () => {
    expect(new URL(googleCalendarUrl(u)).searchParams.get('dates')).toBe('20270121T013000Z/20270121T023000Z')
  })

  it('gives the guest the studio link, the page and New York time', () => {
    const { description, location } = guestInvite(u, STUDIO)
    expect(location).toBe(STUDIO)
    expect(description).toContain('Wednesday, January 20, 2027')
    expect(description).toContain('8:30 PM EST')
    expect(description).toContain('https://bczyapz.com/35')
  })
})
