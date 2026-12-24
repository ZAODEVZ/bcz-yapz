import type { Metadata, Viewport } from 'next'
import type { ReactNode } from 'react'
import { Analytics } from '@vercel/analytics/next'
import { BCZ_YAPZ_PAGE, SITE_SHARE_IMAGE, SITE_URL } from '@/lib/config'
import { SiteNav } from './_components/SiteNav'
import './globals.css'

export const viewport: Viewport = {
  themeColor: '#0a1628',
}

const podcastSeriesLd = {
  '@context': 'https://schema.org',
  '@type': 'PodcastSeries',
  name: BCZ_YAPZ_PAGE.title,
  description: BCZ_YAPZ_PAGE.tagline,
  url: SITE_URL,
  image: SITE_SHARE_IMAGE.url,
  inLanguage: 'en',
  author: {
    '@type': 'Person',
    name: BCZ_YAPZ_PAGE.hostName,
    url: BCZ_YAPZ_PAGE.hostFarcaster,
  },
  webFeed: `${SITE_URL}/feed.xml`,
  sameAs: [
    BCZ_YAPZ_PAGE.follow.youtube.url,
    BCZ_YAPZ_PAGE.follow.x.url,
    BCZ_YAPZ_PAGE.follow.farcaster.url,
  ],
}

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: BCZ_YAPZ_PAGE.title,
  description: BCZ_YAPZ_PAGE.tagline,
  manifest: '/manifest.webmanifest',
  openGraph: {
    title: BCZ_YAPZ_PAGE.title,
    description: BCZ_YAPZ_PAGE.tagline,
    type: 'website',
    url: SITE_URL,
    siteName: BCZ_YAPZ_PAGE.title,
    images: [SITE_SHARE_IMAGE],
  },
  twitter: {
    card: 'summary_large_image',
    title: BCZ_YAPZ_PAGE.title,
    description: BCZ_YAPZ_PAGE.tagline,
    images: [SITE_SHARE_IMAGE.url],
    creator: '@bettercallzaal',
  },
}

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>
        <SiteNav />
        <div id="main-content" tabIndex={-1} className="focus:outline-none">
          {children}
        </div>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(podcastSeriesLd) }}
        />
        <Analytics />
      </body>
    </html>
  )
}
