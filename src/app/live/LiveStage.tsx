'use client'

import { useCallback, useMemo, useState } from 'react'
import { useHostname } from '../_components/useHostname'
import { chatUrl, parents, watch, type Status } from './twitch'
import { Video } from './Video'

const control =
  'inline-flex min-h-11 items-center justify-center rounded-md border border-white/10 bg-white/5 px-4 text-sm text-white/85 transition hover:border-gold/60 hover:text-gold'

const statusText: Record<Status, string> = {
  unknown: 'Status unknown',
  live: 'Live',
  offline: 'Offline',
}

function Chat({ hosts }: { hosts: string[] }) {
  const [state, setState] = useState<'loading' | 'unverified' | 'failed'>('loading')
  const observeChat = useCallback((frame: HTMLIFrameElement | null) => {
    if (!frame) return
    const fail = () => setState('failed')
    frame.addEventListener('error', fail)
    return () => frame.removeEventListener('error', fail)
  }, [])

  return (
    <aside
      id="twitch-chat"
      aria-label="Twitch chat"
      className="relative h-[440px] overflow-hidden rounded-2xl border border-white/10 bg-black lg:h-full lg:min-h-[440px]"
    >
      <div className="absolute inset-0 flex flex-col">
        <div className="flex h-12 shrink-0 items-center justify-between border-b border-white/10 px-4 text-sm">
          <strong role="status">
            {state === 'loading'
              ? 'Loading chat...'
              : state === 'failed'
                ? 'Chat unavailable'
                : 'Chat not loading?'}
          </strong>
          <a
            className="text-gold hover:underline"
            target="_blank"
            rel="noopener noreferrer"
            href={`${watch}/chat`}
          >
            Pop-out chat
          </a>
        </div>
        {hosts.length > 0 ? (
          <iframe
            className="min-h-0 w-full flex-1"
            title="BetterCallZaal Twitch chat"
            src={chatUrl(hosts)}
            loading="lazy"
            // Cross-origin frames can fire load even when blocked. Only a fresh
            // chat mount starts a new attempt after an explicit failure.
            onLoad={() => setState((previous) => (previous === 'failed' ? previous : 'unverified'))}
            ref={observeChat}
          />
        ) : null}
      </div>
    </aside>
  )
}

export function LiveStage() {
  const host = useHostname()
  const hosts = useMemo(
    () => (host ? parents(host, Array.from(window.location.ancestorOrigins ?? [])) : []),
    [host]
  )
  const [status, setStatus] = useState<Status>('unknown')
  const [cinema, setCinema] = useState(false)
  const [chat, setChat] = useState(false)

  function toggleCinema() {
    if (!cinema) setChat(false)
    setCinema(!cinema)
  }

  return (
    <div className={`mx-auto ${cinema ? 'max-w-[1680px]' : 'max-w-6xl'}`}>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <span
          role="status"
          aria-label="Twitch status"
          className={`rounded-md border px-2.5 py-1 text-xs font-semibold uppercase tracking-widest ${
            status === 'live'
              ? 'border-red-500 bg-red-600 text-white'
              : 'border-white/10 bg-white/5 text-white/75'
          }`}
        >
          {statusText[status]}
        </span>
        <div className="flex gap-2">
          <button type="button" onClick={toggleCinema} className={control}>
            {cinema ? 'Exit cinema' : 'Cinema mode'}
          </button>
          <button
            type="button"
            aria-expanded={chat}
            aria-controls={chat ? 'twitch-chat' : undefined}
            onClick={() => setChat(!chat)}
            className={control}
          >
            {chat ? 'Hide chat' : 'Show chat'}
          </button>
        </div>
      </div>
      <div className={chat ? 'grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1fr)_360px]' : ''}>
        <div className={`min-w-0 ${cinema && !chat ? '-mx-4 sm:-mx-6 lg:-mx-8' : ''}`}>
          <Video hosts={hosts} onStatus={setStatus} />
        </div>
        {chat ? <Chat hosts={hosts} /> : null}
      </div>
    </div>
  )
}
