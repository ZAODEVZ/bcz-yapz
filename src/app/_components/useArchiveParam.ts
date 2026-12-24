'use client'

import { useEffect, useSyncExternalStore } from 'react'
import { useSearchParams } from 'next/navigation'

const CHANGE = 'archivechange'

function subscribe(update: () => void) {
  window.addEventListener('popstate', update)
  window.addEventListener(CHANGE, update)
  return () => {
    window.removeEventListener('popstate', update)
    window.removeEventListener(CHANGE, update)
  }
}

/**
 * One archive filter, kept in the address so it can be shared and reloaded.
 * The server snapshot is empty, so the static page still holds every episode;
 * useSearchParams here would drop the list from the built HTML.
 */
export function useArchiveParam(key: 'tab' | 'topic' | 'guest') {
  const value = useSyncExternalStore(
    subscribe,
    () => new URLSearchParams(window.location.search).get(key) ?? '',
    () => ''
  )

  function setValue(next: string | null) {
    const url = new URL(window.location.href)
    if (next) url.searchParams.set(key, next)
    else url.searchParams.delete(key)
    window.history.replaceState(null, '', url)
    window.dispatchEvent(new Event(CHANGE))
  }

  return [value, setValue] as const
}

/** Tells the filters about router links to the same page, which fire no popstate. */
export function ArchiveAddressWatcher() {
  const params = useSearchParams()
  useEffect(() => {
    window.dispatchEvent(new Event(CHANGE))
  }, [params])
  return null
}
