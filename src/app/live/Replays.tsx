import Image from 'next/image'
import Link from 'next/link'
import { episodeCanonicalPath } from '@/lib/episode-path'
import type { Episode } from '@/lib/types'
import { SearchBox } from '../_components/SearchBox'

// `episodes` is the whole catalog, which episodeCanonicalPath needs.
export function Replays({ episodes }: { episodes: Episode[] }) {
  const replays = episodes.filter((ep) => ep.hasYoutube).slice(0, 4)

  return (
    <section className="mx-auto mt-10 max-w-6xl">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <h2 className="text-2xl font-bold tracking-tight text-white">Watch a replay</h2>
        <div className="w-full sm:max-w-sm">
          <p className="mb-2 text-xs text-white/65">Search the archive</p>
          <SearchBox />
        </div>
      </div>
      <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
        {replays.map((ep) => (
          <Link key={ep.slug} href={episodeCanonicalPath(ep, episodes)} className="group">
            <div className="relative aspect-video overflow-hidden rounded-xl border border-white/10 bg-black">
              <Image
                src={ep.thumbnailUrl}
                alt=""
                fill
                sizes="(min-width: 1024px) 270px, (min-width: 640px) 50vw, 100vw"
                className="object-cover"
              />
            </div>
            <p className="mt-3 text-xs font-semibold uppercase tracking-widest text-gold">
              Ep. {ep.frontmatter.episode} / {ep.frontmatter.guest}
            </p>
            <h3 className="mt-1 font-semibold text-white group-hover:text-gold">
              {ep.frontmatter.title}
            </h3>
          </Link>
        ))}
      </div>
    </section>
  )
}
