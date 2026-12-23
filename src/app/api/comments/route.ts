import { NextRequest, NextResponse } from 'next/server'
import { db, dbConfigured, eq } from '@/lib/server/db'
import { getSession, viewerCanModerate } from '@/lib/server/auth'
import { cleanComment, SLUG_RE } from '@/lib/roles'
import { getAllEpisodes } from '@/lib/episodes'
import { commentSlug, episodeCommentSlug } from '@/lib/invite'
import { getAllUpcoming } from '@/lib/upcoming'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

export interface CommentRow {
  id: number
  episode_slug: string
  fid: number
  body: string
  hidden: boolean
  created_at: string
  yapz_users?: { username: string; display_name: string | null; pfp_url: string | null } | null
}

const SELECT = 'select=id,episode_slug,fid,body,hidden,created_at,yapz_users(username,display_name,pfp_url)'

// GET /api/comments?slug=<episode>: visible comments, oldest first. Moderators
// of that episode also get the hidden ones, marked hidden.
export async function GET(req: NextRequest) {
  const slug = req.nextUrl.searchParams.get('slug') ?? ''
  if (!SLUG_RE.test(slug)) return NextResponse.json({ error: 'bad slug' }, { status: 400 })
  if (!dbConfigured()) return NextResponse.json({ comments: [], enabled: false })
  const s = await getSession()
  const mod = s ? await viewerCanModerate(s.fid, slug) : false
  const rows = await db<CommentRow[]>(
    `yapz_comments?episode_slug=${eq(slug)}${mod ? '' : '&hidden=is.false'}&${SELECT}&order=created_at.asc&limit=500`,
  )
  return NextResponse.json({ comments: rows, enabled: true, canModerate: mod })
}

// POST /api/comments { slug, body }: signed-in viewers only.
export async function POST(req: NextRequest) {
  const s = await getSession()
  if (!s) return NextResponse.json({ error: 'Sign in to comment' }, { status: 401 })
  if (!dbConfigured()) return NextResponse.json({ error: 'Comments are not set up yet' }, { status: 503 })
  let input: unknown
  try { input = await req.json() } catch { return NextResponse.json({ error: 'bad request' }, { status: 400 }) }
  const o = (input && typeof input === 'object' ? input : {}) as Record<string, unknown>
  const slug = typeof o.slug === 'string' ? o.slug : ''
  const body = cleanComment(o.body)
  if (!SLUG_RE.test(slug)) return NextResponse.json({ error: 'bad slug' }, { status: 400 })
  if (!body) return NextResponse.json({ error: 'Comments are 1 to 2000 characters' }, { status: 400 })
  const episodes = await getAllEpisodes()
  const known = episodes.some((e) => episodeCommentSlug(e) === slug) || getAllUpcoming().some((u) => commentSlug(u) === slug)
  if (!known) return NextResponse.json({ error: 'no such episode' }, { status: 404 })

  // Light flood guard: at most 5 comments a minute per person.
  const since = new Date(Date.now() - 60_000).toISOString()
  const recent = await db<{ id: number }[]>(`yapz_comments?fid=${eq(s.fid)}&created_at=gte.${encodeURIComponent(since)}&select=id`)
  if (recent.length >= 5) return NextResponse.json({ error: 'Slow down a little, try again in a minute' }, { status: 429 })

  const rows = await db<CommentRow[]>(`yapz_comments?${SELECT}`, {
    method: 'POST',
    prefer: 'return=representation',
    body: { episode_slug: slug, fid: s.fid, body },
  })
  return NextResponse.json({ comment: rows[0] }, { status: 201 })
}
