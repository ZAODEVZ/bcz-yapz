import { describe, expect, it } from 'vitest'
import { calendarFile, commentSlug, googleCalendarUrl, guestInvite } from '../invite'
import { parseUpcoming } from '../upcoming'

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
  it('names comments after the New York date, so they carry over to the episode', () => {
    expect(commentSlug(u)).toBe('2027-01-20-someone')
    expect(commentSlug({ ...u, episode_slug: '2027-01-20-someone-else' })).toBe('2027-01-20-someone-else')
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
