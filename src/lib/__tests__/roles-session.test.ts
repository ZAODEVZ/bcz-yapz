import { describe, expect, it } from 'vitest'
import { canModerate, cleanComment, envAdminFids, isAdmin, moderatedEpisodes, SLUG_RE, type RoleRow } from '../roles'
import { decodeSession, encodeSession, SESSION_MAX_AGE } from '../server/session'

const KEY = 'k'.repeat(40)

describe('session cookie', () => {
  it('round-trips a signed session', () => {
    const v = encodeSession({ fid: 19640, username: 'zaal' }, 1_000_000, KEY)
    expect(decodeSession(v, 1_000_000, KEY)).toMatchObject({ fid: 19640, username: 'zaal' })
  })
  it('rejects a tampered body', () => {
    const v = encodeSession({ fid: 1, username: 'a' }, 0, KEY)
    const [, sig] = v.split('.')
    const forged = Buffer.from(JSON.stringify({ fid: 2, username: 'b', exp: 9e9 })).toString('base64url')
    expect(decodeSession(`${forged}.${sig}`, 0, KEY)).toBeNull()
  })
  it('rejects another key', () => {
    const v = encodeSession({ fid: 1, username: 'a' }, 0, KEY)
    expect(decodeSession(v, 0, 'x'.repeat(40))).toBeNull()
  })
  it('expires', () => {
    const v = encodeSession({ fid: 1, username: 'a' }, 0, KEY)
    expect(decodeSession(v, (SESSION_MAX_AGE + 1) * 1000, KEY)).toBeNull()
  })
  it('ignores junk', () => {
    expect(decodeSession(undefined, 0, KEY)).toBeNull()
    expect(decodeSession('abc', 0, KEY)).toBeNull()
    expect(decodeSession('a.b.c', 0, KEY)).toBeNull()
  })
})

describe('roles', () => {
  const rows: RoleRow[] = [
    { fid: 5, role: 'guest_admin', episode_slug: '2026-12-08-tom-jubjub' },
    { fid: 7, role: 'admin', episode_slug: null },
  ]
  it('reads admin fids from env', () => {
    expect(envAdminFids('19640, 3,x,,0')).toEqual([19640, 3])
  })
  it('env admins and granted admins moderate everything', () => {
    expect(isAdmin(19640, rows, [19640])).toBe(true)
    expect(isAdmin(7, rows, [])).toBe(true)
    expect(canModerate(7, 'any-ep', rows, [])).toBe(true)
  })
  it('guest admins moderate their own episode only', () => {
    expect(isAdmin(5, rows, [])).toBe(false)
    expect(canModerate(5, '2026-12-08-tom-jubjub', rows, [])).toBe(true)
    expect(canModerate(5, '2026-11-22-gneric-vibez', rows, [])).toBe(false)
    expect(moderatedEpisodes(5, rows)).toEqual(['2026-12-08-tom-jubjub'])
  })
  it('strangers moderate nothing', () => {
    expect(canModerate(99, '2026-12-08-tom-jubjub', rows, [])).toBe(false)
  })
})

describe('comments and slugs', () => {
  it('trims and bounds comments', () => {
    expect(cleanComment('  hi  ')).toBe('hi')
    expect(cleanComment('a\r\n\n\n\nb')).toBe('a\n\nb')
    expect(cleanComment('')).toBeNull()
    expect(cleanComment('x'.repeat(2001))).toBeNull()
    expect(cleanComment(42)).toBeNull()
  })
  it('only accepts episode-shaped slugs', () => {
    expect(SLUG_RE.test('2026-12-08-tom-jubjub')).toBe(true)
    expect(SLUG_RE.test('../etc')).toBe(false)
    expect(SLUG_RE.test('a&b=c')).toBe(false)
  })
})
