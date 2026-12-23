import { NextRequest, NextResponse } from 'next/server'
import { db, dbConfigured, DbError, eq } from '@/lib/server/db'
import { getSession, rolesFor } from '@/lib/server/auth'
import { envAdminFids, isAdmin, SLUG_RE, type Role } from '@/lib/roles'
import { getAllEpisodes } from '@/lib/episodes'
import { episodeCommentSlug } from '@/lib/invite'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

// Admin only: list, grant and remove roles. Guests are found by their
// Farcaster username among people who have signed in at least once.

async function requireAdmin() {
  const s = await getSession()
  if (!s) return { error: NextResponse.json({ error: 'Sign in first' }, { status: 401 }) }
  if (!dbConfigured()) return { error: NextResponse.json({ error: 'not set up' }, { status: 503 }) }
  if (!isAdmin(s.fid, await rolesFor(s.fid))) return { error: NextResponse.json({ error: 'Admins only' }, { status: 403 }) }
  return { s }
}

export async function GET() {
  const a = await requireAdmin()
  if (a.error) return a.error
  const roles = await db<unknown[]>('yapz_roles?select=id,fid,role,episode_slug,created_at,yapz_users(username,display_name)&order=created_at.desc')
  const users = await db<unknown[]>('yapz_users?select=fid,username,display_name,last_seen&order=last_seen.desc&limit=200')
  const audit = await db<unknown[]>('yapz_audit?select=id,fid,action,comment_id,episode_slug,created_at&order=created_at.desc&limit=50')
  return NextResponse.json({ roles, users, audit, envAdmins: envAdminFids() })
}

export async function POST(req: NextRequest) {
  const a = await requireAdmin()
  if (a.error) return a.error
  let input: unknown
  try { input = await req.json() } catch { return NextResponse.json({ error: 'bad request' }, { status: 400 }) }
  const o = (input && typeof input === 'object' ? input : {}) as Record<string, unknown>
  const username = typeof o.username === 'string' ? o.username.trim().replace(/^@/, '').toLowerCase() : ''
  const role = o.role === 'admin' || o.role === 'guest_admin' ? (o.role as Role) : null
  const slug = typeof o.slug === 'string' && o.slug ? o.slug : null
  if (!username || !role) return NextResponse.json({ error: 'Give a username and a role' }, { status: 400 })
  if (role === 'guest_admin') {
    if (!slug || !SLUG_RE.test(slug)) return NextResponse.json({ error: 'Pick the episode for a guest admin' }, { status: 400 })
    if (!(await getAllEpisodes()).some((e) => episodeCommentSlug(e) === slug)) return NextResponse.json({ error: 'no such episode' }, { status: 404 })
  }
  const users = await db<{ fid: number }[]>(`yapz_users?username=${eq(username)}&select=fid`)
  if (!users[0]) return NextResponse.json({ error: `@${username} has not signed in yet. Ask them to sign in once, then try again` }, { status: 404 })
  try {
    await db('yapz_roles', {
      method: 'POST',
      prefer: 'return=minimal',
      body: { fid: users[0].fid, role, episode_slug: role === 'guest_admin' ? slug : null, granted_by: a.s.fid },
    })
  } catch (e) {
    if (e instanceof DbError && e.message.includes(' 409')) return NextResponse.json({ error: `@${username} already has that role` }, { status: 409 })
    throw e
  }
  return NextResponse.json({ ok: true }, { status: 201 })
}

export async function DELETE(req: NextRequest) {
  const a = await requireAdmin()
  if (a.error) return a.error
  const id = Number(req.nextUrl.searchParams.get('id'))
  if (!Number.isInteger(id) || id <= 0) return NextResponse.json({ error: 'bad id' }, { status: 400 })
  await db(`yapz_roles?id=${eq(id)}`, { method: 'DELETE', prefer: 'return=minimal' })
  return NextResponse.json({ ok: true })
}
