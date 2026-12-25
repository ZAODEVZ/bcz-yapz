import { notFound, permanentRedirect } from 'next/navigation'
import Link from 'next/link'
import Image from 'next/image'
import type { Metadata } from 'next'
import { getAllEpisodes } from '@/lib/episodes'
import { episodeCommentSlug } from '@/lib/invite'
import { adjacentEpisodes, episodeCanonicalPath, episodeStaticParams, resolveEpisodeParam } from '@/lib/episode-path'
import { parseChapters } from '@/lib/chapters'
import { parseTranscript, formatTimestamp } from '@/lib/transcript'
import { relatedEpisodes } from '@/lib/related'
import { BCZ_YAPZ_PAGE } from '@/lib/config'
import { ShareButtons } from '@/app/_components/ShareButtons'
import { SeekButton } from '@/app/_components/SeekButton'
import { Comments } from '@/app/_components/Comments'

const SITE_URL = 'https://bczyapz.com'

function isoDuration(min: number | undefined): string | undefined {
  if (!min) return undefined
  return `PT${min}M`
}

export const revalidate = 3600

export async function generateStaticParams() {
  return episodeStaticParams(await getAllEpisodes())
}

function absoluteImageUrl(url: string): string {
  return url.startsWith('/') ? `${SITE_URL}${url}` : url
}

interface PageProps {
  params: Promise<{ slug: string }>
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params
  const episodes = await getAllEpisodes()
  const resolved = resolveEpisodeParam(episodes, slug)
  if (resolved.type === 'missing') return { title: 'Episode not found - BCZ YapZ' }
  const ep = resolved.episode
  const canonicalUrl = `${SITE_URL}${resolved.type === 'redirect' ? resolved.to : resolved.canonicalPath}`

  const fm = ep.frontmatter
  const epNum = fm.episode ?? ''
  const title = `${epNum ? `Ep ${epNum} - ` : ''}${fm.guest}${fm.guest_org ? ` (${fm.guest_org})` : ''} - BCZ YapZ`
  const description = fm.summary || `${fm.guest} on BCZ YapZ`
  // One image for every platform: the episode's own thumbnail, else the shared
  // default. Same URL in og:image and twitter:image. Site thumbnails live in
  // public/thumbnails (1600x900); any absolute override is assumed 1280x720.
  const image = {
    url: absoluteImageUrl(ep.thumbnailUrl),
    ...(ep.thumbnailUrl.startsWith('/')
      ? { width: 1600, height: 900 }
      : { width: 1280, height: 720 }),
    alt: title,
  }

  return {
    title,
    description,
    alternates: { canonical: canonicalUrl },
    openGraph: {
      title,
      description,
      type: 'article',
      url: canonicalUrl,
      images: [image],
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
      images: [image.url],
    },
  }
}

