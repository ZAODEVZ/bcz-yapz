'use client'

import { SignInButton } from '@/app/_components/SignInButton'

export function LoginBox() {
  return <SignInButton onSignedIn={() => { window.location.href = '/admin' }} />
}
