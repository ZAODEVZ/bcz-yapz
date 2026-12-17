// Who can do what. Pure functions so they are easy to test; the server
// routes load the role rows and call these.
//
// - admin: Zaal and IMan (ADMIN_FIDS env) plus anyone granted "admin".
//   Moderates every episode and manages roles.
// - guest_admin: granted per episode. Moderates comments on that episode only.
// - everyone signed in: can comment, and delete their own comments.

export type Role = 'admin' | 'guest_admin'

export interface RoleRow {
  fid: number
  role: Role
  episode_slug: string | null
}

export function envAdminFids(value = process.env.ADMIN_FIDS ?? ''): number[] {
  return value
    .split(',')
    .map((s) => Number(s.trim()))
    .filter((n) => Number.isInteger(n) && n > 0)
}

export function isAdmin(fid: number, rows: RoleRow[], envFids = envAdminFids()): boolean {
  return envFids.includes(fid) || rows.some((r) => r.fid === fid && r.role === 'admin')
}

export function canModerate(fid: number, slug: string, rows: RoleRow[], envFids = envAdminFids()): boolean {
  if (isAdmin(fid, rows, envFids)) return true
  return rows.some((r) => r.fid === fid && r.role === 'guest_admin' && r.episode_slug === slug)
}

export function moderatedEpisodes(fid: number, rows: RoleRow[]): string[] {
  return rows
    .filter((r) => r.fid === fid && r.role === 'guest_admin' && r.episode_slug)
    .map((r) => r.episode_slug as string)
}

export const COMMENT_MAX = 2000

export function cleanComment(input: unknown): string | null {
  if (typeof input !== 'string') return null
  const t = input.replace(/\r\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim()
  if (!t || t.length > COMMENT_MAX) return null
  return t
}

export const SLUG_RE = /^[a-z0-9][a-z0-9-]{0,120}$/
