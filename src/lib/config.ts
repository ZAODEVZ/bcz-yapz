export const SITE_URL = 'https://bczyapz.com'

/**
 * The one share card for every page that has no image of its own. Pages put
 * this same URL in openGraph.images and twitter.images, so X and every other
 * platform show the same picture. Served by src/app/opengraph-image/route.tsx.
 */
export const SITE_SHARE_IMAGE = {
  url: `${SITE_URL}/opengraph-image`,
  width: 1200,
  height: 630,
  alt: 'BCZ YapZ - long-form interviews with web3 builders',
} as const

export const BCZ_YAPZ_PAGE = {
  title: 'BCZ YapZ',
  tagline:
    'Long-form conversations with creators, founders, and the people building what comes next.',
  about:
    "BCZ YapZ is a long-form interview show hosted by BetterCallZaal. Each episode is a conversation with a builder, founder, or organizer working on something worth understanding - web3 music distribution, decentralized governance, AI tooling, on-chain photography, Maine community infrastructure, and more. Episodes run about 20 to 50 minutes, recorded live and posted to YouTube. Transcripts are archived in the open so the full catalog stays searchable.",
  hostName: 'BetterCallZaal',
  hostFarcaster: 'https://farcaster.xyz/zaal',
  youtubeChannel: 'https://youtube.com/@bettercallzaal',
  fallbackPlaylistUrl: 'https://youtube.com/@bettercallzaal',
  follow: {
    farcaster: {
      handle: '@zaal',
      url: 'https://farcaster.xyz/zaal',
    },
    x: {
      handle: '@bettercallzaal',
      url: 'https://x.com/bettercallzaal',
    },
    youtube: {
      handle: '@bettercallzaal',
      url: 'https://youtube.com/@bettercallzaal',
    },
    zaoChannel: {
      handle: '/zao',
      url: 'https://farcaster.xyz/~/channel/zao',
    },
    zaoSite: {
      label: 'thezao.com',
      url: 'https://thezao.com',
    },
  },
} as const
