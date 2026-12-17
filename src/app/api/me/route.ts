import { NextResponse } from 'next/server'
import { getViewer } from '@/lib/server/auth'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

export async function GET() {
  try {
    return NextResponse.json({ viewer: await getViewer() })
  } catch {
    return NextResponse.json({ viewer: null })
  }
}
