'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import Link from 'next/link'
import FlexSearchModule from 'flexsearch'
import { searchHitHref } from '@/lib/episode-path'

const FlexSearch = FlexSearchModule as unknown as {
  Document: new (opts: object) => FlexSearchDoc
}

interface FlexSearchDoc {
  add(doc: SearchDoc): void
  search(
    query: string,
    opts?: { limit?: number }
  ): Array<{ field: string; result: string[] }>
}

interface SearchDoc {
  id: string
  slug: string
  ep: string
  path: string
  guest: string
  guestOrg?: string
  topics: string[]
  startSec: number
  anchor?: string
  text: string
}

interface SearchIndex {
  docs: SearchDoc[]
}

function formatTimestamp(sec: number): string {
  const h = Math.floor(sec / 3600)
  const m = Math.floor((sec % 3600) / 60)
  const s = sec % 60
  if (h > 0) return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
  return `${m}:${String(s).padStart(2, '0')}`
}

function highlight(text: string, query: string): string {
  if (!query) return text
  const lower = text.toLowerCase()
  const q = query.toLowerCase()
  const idx = lower.indexOf(q)
  if (idx === -1) {
    return text.length > 220 ? `${text.slice(0, 220)}...` : text
  }
  const start = Math.max(0, idx - 60)
  const end = Math.min(text.length, idx + q.length + 140)
  const prefix = start > 0 ? '...' : ''
  const suffix = end < text.length ? '...' : ''
  return prefix + text.slice(start, end) + suffix
}

export function SearchBox() {
  const [query, setQuery] = useState('')
  const [index, setIndex] = useState<{
    engine: FlexSearchDoc
    docs: Map<string, SearchDoc>
  } | null>(null)
  const [failed, setFailed] = useState(false)
  const [open, setOpen] = useState(false)
  const requested = useRef(false)
  const containerRef = useRef<HTMLDivElement | null>(null)

  // One request at a time; a failure releases the guard so it can be retried.
  async function loadIndex() {
    if (requested.current) return
    requested.current = true
    setFailed(false)
    try {
      const res = await fetch('/search-index.json')
      if (!res.ok) throw new Error(`search index: HTTP ${res.status}`)
      const data: SearchIndex = await res.json()
      const engine = new FlexSearch.Document({
        document: {
          id: 'id',
          index: ['text', 'guest', 'guestOrg', 'topics', 'ep'],
        },
        tokenize: 'forward',
      })
      const docs = new Map<string, SearchDoc>()
      for (const doc of data.docs) {
        engine.add(doc)
        docs.set(doc.id, doc)
      }
      setIndex({ engine, docs })
    } catch (error) {
      console.error(error)
      requested.current = false
      setFailed(true)
    }
  }

  // Derived, so a query typed before the index arrives is answered when it does.
  const results = useMemo(() => {
    if (!query.trim() || !index) return []
    const hits = index.engine.search(query, { limit: 8 })
    const seen = new Set<string>()
    const merged: SearchDoc[] = []
    for (const fieldHits of hits) {
      for (const id of fieldHits.result) {
        if (seen.has(id)) continue
        seen.add(id)
        const doc = index.docs.get(id)
        if (doc) merged.push(doc)
        if (merged.length >= 12) break
      }
      if (merged.length >= 12) break
    }
    return merged
  }, [index, query])

  useEffect(() => {
    function onClick(e: MouseEvent) {
      if (!containerRef.current) return
      if (!containerRef.current.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', onClick)
    return () => document.removeEventListener('mousedown', onClick)
  }, [])

  return (
    <div ref={containerRef} className="relative w-full">
      <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3.5 text-white/45">
        <svg
          aria-hidden="true"
          viewBox="0 0 20 20"
          fill="none"
          className="h-4 w-4"
        >
          <circle cx="9" cy="9" r="6" stroke="currentColor" strokeWidth="1.6" />
          <path
            d="M14 14l3 3"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinecap="round"
          />
        </svg>
      </div>
      <input
        id="search"
        type="search"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        onFocus={() => {
          loadIndex()
          setOpen(true)
        }}
        placeholder="Search every transcript..."
        className="w-full rounded-lg border border-white/10 bg-white/5 py-2.5 pl-10 pr-3 text-sm text-white placeholder-white/40 transition focus:border-[#f5a623] focus:outline-none focus:ring-1 focus:ring-[#f5a623]/40"
        aria-label="Search transcripts"
      />
      {open && query.trim().length > 0 ? (
        <div className="absolute left-0 right-0 top-full z-20 mt-2 max-h-96 overflow-y-auto rounded-md border border-white/10 bg-[#0d1b2a] shadow-lg">
          {failed ? (
            <p role="alert" className="px-3 py-2 text-xs text-white/60">
              Search could not load.{' '}
              <button type="button" onClick={loadIndex} className="text-[#f5a623] underline">
                Retry
              </button>
            </p>
          ) : !index ? (
            <p className="px-3 py-2 text-xs text-white/60">Loading transcripts...</p>
          ) : results.length === 0 ? (
            <p className="px-3 py-2 text-xs text-white/60">No matches.</p>
          ) : (
            <ul className="divide-y divide-white/5">
              {results.map((r) => (
                <li key={r.id}>
                  <Link
                    href={r.anchor ? `${r.path}#${r.anchor}` : searchHitHref(r, r.startSec)}
                    onClick={() => setOpen(false)}
                    className="block px-3 py-2 text-sm transition hover:bg-white/5"
                  >
                    <div className="flex items-center justify-between gap-2 text-xs text-white/60">
                      <span className="font-semibold text-[#f5a623]">
                        {r.ep} - {r.guest}
                        {r.guestOrg ? ` (${r.guestOrg})` : ''}
                      </span>
                      <span className="font-mono">{formatTimestamp(r.startSec)}</span>
                    </div>
                    <p className="mt-1 text-white/80">
                      {highlight(r.text, query)}
                    </p>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      ) : null}
    </div>
  )
}
