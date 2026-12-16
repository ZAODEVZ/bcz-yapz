'use client'

import { useEffect, useState } from 'react'

// Sign In With Neynar: the script renders Farcaster's button and opens the
// approval popup. On success we send the signer_uuid to our server, which
// verifies it with Neynar before it sets the session cookie.

const SIWN_SCRIPT = 'https://neynarxyz.github.io/siwn/raw/1.2.0/index.js'

declare global {
  interface Window {
    onYapzSignIn?: (data: { signer_uuid?: string }) => void
  }
}

export function SignInButton({ onSignedIn }: { onSignedIn?: () => void }) {
  const clientId = process.env.NEXT_PUBLIC_NEYNAR_CLIENT_ID
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (!clientId) return
    window.onYapzSignIn = async (data) => {
      if (!data?.signer_uuid) return setError('Farcaster sign-in did not finish. Try again.')
      setBusy(true)
      setError(null)
      try {
        const res = await fetch('/api/auth/farcaster', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ signer_uuid: data.signer_uuid }),
        })
        const json: unknown = await res.json().catch(() => ({}))
        if (!res.ok) {
          const msg = (json as { error?: unknown }).error
          setError(typeof msg === 'string' ? msg : 'Sign-in failed. Try again.')
          return
        }
        if (onSignedIn) onSignedIn()
        else window.location.reload()
      } catch {
        setError('Network error. Try again.')
      } finally {
        setBusy(false)
      }
    }
    const s = document.createElement('script')
    s.src = SIWN_SCRIPT
    s.async = true
    document.body.appendChild(s)
    return () => {
      s.remove()
      delete window.onYapzSignIn
    }
  }, [clientId, onSignedIn])

  if (!clientId) return <p className="text-sm text-white/60">Sign-in is not set up yet.</p>

  return (
    <div className="space-y-2">
      <div
        className="neynar_signin"
        data-client_id={clientId}
        data-success-callback="onYapzSignIn"
        data-theme="dark"
        data-variant="farcaster"
      />
      {busy ? <p className="text-sm text-white/60">Signing you in...</p> : null}
      {error ? <p className="text-sm text-[#f5a623]">{error}</p> : null}
    </div>
  )
}

export async function signOut() {
  await fetch('/api/auth/logout', { method: 'POST' })
  window.location.reload()
}
