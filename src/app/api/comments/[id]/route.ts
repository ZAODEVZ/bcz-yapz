import { NextRequest, NextResponse } from 'next/server'
import { db, dbConfigured, eq } from '@/lib/server/db'
import { getSession, viewerCanModerate } from '@/lib/server/auth'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

interface Ctx { params: Promise<{ id: string }> }

async function load(idRaw: string) {
  const id = Number(idRaw)
  if (!Number.isInteger(id) || id <= 0) return null
  const rows = await db<{ id: number; fid: number; episode_slug: string }[]>(`yapz_comments?id=${eq(id)}&select=id,fid,episode_slug`)
  return rows[0] ?? null
}

async function audit(fid: number, action: string, commentId: number, slug: string) {
  await db('yapz_audit', { method: 'POST', prefer: 'return=minimal', body: { fid, action, comment_id: commentId, episode_slug: slug } })
}

// PATCH { hidden: boolean }: moderators of the episode hide or show a comment.
export async function PATCH(req: NextRequest, ctx: Ctx) {
  const s = await getSession()
  if (!s) return NextResponse.json({ error: 'Sign in first' }, { status: 401 })
  if (!dbConfigured()) return NextResponse.json({ error: 'not set up' }, { status: 503 })
  const c = await load((await ctx.params).id)
  if (!c) return NextResponse.json({ error: 'not found' }, { status: 404 })
  if (!(await viewerCanModerate(s.fid, c.episode_slug))) return NextResponse.json({ error: 'Only admins of this episode can do that' }, { status: 403 })
  let input: unknown
  try { input = await req.json() } catch { return NextResponse.json({ error: 'bad request' }, { status: 400 }) }
  const hidden = (input as Record<string, unknown> | null)?.hidden
  if (typeof hidden !== 'boolean') return NextResponse.json({ error: 'hidden must be true or false' }, { status: 400 })
  await db(`yapz_comments?id=${eq(c.id)}`, { method: 'PATCH', prefer: 'return=minimal', body: { hidden } })
  await audit(s.fid, hidden ? 'hide' : 'show', c.id, c.episode_slug)
  return NextResponse.json({ ok: true })
}

// DELETE: the author, or a moderator of the episode.
export async function DELETE(_req: NextRequest, ctx: Ctx) {
  const s = await getSession()
  if (!s) return NextResponse.json({ error: 'Sign in first' }, { status: 401 })
  if (!dbConfigured()) return NextResponse.json({ error: 'not set up' }, { status: 503 })
  const c = await load((await ctx.params).id)
  if (!c) return NextResponse.json({ error: 'not found' }, { status: 404 })
  if (c.fid !== s.fid && !(await viewerCanModerate(s.fid, c.episode_slug))) return NextResponse.json({ error: 'Only the author or an admin can delete this' }, { status: 403 })
  await db(`yapz_comments?id=${eq(c.id)}`, { method: 'DELETE', prefer: 'return=minimal' })
  await audit(s.fid, 'delete', c.id, c.episode_slug)
  return NextResponse.json({ ok: true })
}
