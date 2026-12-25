import { expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import type { Upcoming } from '@/lib/upcoming'
import { LiveGuest } from './LiveGuest'

it('keeps the labelled guest links on the scheduled guest', () => {
  const guest: Upcoming = {
    slug: 'sample',
    episode: 99,
    title: 'Sample episode',
    guest: 'Sample Guest',
    guest_links: ['https://example.com/a', { url: 'https://example.com/b', label: 'Listen' }],
    starts_at: '2099-01-01T12:00:00Z',
    duration_min: 90,
    watch_url: 'https://example.com',
    announce_urls: [],
    topics: [],
    summary: '',
  }
  const html = renderToStaticMarkup(<LiveGuest upcoming={[guest]} initial={guest} />)
  expect(html).toMatch(/href="https:\/\/example\.com\/a"[^>]*>Follow Sample Guest</)
  expect(html).toMatch(/href="https:\/\/example\.com\/b"[^>]*>Listen</)
})
