'use client'

import { useSyncExternalStore } from 'react'

// The hostname is fixed for the lifetime of the document.
const subscribe = () => () => {}
const hostname = () => window.location.hostname
const serverHostname = () => null

export function useHostname() {
  return useSyncExternalStore(subscribe, hostname, serverHostname)
}
