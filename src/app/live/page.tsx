import type { Metadata } from 'next'
import { SITE_SHARE_IMAGE } from '@/lib/config'
import Link from 'next/link'
import { getLiveSchedule } from '@/lib/upcoming'
import { LiveGuest } from './LiveGuest'
import { LiveStage } from './LiveStage'
import { Replays } from './Replays'
import { getAllEpisodes } from '@/lib/episodes'

const SITE_URL = 'https://bczyapz.com'

export const metadata: Metadata = {
  title: 'Live - BCZ YapZ',
  description:
    'Watch BetterCallZaal live on Twitch. Long-form conversations, music-first founders, web3 builders.',
  alternates: { canonical: `${SITE_URL}/live` },
  openGraph: {
    images: [SITE_SHARE_IMAGE],
    title: 'BCZ YapZ - Live',
    description: 'Watch BetterCallZaal live on Twitch.',
    type: 'website',
    url: `${SITE_URL}/live`,
  },
  twitter: {
    images: [SITE_SHARE_IMAGE.url],
    card: 'summary_large_image',
    title: 'BCZ YapZ - Live',
    description: 'Watch BetterCallZaal live on Twitch.',
    creator: '@bettercallzaal',
  },
}

export default async function LivePage() {
  const { upcoming, initial } = getLiveSchedule()
  const episodes = await getAllEpisodes()

  return (
    <main className="min-h-screen bg-[#0a1628] text-white">
      <header className="border-b border-white/10 bg-[#0a1628] px-4 py-6 sm:px-6 lg:px-8">
        <div className="mx-auto flex max-w-5xl items-center justify-between">
          <Link
            href="/"
            className="text-xs text-white/60 hover:text-[#f5a623]"
          >
            &larr; All episodes
          </Link>
        </div>
      </header>

      <section className="px-4 py-8 sm:px-6 sm:py-10 lg:px-8">
        <div className="mx-auto max-w-6xl">
          <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
            <div>
              <h1 className="text-3xl font-bold tracking-tight text-white sm:text-4xl">
                BCZ YapZ Live
              </h1>
              <p className="mt-2 text-sm text-white/65 sm:text-base">
                Streaming on twitch.tv/bettercallzaal.
              </p>
            </div>
            <div className="flex flex-wrap gap-3 text-xs">
              <a
                href="https://twitch.tv/bettercallzaal"
                target="_blank"
                rel="noopener noreferrer"
                className="rounded-md border border-white/10 bg-white/5 px-3 py-1.5 text-white/85 transition hover:border-[#f5a623]/60 hover:text-[#f5a623]"
              >
                Open on Twitch
              </a>
              <a
                href="https://twitch.tv/bettercallzaal/chat"
                target="_blank"
                rel="noopener noreferrer"
                className="rounded-md border border-white/10 bg-white/5 px-3 py-1.5 text-white/85 transition hover:border-[#f5a623]/60 hover:text-[#f5a623]"
              >
                Pop-out chat
              </a>
            </div>
          </div>

          <LiveGuest upcoming={upcoming} initial={initial} />
        </div>

        <LiveStage />

        <Replays episodes={episodes} />
      </section>
    </main>
  )
}
