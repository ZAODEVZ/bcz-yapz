import { NextRequest, NextResponse } from 'next/server'
import { db, dbConfigured } from '@/lib/server/db'
import { encodeSession, SESSION_COOKIE, SESSION_MAX_AGE } from '@/lib/server/session'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

// Sign In With Neynar. The browser hands us a signer_uuid; we look it up with
// Neynar SERVER-SIDE and take the fid from Neynar's answer, never from the
// browser. Same trust model as ZAOcowork's /api/auth/farcaster.

interface NeynarSigner { status?: string; fid?: number }
interface NeynarUser { username?: string; display_name?: string; pfp_url?: string }

async function neynar<T>(path: string, key: string): Promise<T | null> {
  const res = await fetch(`https://api.neynar.com/v2/farcaster/${path}`, {
    headers: { api_key: key, accept: 'application/json' },
    signal: AbortSignal.timeout(10_000),
  })
  return res.ok ? ((await res.json()) as T) : null
}

export async function POST(req: NextRequest) {
  const key = process.env.NEYNAR_API_KEY
  if (!key || !process.env.SESSION_SECRET) return NextResponse.json({ error: 'Sign-in is not set up yet' }, { status: 503 })

  let body: unknown
  try { body = await req.json() } catch { return NextResponse.json({ error: 'bad request' }, { status: 400 }) }
  const signerUuid = body && typeof body === 'object' && typeof (body as Record<string, unknown>).signer_uuid === 'string'
    ? ((body as Record<string, unknown>).signer_uuid as string) : ''
  if (!/^[0-9a-f-]{36}$/i.test(signerUuid)) return NextResponse.json({ error: 'missing signer' }, { status: 400 })

  const signer = await neynar<NeynarSigner>(`signer?signer_uuid=${encodeURIComponent(signerUuid)}`, key)
  if (!signer || signer.status !== 'approved' || !signer.fid) return NextResponse.json({ error: 'Farcaster did not approve this sign-in' }, { status: 401 })

  const users = await neynar<{ users?: NeynarUser[] }>(`user/bulk?fids=${signer.fid}`, key)
  const u = users?.users?.[0] ?? {}
  const username = u.username || `fid${signer.fid}`

  if (dbConfigured()) {
    await db('yapz_users?on_conflict=fid', {
      method: 'POST',
      prefer: 'resolution=merge-duplicates,return=minimal',
      body: { fid: signer.fid, username, display_name: u.display_name ?? null, pfp_url: u.pfp_url ?? null, last_seen: new Date().toISOString() },
    })
  }

  const res = NextResponse.json({ ok: true, fid: signer.fid, username })
  res.cookies.set(SESSION_COOKIE, encodeSession({ fid: signer.fid, username }), {
    httpOnly: true, secure: true, sameSite: 'lax', path: '/', maxAge: SESSION_MAX_AGE,
  })
  return res
}
