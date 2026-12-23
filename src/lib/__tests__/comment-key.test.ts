import { describe, expect, it, vi } from 'vitest'
import { NextRequest } from 'next/server'
import { POST } from '@/app/api/comments/route'

vi.mock('@/lib/server/db', () => ({ db: async () => [], dbConfigured: () => true, eq: (v: string) => `eq.${v}` }))
vi.mock('@/lib/server/auth', () => ({ getSession: async () => ({ fid: 1 }), viewerCanModerate: async () => false }))
vi.mock('@/lib/episodes', () => ({
  getAllEpisodes: async () => [{ slug: '2026-12-22-aaron-eat', frontmatter: { comment_slug: '2026-12-22-aaron' } }],
}))

const post = (slug: string) =>
  POST(new NextRequest('http://localhost/api/comments', { method: 'POST', body: JSON.stringify({ slug, body: 'hello' }) }))

describe('comments on a published episode', () => {
  it('are saved under the key the upcoming page used, not the file name', async () => {
    expect((await post('2026-12-22-aaron')).status).toBe(201)
    expect((await post('2026-12-22-aaron-eat')).status).toBe(404)
  })
})
