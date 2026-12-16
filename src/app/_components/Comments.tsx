'use client'

import Link from 'next/link'
import { useCallback, useEffect, useState } from 'react'
import { SignInButton, signOut } from './SignInButton'

interface Viewer { fid: number; username: string; displayName: string; admin: boolean }
interface Comment {
  id: number
  fid: number
  body: string
  hidden: boolean
  created_at: string
  yapz_users?: { username: string; display_name: string | null; pfp_url: string | null } | null
}

function when(iso: string): string {
  const d = new Date(iso)
  return d.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })
}

export function Comments({ slug }: { slug: string }) {
  const [viewer, setViewer] = useState<Viewer | null>(null)
  const [comments, setComments] = useState<Comment[]>([])
  const [enabled, setEnabled] = useState(true)
  const [canModerate, setCanModerate] = useState(false)
  const [draft, setDraft] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [posting, setPosting] = useState(false)
  const [loaded, setLoaded] = useState(false)

  const apply = useCallback((me: unknown, list: unknown) => {
    setViewer((me as { viewer: Viewer | null }).viewer)
    const l = list as { comments?: Comment[]; enabled?: boolean; canModerate?: boolean }
    setComments(l.comments ?? [])
    setEnabled(l.enabled !== false)
    setCanModerate(Boolean(l.canModerate))
    setLoaded(true)
  }, [])

  const fetchAll = useCallback(
    () =>
      Promise.all([
        fetch('/api/me').then((r) => r.json()).catch(() => ({ viewer: null })),
        fetch(`/api/comments?slug=${encodeURIComponent(slug)}`).then((r) => r.json()).catch(() => ({ comments: [], enabled: false })),
      ]),
    [slug],
  )

  const load = useCallback(() => fetchAll().then(([me, list]) => apply(me, list)), [fetchAll, apply])

  useEffect(() => {
    let live = true
    fetchAll().then(([me, list]) => { if (live) apply(me, list) })
    return () => { live = false }
  }, [fetchAll, apply])

  async function post() {
    setPosting(true)
    setError(null)
    const res = await fetch('/api/comments', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ slug, body: draft }),
    })
    const json: unknown = await res.json().catch(() => ({}))
    setPosting(false)
    if (!res.ok) {
      const msg = (json as { error?: unknown }).error
      return setError(typeof msg === 'string' ? msg : 'Could not post. Try again.')
    }
    setDraft('')
    load()
  }

  async function act(id: number, method: 'PATCH' | 'DELETE', hidden?: boolean) {
    const res = await fetch(`/api/comments/${id}`, {
      method,
      headers: { 'content-type': 'application/json' },
      body: method === 'PATCH' ? JSON.stringify({ hidden }) : undefined,
    })
    if (!res.ok) setError('That did not work. Try again.')
    load()
  }

  if (loaded && !enabled) return null

  return (
    <section className="bg-[#0a1628] px-4 py-6 sm:px-6 lg:px-8" aria-labelledby="comments-heading">
      <div className="mx-auto max-w-3xl">
        <div className="flex items-baseline justify-between gap-3">
          <h2 id="comments-heading" className="text-lg font-semibold">
            Comments{comments.length ? <span className="text-white/60"> ({comments.filter((c) => !c.hidden).length})</span> : null}
          </h2>
          {viewer ? (
            <p className="text-xs text-white/60">
              Signed in as @{viewer.username}
              {viewer.admin ? <> . <Link href="/admin" className="text-[#f5a623] hover:underline">Admin</Link></> : null}
              {' . '}
              <button onClick={signOut} className="hover:text-[#f5a623]">Sign out</button>
            </p>
          ) : null}
        </div>

        <ul className="mt-4 space-y-4">
          {comments.map((c) => {
            const name = c.yapz_users?.display_name || c.yapz_users?.username || `fid ${c.fid}`
            const mine = viewer?.fid === c.fid
            return (
              <li key={c.id} className={`rounded-lg border border-white/10 p-3 ${c.hidden ? 'opacity-50' : ''}`}>
                <div className="flex items-center gap-2 text-xs text-white/60">
                  {c.yapz_users?.pfp_url ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={c.yapz_users.pfp_url} alt="" className="h-6 w-6 rounded-full" />
                  ) : null}
                  <span className="font-semibold text-white">{name}</span>
                  {c.yapz_users?.username ? <span>@{c.yapz_users.username}</span> : null}
                  <span>. {when(c.created_at)}</span>
                  {c.hidden ? <span className="text-[#f5a623]">. hidden</span> : null}
                </div>
                <p className="mt-2 whitespace-pre-line text-sm text-white/90">{c.body}</p>
                {canModerate || mine ? (
                  <div className="mt-2 flex gap-3 text-xs text-white/60">
                    {canModerate ? (
                      <button onClick={() => act(c.id, 'PATCH', !c.hidden)} className="hover:text-[#f5a623]">
                        {c.hidden ? 'Show' : 'Hide'}
                      </button>
                    ) : null}
                    <button onClick={() => act(c.id, 'DELETE')} className="hover:text-[#f5a623]">Delete</button>
                  </div>
                ) : null}
              </li>
            )
          })}
          {loaded && comments.length === 0 ? <li className="text-sm text-white/60">No comments yet. Start the conversation.</li> : null}
        </ul>

        <div className="mt-5">
          {viewer ? (
            <div className="space-y-2">
              <label htmlFor="comment-box" className="sr-only">Your comment</label>
              <textarea
                id="comment-box"
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                maxLength={2000}
                rows={3}
                placeholder="Say something about this episode"
                className="w-full rounded-lg border border-white/10 bg-white/5 p-3 text-sm text-white placeholder:text-white/40 focus:border-[#f5a623] focus:outline-none"
              />
              <div className="flex items-center justify-between">
                <span className="text-xs text-white/40">{draft.length}/2000</span>
                <button
                  onClick={post}
                  disabled={posting || !draft.trim()}
                  className="rounded-lg bg-[#f5a623] px-4 py-2 text-sm font-semibold text-[#0a1628] disabled:opacity-40"
                >
                  {posting ? 'Posting...' : 'Post'}
                </button>
              </div>
            </div>
          ) : loaded ? (
            <div className="space-y-2">
              <p className="text-sm text-white/70">Sign in with Farcaster to comment.</p>
              <SignInButton onSignedIn={load} />
            </div>
          ) : null}
          {error ? <p className="mt-2 text-sm text-[#f5a623]">{error}</p> : null}
        </div>
      </div>
    </section>
  )
}
