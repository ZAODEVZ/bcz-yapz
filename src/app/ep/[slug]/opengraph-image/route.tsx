import { ImageResponse } from 'next/og'
import { getAllEpisodes } from '@/lib/episodes'
import { episodeStaticParams, resolveEpisodeParam } from '@/lib/episode-path'

export const revalidate = 3600
export const size = { width: 1200, height: 630 }
export const contentType = 'image/png'

// Prerender one card per episode at build time, same list as the page's own
// generateStaticParams. Without this the card rendered per request (ƒ in the
// build table), and image rendering is CPU on the Vercel Hobby cap.
export async function generateStaticParams() {
  return episodeStaticParams(await getAllEpisodes())
}

// The episode share card, used by the episode page when it has no YouTube
// thumbnail. A plain route so the page can put this exact URL in both
// og:image and twitter:image.
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ slug: string }> }
) {
  const { slug } = await params
  const episodes = await getAllEpisodes()
  const resolved = resolveEpisodeParam(episodes, slug)
  const ep = resolved.type === 'missing' ? undefined : resolved.episode

  const fm = ep?.frontmatter
  const epNum = fm?.episode ?? ''
  const guest = fm?.guest ?? 'BCZ YapZ'
  const guestOrg = fm?.guest_org
  const duration = fm?.duration_min ? `${fm.duration_min} min` : null
  const date = ep?.displayDate

  return new ImageResponse(
    (
      <div
        style={{
          height: '100%',
          width: '100%',
          display: 'flex',
          flexDirection: 'column',
          background:
            'linear-gradient(135deg, #0a1628 0%, #112138 50%, #0a1628 100%)',
          padding: 64,
          fontFamily: 'system-ui, sans-serif',
          color: '#ffffff',
          position: 'relative',
        }}
      >
        <div
          style={{
            position: 'absolute',
            top: 0,
            left: 0,
            right: 0,
            height: 6,
            background:
              'linear-gradient(90deg, #f5a623 0%, #f5a623 35%, transparent 35%, transparent 65%, #f5a623 65%, #f5a623 100%)',
          }}
        />

        <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
          <div
            style={{
              fontSize: 24,
              fontWeight: 700,
              letterSpacing: 6,
              color: '#f5a623',
              textTransform: 'uppercase',
            }}
          >
            The ZAO presents
          </div>
        </div>

        <div
          style={{
            display: 'flex',
            alignItems: 'baseline',
            gap: 24,
            marginTop: 16,
          }}
        >
          <div style={{ fontSize: 96, fontWeight: 900, color: '#ffffff' }}>
            BCZ YapZ
          </div>
          {epNum ? (
            <div
              style={{
                fontSize: 36,
                fontWeight: 700,
                color: '#f5a623',
                letterSpacing: 2,
              }}
            >
              {/* One text node: `EP {epNum}` is two children, which satori rejects in a non-flex div. */}
              {`EP ${epNum}`}
            </div>
          ) : null}
        </div>

        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            marginTop: 'auto',
          }}
        >
          <div
            style={{
              fontSize: 64,
              fontWeight: 800,
              lineHeight: 1.05,
              color: '#ffffff',
              maxWidth: 1000,
            }}
          >
            {guest}
          </div>
          {guestOrg ? (
            <div
              style={{
                fontSize: 32,
                fontWeight: 500,
                color: 'rgba(255,255,255,0.6)',
                marginTop: 10,
              }}
            >
              {guestOrg}
            </div>
          ) : null}
        </div>

        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 24,
            marginTop: 32,
            fontSize: 22,
            color: 'rgba(255,255,255,0.5)',
          }}
        >
          {date ? <div>{date}</div> : null}
          {date && duration ? <div>·</div> : null}
          {duration ? <div>{duration}</div> : null}
          {(date || duration) && <div>·</div>}
          <div>hosted by BetterCallZaal</div>
          <div style={{ marginLeft: 'auto', color: '#f5a623', fontWeight: 700 }}>
            bczyapz.com
          </div>
        </div>
      </div>
    ),
    { ...size }
  )
}
