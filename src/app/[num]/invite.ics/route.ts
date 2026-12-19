import { calendarFile } from '@/lib/invite'
import { getAllUpcoming } from '@/lib/upcoming'

// bczyapz.com/<episode number>/invite.ics: the live show as a calendar file, for viewers.
export const dynamic = 'force-static'
export const dynamicParams = false

export function generateStaticParams() {
  return getAllUpcoming().map((u) => ({ num: String(u.episode) }))
}

export async function GET(_req: Request, { params }: { params: Promise<{ num: string }> }) {
  const num = Number((await params).num)
  const u = getAllUpcoming().find((x) => x.episode === num)
  if (!u) return new Response('Not found', { status: 404 })
  return new Response(calendarFile(u), {
    headers: {
      'content-type': 'text/calendar; charset=utf-8',
      'content-disposition': `attachment; filename="bcz-yapz-${u.episode}.ics"`,
    },
  })
}
