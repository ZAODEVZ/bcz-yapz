import { createHmac, timingSafeEqual } from 'node:crypto'

// Signed session cookie. The HMAC signature is the trust boundary: a cookie
// with a valid signature was issued by this server after a verified Farcaster
// sign-in. Format: base64url(json).base64url(hmac).

export const SESSION_COOKIE = 'yapz-session'
export const SESSION_MAX_AGE = 60 * 60 * 24 * 30

export interface Session {
  fid: number
  username: string
  exp: number
}

function secret(): string {
  const s = process.env.SESSION_SECRET
  if (!s || s.length < 32) throw new Error('SESSION_SECRET must be set (32+ characters)')
  return s
}

const b64 = (buf: Buffer) => buf.toString('base64url')
const sign = (data: string, key: string) => createHmac('sha256', key).update(data).digest()

export function encodeSession(s: Omit<Session, 'exp'>, now = Date.now(), key = secret()): string {
  const body: Session = { ...s, exp: Math.floor(now / 1000) + SESSION_MAX_AGE }
  const data = b64(Buffer.from(JSON.stringify(body)))
  return `${data}.${b64(sign(data, key))}`
}

export function decodeSession(value: string | undefined, now = Date.now(), key?: string): Session | null {
  if (!value) return null
  const [data, sig] = value.split('.')
  if (!data || !sig) return null
  let k: string
  try {
    k = key ?? secret()
  } catch {
    return null
  }
  const expected = sign(data, k)
  const given = Buffer.from(sig, 'base64url')
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) return null
  let parsed: unknown
  try {
    parsed = JSON.parse(Buffer.from(data, 'base64url').toString('utf8'))
  } catch {
    return null
  }
  if (!parsed || typeof parsed !== 'object') return null
  const p = parsed as Record<string, unknown>
  if (typeof p.fid !== 'number' || typeof p.username !== 'string' || typeof p.exp !== 'number') return null
  if (p.exp * 1000 < now) return null
  return { fid: p.fid, username: p.username, exp: p.exp }
}
