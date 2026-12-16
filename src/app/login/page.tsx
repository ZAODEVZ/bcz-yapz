import type { Metadata } from 'next'
import Link from 'next/link'
import { LoginBox } from './LoginBox'

export const metadata: Metadata = {
  title: 'Sign in - BCZ YapZ',
  robots: { index: false, follow: false },
}

export default function LoginPage() {
  return (
    <main className="min-h-screen bg-[#0a1628] px-4 py-8 text-white sm:px-6 lg:px-8">
      <div className="mx-auto max-w-md">
        <Link href="/" className="text-xs text-white/60 hover:text-[#f5a623]">&larr; All episodes</Link>
        <h1 className="mt-3 text-2xl font-bold">Sign in</h1>
        <p className="mt-2 text-sm text-white/70">Sign in with Farcaster to comment on episodes. Admins and guest admins manage comments from here too.</p>
        <div className="mt-6">
          <LoginBox />
        </div>
      </div>
    </main>
  )
}
