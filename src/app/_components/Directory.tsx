'use client'

import { useState, type ReactNode } from 'react'

interface DirectoryProps {
  label: string
  className: string
  /** Each card is an <li> with its own key. */
  entries: { keywords: string; card: ReactNode }[]
}

export function Directory({ label, className, entries }: DirectoryProps) {
  const [query, setQuery] = useState('')
  const term = query.trim().toLowerCase()
  const matches = entries.filter(({ keywords }) => keywords.toLowerCase().includes(term))

  return (
    <>
      <label className="mt-8 block max-w-md text-sm font-semibold">
        {label}
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          className="mt-2 block w-full rounded-lg border border-white/20 bg-white/5 px-3 py-2.5 text-sm font-normal text-white focus:border-[#f5a623]/60 focus:outline-none"
        />
      </label>
      <p role="status" className="mt-2 text-sm text-white/65">
        {matches.length > 0
          ? `Showing ${matches.length} of ${entries.length}`
          : 'No matches. Try a different spelling.'}
      </p>
      <ul className={className}>{matches.map(({ card }) => card)}</ul>
    </>
  )
}
