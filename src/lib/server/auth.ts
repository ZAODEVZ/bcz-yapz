import { cookies } from 'next/headers'
import { db, dbConfigured, eq } from './db'
import { decodeSession, SESSION_COOKIE, type Session } from './session'
import { canModerate, isAdmin, moderatedEpisodes, type RoleRow } from '@/lib/roles'

export interface Viewer {
  fid: number
  username: string
  displayName: string
  pfp: string | null
  admin: boolean
  moderates: string[]
}

export async function getSession(): Promise<Session | null> {
  const jar = await cookies()
  return decodeSession(jar.get(SESSION_COOKIE)?.value)
}

export async function rolesFor(fid: number): Promise<RoleRow[]> {
  if (!dbConfigured()) return []
  return db<RoleRow[]>(`yapz_roles?fid=${eq(fid)}&select=fid,role,episode_slug`)
}

export async function getViewer(): Promise<Viewer | null> {
  const s = await getSession()
  if (!s) return null
  const rows = await rolesFor(s.fid)
  let displayName = s.username
  let pfp: string | null = null
  if (dbConfigured()) {
    const u = await db<{ display_name: string | null; pfp_url: string | null }[]>(
      `yapz_users?fid=${eq(s.fid)}&select=display_name,pfp_url`,
    )
    displayName = u[0]?.display_name || s.username
    pfp = u[0]?.pfp_url ?? null
  }
  return { fid: s.fid, username: s.username, displayName, pfp, admin: isAdmin(s.fid, rows), moderates: moderatedEpisodes(s.fid, rows) }
}

export async function viewerCanModerate(fid: number, slug: string): Promise<boolean> {
  return canModerate(fid, slug, await rolesFor(fid))
}
