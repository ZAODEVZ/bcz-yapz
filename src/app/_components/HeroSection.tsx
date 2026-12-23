import Image from 'next/image'
import Link from 'next/link'
import { BCZ_YAPZ_PAGE } from '@/lib/config'

const NEWSLETTER_URL = 'https://paragraph.com/@thezao'
const NEWSLETTER_EMBED = 'https://paragraph.com/@thezao/embed?minimal=true'

export function HeroSection() {
  const { tagline, hostName, hostFarcaster, youtubeChannel, follow } =
    BCZ_YAPZ_PAGE

  return (
    <section className="relative isolate overflow-hidden border-b border-white/10 bg-[#0a1628]">
      <div className="absolute inset-0 -z-10">
        <Image
          src="/og-image.jpg"
          alt=""
          fill
          priority
          sizes="100vw"
          className="object-cover opacity-25"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-[#0a1628]/40 via-[#0a1628]/70 to-[#0a1628]" />
      </div>

      <div className="mx-auto max-w-3xl px-4 py-20 text-white sm:px-6 sm:py-24 lg:px-8">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#f5a623]">
          The ZAO presents
        </p>
        <h1 className="mt-3 text-5xl font-bold tracking-tight text-white sm:text-6xl">
          BCZ YapZ
        </h1>
        <p className="mt-4 max-w-2xl text-base text-white/80 sm:text-lg">
          {tagline}
        </p>
        <p className="mt-3 text-sm text-white/55">
          Hosted by{' '}
          <Link
            href={hostFarcaster}
            target="_blank"
            rel="noopener noreferrer"
            className="text-[#f5a623] hover:underline"
          >
            {hostName}
          </Link>
          <span className="mx-2 text-white/30">·</span>
          New episodes as they are recorded
        </p>
        <div className="mt-7 max-w-xl rounded-xl border border-white/10 bg-white/[0.06] p-4">
          <p className="text-sm font-semibold text-white">
            Get new episodes by email
          </p>
          <p className="mt-1 text-xs text-white/60">
            Sign up for The ZAO newsletter on Paragraph. Your email goes to
            Paragraph, not this site.
          </p>
          <iframe
            src={NEWSLETTER_EMBED}
            title="Subscribe to The ZAO newsletter"
            className="mt-3 h-[70px] w-full rounded-md bg-white"
            loading="lazy"
            scrolling="no"
          />
          <a
            href={NEWSLETTER_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-2 inline-block text-xs text-white/50 hover:text-[#f5a623]"
          >
            Form not loading? Subscribe on Paragraph
          </a>
        </div>

        <div className="mt-6 flex flex-wrap items-center gap-3">
          <Link
            href="/live"
            className="inline-flex items-center gap-2 rounded-md bg-[#9146ff] px-5 py-2.5 text-sm font-semibold text-white transition hover:brightness-110"
          >
            <span className="relative inline-flex h-2 w-2">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-red-500 opacity-75" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-red-500" />
            </span>
            Watch Live
          </Link>
          <Link
            href={youtubeChannel}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 rounded-md border border-[#f5a623]/60 px-4 py-2.5 text-sm font-semibold text-[#f5a623] transition hover:bg-[#f5a623]/10"
          >
            <svg
              aria-hidden="true"
              viewBox="0 0 24 24"
              className="h-4 w-4"
              fill="currentColor"
            >
              <path d="M23.5 6.2a3 3 0 0 0-2.1-2.1C19.5 3.5 12 3.5 12 3.5s-7.5 0-9.4.6A3 3 0 0 0 .5 6.2C0 8.1 0 12 0 12s0 3.9.5 5.8a3 3 0 0 0 2.1 2.1c1.9.6 9.4.6 9.4.6s7.5 0 9.4-.6a3 3 0 0 0 2.1-2.1c.5-1.9.5-5.8.5-5.8s0-3.9-.5-5.8zM9.6 15.6V8.4l6.3 3.6-6.3 3.6z" />
            </svg>
            Watch on YouTube
          </Link>
        </div>

        <nav
          aria-label="More ways to follow"
          className="mt-5 flex flex-wrap gap-x-5 gap-y-2 text-sm text-white/60"
        >
          <Link
            href={follow.farcaster.url}
            target="_blank"
            rel="noopener noreferrer"
            className="hover:text-[#f5a623]"
          >
            Farcaster
          </Link>
          <Link
            href={follow.x.url}
            target="_blank"
            rel="noopener noreferrer"
            className="hover:text-[#f5a623]"
          >
            X
          </Link>
          <Link href="/subscribe" className="hover:text-[#f5a623]">
            All ways to subscribe
          </Link>
          <Link href="/subscribe#guest" className="hover:text-[#f5a623]">
            Be a guest
          </Link>
        </nav>
      </div>
    </section>
  )
}
