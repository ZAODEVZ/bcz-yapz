import type { Episode } from './types'
import type { Upcoming } from './upcoming'

// Calendar links and the guest invite for an upcoming episode. Pure functions:
// the [num] page, the .ics route and scripts/guest-invite.mjs share them.
//
// The studio link lets anyone join on camera. It only ever goes in the guest's
// own invite, never in what the site serves.

const SITE_URL = 'https://bczyapz.com'

type Event = Pick<
  Upcoming,
  'slug' | 'episode' | 'title' | 'guest' | 'starts_at' | 'duration_min' | 'watch_url' | 'summary' | 'topics'
>

export function pageUrl(u: Pick<Event, 'episode'>): string {
  return `${SITE_URL}/${u.episode}`
}

/**
 * The key an upcoming episode's comments are saved under: the date it airs in
 * New York, then the guest. The published slug can differ, so new-ep.py copies
 * this key into the transcript as comment_slug.
 */
export function commentSlug(u: Pick<Upcoming, 'slug' | 'starts_at' | 'episode_slug'>): string {
  if (u.episode_slug) return u.episode_slug
  const day = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/New_York',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date(u.starts_at))
  return `${day}-${u.slug.replace(/^\d+-/, '')}`
}

/** Where a published episode's comments and guest admins live. */
export function episodeCommentSlug(ep: { slug: string; frontmatter: Pick<Episode['frontmatter'], 'comment_slug'> }): string {
  return ep.frontmatter.comment_slug ?? ep.slug
}

function stamp(ms: number): string {
  return new Date(ms).toISOString().replace(/[-:]|\.\d{3}/g, '')
}

function span(u: Event): [string, string] {
  const start = Date.parse(u.starts_at)
  return [stamp(start), stamp(start + u.duration_min * 60_000)]
}

function viewerTitle(u: Event): string {
  return `BCZ YapZ with ${u.guest}`
}

function viewerDetails(u: Event): string {
  return [u.summary, `Watch live: ${u.watch_url}`, `Episode page: ${pageUrl(u)}`].filter(Boolean).join('\n\n')
}

export function googleCalendarUrl(u: Event): string {
  const q = new URLSearchParams({
    action: 'TEMPLATE',
    text: viewerTitle(u),
    dates: span(u).join('/'),
    details: viewerDetails(u),
    location: u.watch_url,
  })
  return `https://calendar.google.com/calendar/render?${q}`
}

function escapeIcs(s: string): string {
  return s.replace(/\\/g, '\\\\').replace(/\r?\n/g, '\\n').replace(/([,;])/g, '\\$1')
}

// RFC 5545: no line over 75 bytes; a continuation starts with one space.
function fold(line: string): string {
  const bytes = new TextEncoder()
  const out: string[] = []
  let current = ''
  for (const ch of line) {
    if (bytes.encode(current + ch).length > 75) {
      out.push(current)
      current = ' '
    }
    current += ch
  }
  out.push(current)
  return out.join('\r\n')
}

export function calendarFile(u: Event): string {
  const [start, end] = span(u)
  return (
    [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'PRODID:-//BCZ YapZ//Upcoming//EN',
      'BEGIN:VEVENT',
      `UID:episode-${u.episode}@bczyapz.com`,
      `DTSTAMP:${start}`,
      `DTSTART:${start}`,
      `DTEND:${end}`,
      `SUMMARY:${escapeIcs(viewerTitle(u))}`,
      `DESCRIPTION:${escapeIcs(viewerDetails(u))}`,
      `LOCATION:${escapeIcs(u.watch_url)}`,
      `URL:${pageUrl(u)}`,
      'END:VEVENT',
      'END:VCALENDAR',
    ]
      .map(fold)
      .join('\r\n') + '\r\n'
  )
}

/** The invite Zaal sends the guest. Holds the studio link, so never publish it. */
export function guestInvite(u: Event, studioUrl: string): { title: string; location: string; description: string } {
  const when = new Date(u.starts_at).toLocaleString('en-US', {
    timeZone: 'America/New_York',
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    timeZoneName: 'short',
  })
  const lines = [
    `Hey ${u.guest}, you're booked on BCZ YapZ with Zaal.`,
    '',
    `When: ${when}, ${u.duration_min} minutes`,
    `Join the studio here, on a computer: ${studioUrl}`,
    'That link is just for you, please do not share it.',
    '',
    `Your episode page, share this one: ${pageUrl(u)}`,
    `People watch live here: ${u.watch_url}`,
    ...(u.topics.length ? ['', `What we'll talk about: ${u.topics.join(', ')}`] : []),
    '',
    'Before the day, reply with:',
    '- Your X and Farcaster handles',
    '- A photo or logo for the thumbnail',
    '- One or two links you want people to visit',
    '- Anything you want to talk about, or stay off',
    '',
    'On the day:',
    '- Join 10 minutes early so we can check sound',
    '- Use headphones and a quiet room',
    '- We go live, and the recording goes up on YouTube and bczyapz.com after',
  ]
  return { title: `BCZ YapZ with ${u.guest} (Zaal + ${u.guest})`, location: studioUrl, description: lines.join('\n') }
}