export default async function EpisodePage({ params }: PageProps) {
  const { slug } = await params
  const episodes = await getAllEpisodes()
  const resolved = resolveEpisodeParam(episodes, slug)
  if (resolved.type === 'missing') notFound()
  if (resolved.type === 'redirect') permanentRedirect(resolved.to)
  const ep = resolved.episode

  const fm = ep.frontmatter
  const epNum = fm.episode
  const chapters = await parseChapters(ep.slug)
  const transcript = parseTranscript(ep.slug)
  const related = relatedEpisodes(ep, episodes, 3)
  const { previous, next } = adjacentEpisodes(ep, episodes)

  const youtubeId = fm.youtube_video_id
  const youtubeUrl = fm.youtube_url
  const videoEnd = fm.youtube_duration_sec ?? Infinity
  const episodeUrl = `${SITE_URL}${resolved.canonicalPath}`

  const shareTitle = `${fm.guest}${fm.guest_org ? ` (${fm.guest_org})` : ''} on BCZ YapZ`

  const episodeLd: Record<string, unknown> = {
    '@context': 'https://schema.org',
    '@type': 'PodcastEpisode',
    name: shareTitle,
    url: episodeUrl,
    description: fm.summary || `${fm.guest} on BCZ YapZ`,
    datePublished: ep.displayDate ?? undefined,
    timeRequired: isoDuration(fm.duration_min),
    image: ep.thumbnailUrl ? absoluteImageUrl(ep.thumbnailUrl) : undefined,
    inLanguage: fm.language ?? 'en',
    partOfSeries: {
      '@type': 'PodcastSeries',
      name: 'BCZ YapZ',
      url: SITE_URL,
    },
    author: {
      '@type': 'Person',
      name: fm.host,
      url: BCZ_YAPZ_PAGE.hostFarcaster,
    },
  }

  if (youtubeUrl) {
    episodeLd.associatedMedia = {
      '@type': 'MediaObject',
      contentUrl: youtubeUrl,
      embedUrl: youtubeId ? `https://www.youtube.com/embed/${youtubeId}` : undefined,
    }
  }

  return (
    <main className="min-h-screen bg-[#0a1628] text-white">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(episodeLd) }}
      />
      <header className="border-b border-white/10 bg-[#0a1628] px-4 py-6 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-3xl">
          <Link href="/" className="text-xs text-white/60 hover:text-[#f5a623]">
            &larr; All episodes
          </Link>
          <p className="mt-3 text-xs text-white/60">
            {epNum ? <span className="font-semibold text-[#f5a623]">Ep {epNum}</span> : null}
            {ep.displayDate ? <>{epNum ? ' · ' : ''}{ep.displayDate}</> : null}
            {fm.duration_min ? <> · {fm.duration_min} min</> : null}
          </p>
          <h1 className="mt-2 text-2xl font-bold sm:text-3xl">
            {fm.guest}
            {fm.guest_org ? (
              <span className="text-white/60"> · {fm.guest_org}</span>
            ) : null}
          </h1>
          {fm.summary ? (
            <p className="mt-3 text-sm text-white/80 sm:text-base">{fm.summary}</p>
          ) : null}
          {previous || next ? (
            <nav
              aria-label="Previous and next episode"
              className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-sm text-[#f5a623]"
            >
              {previous ? (
                <Link href={episodeCanonicalPath(previous, episodes)} className="hover:underline">
                  &larr; Ep {previous.frontmatter.episode} - {previous.frontmatter.guest}
                </Link>
              ) : null}
              {next ? (
                <Link href={episodeCanonicalPath(next, episodes)} className="hover:underline">
                  Ep {next.frontmatter.episode} - {next.frontmatter.guest} &rarr;
                </Link>
              ) : null}
            </nav>
          ) : null}
          <div className="mt-5">
            <ShareButtons
              url={episodeUrl}
              guestName={fm.guest}
              guestOrg={fm.guest_org}
              guestLinks={fm.guest_links}
            />
          </div>
        </div>
      </header>

      {youtubeId ? (
        <section className="bg-[#0a1628] px-4 py-6 sm:px-6 lg:px-8">
          <div className="mx-auto aspect-video max-w-3xl overflow-hidden rounded-lg border border-white/10 bg-black">
            <iframe
              id="bcz-yt-player"
              src={`https://www.youtube-nocookie.com/embed/${youtubeId}?enablejsapi=1`}
              title={`BCZ YapZ${epNum ? ` ep ${epNum}` : ''} with ${fm.guest}`}
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
              allowFullScreen
              loading="lazy"
              className="h-full w-full"
            />
          </div>
        </section>
      ) : youtubeUrl ? (
        <section className="bg-[#0a1628] px-4 py-6 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-3xl">
            <Link
              href={youtubeUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center rounded-md bg-[#f5a623] px-5 py-2.5 text-sm font-semibold text-[#0a1628] transition hover:brightness-110"
            >
              Watch on YouTube
            </Link>
          </div>
        </section>
      ) : null}

      {chapters && chapters.length > 0 ? (
        <section className="bg-[#0a1628] px-4 py-6 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-3xl">
            <h2 className="text-lg font-semibold">Chapters</h2>
            <p className="mt-1 text-xs text-white/50">
              Click any chapter to jump to that point in the player.
            </p>
            <ol className="mt-3 space-y-1 font-mono text-sm">
              {chapters.map((ch) => {
                const sec = chapterToSec(ch.timestamp)
                const label = `${ch.timestamp}  -  ${ch.title}`
                return (
                  <li key={`${ch.timestamp}-${ch.title}`}>
                    {youtubeId && sec < videoEnd ? (
                      <SeekButton
                        sec={sec}
                        label={label}
                        className="text-left text-white/80 transition hover:text-[#f5a623]"
                      />
                    ) : (
                      <>
                        <span className="text-[#f5a623]">{ch.timestamp}</span>
                        <span className="mx-2">-</span>
                        <span className="text-white/80">{ch.title}</span>
                      </>
                    )}
                  </li>
                )
              })}
            </ol>
          </div>
        </section>
      ) : null}

      {fm.topics.length > 0 ? (
        <section className="bg-[#0a1628] px-4 py-2 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-3xl">
            <ul className="flex flex-wrap gap-2 text-xs">
              {fm.topics.map((topic) => (
                <li key={topic}>
                  <Link
                    href={`/topic/${topic}`}
                    className="inline-block rounded-full border border-white/10 px-2 py-0.5 text-white/60 transition hover:border-[#f5a623]/60 hover:text-[#f5a623]"
                  >
                    {topic.replace(/-/g, ' ')}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </section>
      ) : null}

      {transcript && transcript.paragraphs.length > 0 ? (
        <section className="bg-[#0a1628] px-4 py-8 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-3xl">
            <h2 className="text-lg font-semibold">Transcript</h2>
            <p className="mt-1 text-xs text-white/50">
              Click any timestamp to jump to that point in the YouTube video.
            </p>
            <div className="mt-4 space-y-3 text-[15px] leading-relaxed text-white/85">
              {transcript.paragraphs.map((para) => (
                <p key={para.anchor} id={para.anchor}>
                  {youtubeId && para.startSec < videoEnd ? (
                    <SeekButton
                      sec={para.startSec}
                      label={`[${formatTimestamp(para.startSec)}]`}
                      className="mr-2 inline-block font-mono text-xs text-[#f5a623] hover:underline"
                    />
                  ) : (
                    <span className="mr-2 inline-block font-mono text-xs text-white/50">
                      [{formatTimestamp(para.startSec)}]
                    </span>
                  )}
                  {para.text}
                </p>
              ))}
            </div>
          </div>
        </section>
      ) : (
        <section className="bg-[#0a1628] px-4 py-8 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-3xl">
            <h2 className="text-lg font-semibold">Transcript</h2>
            <p className="mt-1 text-sm text-white/65">
              Transcript pending.{youtubeUrl ? ' Watch the replay above.' : ''}
            </p>
          </div>
        </section>
      )}

      <Comments slug={episodeCommentSlug(ep)} />

      {related.length > 0 ? (
        <section className="border-t border-white/10 bg-[#0a1628] px-4 py-8 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-3xl">
            <h2 className="text-lg font-semibold">Related episodes</h2>
            <ul className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-3">
              {related.map((relEp) => {
                const relNum = relEp.frontmatter.episode ?? ''
                return (
                  <li key={relEp.slug}>
                    <Link
                      href={episodeCanonicalPath(relEp, episodes)}
                      className="block overflow-hidden rounded-lg border border-white/10 bg-white/5 transition hover:border-white/30"
                    >
                      <div className="relative aspect-video w-full bg-[#0a1628]">
                        {relEp.thumbnailUrl ? (
                          <Image
                            src={relEp.thumbnailUrl}
                            alt={`${relEp.frontmatter.guest} - BCZ YapZ episode ${relNum}`}
                            fill
                            sizes="(max-width: 640px) 100vw, 33vw"
                            className="object-cover"
                          />
                        ) : null}
                      </div>
                      <div className="p-3">
                        <p className="text-sm font-semibold">
                          {relEp.frontmatter.guest}
                        </p>
                        <p className="mt-0.5 text-xs text-white/60">
                          {relNum ? `Ep ${relNum}` : ''}
                          {relEp.displayDate ? ` · ${relEp.displayDate}` : ''}
                        </p>
                      </div>
                    </Link>
                  </li>
                )
              })}
            </ul>
          </div>
        </section>
      ) : null}

      <footer className="border-t border-white/10 bg-[#0a1628] px-4 py-8 text-sm sm:px-6 lg:px-8">
        <div className="mx-auto max-w-3xl space-y-2 text-white/70">
          <p>
            <Link
              href={BCZ_YAPZ_PAGE.youtubeChannel}
              target="_blank"
              rel="noopener noreferrer"
              className="text-[#f5a623] hover:underline"
            >
              Subscribe on YouTube
            </Link>
            {' · '}
            <Link href="/feed.xml" className="text-[#f5a623] hover:underline">
              RSS
            </Link>
            {' · '}
            <Link
              href={BCZ_YAPZ_PAGE.follow.farcaster.url}
              target="_blank"
              rel="noopener noreferrer"
              className="text-[#f5a623] hover:underline"
            >
              Farcaster {BCZ_YAPZ_PAGE.follow.farcaster.handle}
            </Link>
          </p>
        </div>
      </footer>
    </main>
  )
}

function chapterToSec(ts: string): number {
  const parts = ts.split(':').map((p) => Number(p))
  if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2]
  if (parts.length === 2) return parts[0] * 60 + parts[1]
  return 0
}
