'use client'

import { useCallback, useEffect, useState } from 'react'
import { SignInButton, signOut } from '@/app/_components/SignInButton'

interface Viewer { fid: number; username: string; displayName: string; admin: boolean; moderates: string[] }
interface RoleRow { id: number; fid: number; role: 'admin' | 'guest_admin'; episode_slug: string | null; yapz_users?: { username: string; display_name: string | null } | null }
interface UserRow { fid: number; username: string; display_name: string | null; last_seen: string }
interface AuditRow { id: number; fid: number; action: string; comment_id: number | null; episode_slug: string | null; created_at: string }
interface Data { roles: RoleRow[]; users: UserRow[]; audit: AuditRow[]; envAdmins: number[] }
export interface EpisodeOption { slug: string; label: string; href: string }

const input = 'rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-sm text-white placeholder:text-white/40 focus:border-[#f5a623] focus:outline-none'
const button = 'rounded-lg bg-[#f5a623] px-4 py-2 text-sm font-semibold text-[#0a1628] disabled:opacity-40'

export function AdminPanel({ episodes }: { episodes: EpisodeOption[] }) {
  const [viewer, setViewer] = useState<Viewer | null | undefined>(undefined)
  const [data, setData] = useState<Data | null>(null)
  const [username, setUsername] = useState('')
  const [role, setRole] = useState<'guest_admin' | 'admin'>('guest_admin')
  const [slug, setSlug] = useState(episodes[0]?.slug ?? '')
  const [msg, setMsg] = useState<string | null>(null)

  const fetchAll = useCallback(async (): Promise<[Viewer | null, Data | null]> => {
    const me = (await fetch('/api/me').then((r) => r.json()).catch(() => ({ viewer: null }))) as { viewer: Viewer | null }
    if (!me.viewer?.admin) return [me.viewer, null]
    const res = await fetch('/api/admin/roles')
    return [me.viewer, res.ok ? ((await res.json()) as Data) : null]
  }, [])

  const load = useCallback(() => fetchAll().then(([v, d]) => { setViewer(v); setData(d) }), [fetchAll])

  useEffect(() => {
    let live = true
    fetchAll().then(([v, d]) => { if (live) { setViewer(v); setData(d) } })
    return () => { live = false }
  }, [fetchAll])

  async function grant() {
    setMsg(null)
    const res = await fetch('/api/admin/roles', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ username, role, slug: role === 'guest_admin' ? slug : null }),
    })
    const json: unknown = await res.json().catch(() => ({}))
    if (!res.ok) {
      const e = (json as { error?: unknown }).error
      return setMsg(typeof e === 'string' ? e : 'Could not add that role')
    }
    setMsg(`@${username.replace(/^@/, '')} added`)
    setUsername('')
    load()
  }

  async function revoke(id: number) {
    await fetch(`/api/admin/roles?id=${id}`, { method: 'DELETE' })
    load()
  }

  const label = (s: string | null) => episodes.find((e) => e.slug === s)?.label ?? s ?? 'All episodes'

  if (viewer === undefined) return <p className="text-sm text-white/60">Loading...</p>

  if (!viewer)
    return (
      <div className="space-y-3">
        <p className="text-sm text-white/70">Sign in with Farcaster to open the admin panel.</p>
        <SignInButton onSignedIn={load} />
      </div>
    )

  if (!viewer.admin)
    return (
      <div className="space-y-3 text-sm text-white/80">
        <p>Signed in as @{viewer.username}.</p>
        {viewer.moderates.length ? (
          <>
            <p>You are a guest admin for these episodes. Open one to hide or delete comments:</p>
            <ul className="list-disc pl-5">
              {viewer.moderates.map((s) => (
                <li key={s}><a href={`${episodes.find((e) => e.slug === s)?.href ?? `/ep/${s}`}#comments-heading`} className="text-[#f5a623] hover:underline">{label(s)}</a></li>
              ))}
            </ul>
          </>
        ) : (
          <p>You do not have an admin role yet. Zaal or IMan can add you.</p>
        )}
        <button onClick={signOut} className="text-white/60 hover:text-[#f5a623]">Sign out</button>
      </div>
    )

  return (
    <div className="space-y-8">
      <p className="text-sm text-white/60">
        Signed in as @{viewer.username} (admin). <button onClick={signOut} className="hover:text-[#f5a623]">Sign out</button>
      </p>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold">Add an admin</h2>
        <p className="text-sm text-white/60">They need to sign in once first. A guest admin can hide and delete comments on their episode only. An admin runs everything.</p>
        <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
          <input value={username} onChange={(e) => setUsername(e.target.value)} placeholder="Farcaster username" aria-label="Farcaster username" className={input} />
          <select value={role} onChange={(e) => setRole(e.target.value === 'admin' ? 'admin' : 'guest_admin')} aria-label="Role" className={input}>
            <option value="guest_admin">Guest admin</option>
            <option value="admin">Admin</option>
          </select>
          {role === 'guest_admin' ? (
            <select value={slug} onChange={(e) => setSlug(e.target.value)} aria-label="Episode" className={`${input} sm:max-w-xs`}>
              {episodes.map((e) => <option key={e.slug} value={e.slug}>{e.label}</option>)}
            </select>
          ) : null}
          <button onClick={grant} disabled={!username.trim()} className={button}>Add</button>
        </div>
        {msg ? <p className="text-sm text-[#f5a623]">{msg}</p> : null}
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold">Roles</h2>
        <ul className="divide-y divide-white/10 rounded-lg border border-white/10">
          {(data?.envAdmins ?? []).map((fid) => (
            <li key={`env-${fid}`} className="flex justify-between gap-3 p-3 text-sm">
              <span>fid {fid} <span className="text-white/60">. admin (set in the site settings)</span></span>
            </li>
          ))}
          {(data?.roles ?? []).map((r) => (
            <li key={r.id} className="flex items-center justify-between gap-3 p-3 text-sm">
              <span>
                @{r.yapz_users?.username ?? r.fid}{' '}
                <span className="text-white/60">. {r.role === 'admin' ? 'admin' : `guest admin, ${label(r.episode_slug)}`}</span>
              </span>
              <button onClick={() => revoke(r.id)} className="text-white/60 hover:text-[#f5a623]">Remove</button>
            </li>
          ))}
        </ul>
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold">People who signed in</h2>
        <ul className="divide-y divide-white/10 rounded-lg border border-white/10 text-sm">
          {(data?.users ?? []).map((u) => (
            <li key={u.fid} className="flex justify-between gap-3 p-3">
              <span>{u.display_name || u.username} <span className="text-white/60">@{u.username}</span></span>
              <span className="text-white/40">{new Date(u.last_seen).toLocaleDateString()}</span>
            </li>
          ))}
          {data && data.users.length === 0 ? <li className="p-3 text-white/60">Nobody yet.</li> : null}
        </ul>
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold">Recent moderation</h2>
        <ul className="divide-y divide-white/10 rounded-lg border border-white/10 text-sm">
          {(data?.audit ?? []).map((a) => (
            <li key={a.id} className="p-3 text-white/80">
              fid {a.fid} {a.action === 'hide' ? 'hid' : a.action === 'show' ? 'showed' : 'deleted'} comment {a.comment_id} on {label(a.episode_slug)}
              <span className="text-white/40"> . {new Date(a.created_at).toLocaleString()}</span>
            </li>
          ))}
          {data && data.audit.length === 0 ? <li className="p-3 text-white/60">Nothing yet.</li> : null}
        </ul>
      </section>
    </div>
  )
}
