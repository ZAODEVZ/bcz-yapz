import type { Metadata } from 'next'
import Image from 'next/image'
import Link from 'next/link'
import { SITE_SHARE_IMAGE } from '@/lib/config'
import { episodeCanonicalPath } from '@/lib/episode-path'
import { getAllEpisodes } from '@/lib/episodes'
import { CREATORZ, creatorzEpisodes } from '@/lib/series'

const SITE_URL = 'https://bczyapz.com'

export const metadata: Metadata = {
  title: `${CREATORZ.title} - BCZ YapZ`,
  description: CREATORZ.lede,
  alternates: { canonical: `${SITE_URL}/creatorz` },
  openGraph: {
    images: [SITE_SHARE_IMAGE],
    title: `BCZ YapZ - ${CREATORZ.title}`,
    description: CREATORZ.lede,
    type: 'website',
    url: `${SITE_URL}/creatorz`,
  },
}

export const revalidate = 3600

export default async function CreatorzPage() {
  const all = await getAllEpisodes()
  const episodes = creatorzEpisodes(all)

  return (
    <main className="min-h-screen bg-[#0a1628] text-white">
      <header className="border-b border-white/10 px-4 py-6 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-5xl">
          <Link href="/" className="text-xs text-white/60 hover:text-[#f5a623]">
            &larr; All episodes
          </Link>
        </div>
      </header>

      <section className="px-4 py-12 sm:px-6 sm:py-16 lg:px-8">
        <div className="mx-auto max-w-5xl">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#f5a623]">
            A BCZ YapZ series
          </p>
          <h1 className="mt-3 text-4xl font-bold tracking-tight sm:text-5xl">{CREATORZ.name}</h1>
          <p className="mt-3 max-w-2xl text-sm text-white/65 sm:text-base">{CREATORZ.lede}</p>

          {episodes.length === 0 ? (
            <p className="mt-10 rounded-xl border border-white/10 bg-white/[0.04] p-6 text-sm text-white/70">
              The first interview is on the way. Until then, the{' '}
              <Link href="/" className="text-[#f5a623] underline hover:no-underline">
                full archive
              </Link>{' '}
              has every BCZ YapZ episode.
            </p>
          ) : (
            <ul className="mt-10 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
              {episodes.map((ep) => {
                const fm = ep.frontmatter
                return (
                  <li key={ep.slug}>
                    <Link
                      href={episodeCanonicalPath(ep, all)}
                      className="group block overflow-hidden rounded-xl border border-white/10 bg-white/[0.04] transition hover:border-[#f5a623]/40 hover:bg-white/[0.07]"
                    >
                      <div className="relative aspect-video w-full bg-black">
                        <Image
                          src={ep.thumbnailUrl}
                          alt={`${fm.guest} on ${CREATORZ.name}`}
                          fill
                          sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw"
                          className="object-cover transition group-hover:scale-[1.03]"
                        />
                      </div>
                      <div className="p-3">
                        <div className="line-clamp-2 text-sm font-semibold leading-tight text-white">{fm.guest}</div>
                        {fm.guest_org ? (
                          <div className="mt-1 line-clamp-1 text-xs text-white/55">{fm.guest_org}</div>
                        ) : null}
                        {ep.displayDate ? (
                          <div className="mt-2 text-[11px] text-white/40">{ep.displayDate}</div>
                        ) : null}
                      </div>
                    </Link>
                  </li>
                )
              })}
            </ul>
          )}
        </div>
      </section>
    </main>
  )
}
