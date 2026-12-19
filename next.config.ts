import type { NextConfig } from 'next'

const nextConfig: NextConfig = {
  // The comment and admin API routes check slugs against the transcripts, so
  // the markdown has to ship with those functions.
  outputFileTracingIncludes: {
    '/api/**/*': ['./content/transcripts/**/*', './content/upcoming/**/*'],
  },
  images: {
    formats: ['image/avif', 'image/webp'],
    remotePatterns: [
      { protocol: 'https', hostname: 'img.youtube.com' },
      { protocol: 'https', hostname: 'i.ytimg.com' },
    ],
  },
  async redirects() {
    return [
      {
        source: '/ep',
        destination: '/',
        permanent: false,
      },
    ]
  },
}

export default nextConfig
