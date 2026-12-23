import type { Metadata } from 'next'
import Link from 'next/link'
import { getAllEpisodes } from '@/lib/episodes'
import { episodeCommentSlug } from '@/lib/invite'
import { episodeCanonicalPath } from '@/lib/episode-path'
import { AdminPanel } from './AdminPanel'

export const metadata: Metadata = {
  title: 'Admin - BCZ YapZ',
  robots: { index: false, follow: false },
}

export default async function AdminPage() {
  const all = await getAllEpisodes()
  const episodes = all.map((e) => ({
    slug: episodeCommentSlug(e),
    href: episodeCanonicalPath(e, all),
    label: `${e.frontmatter.episode ? `Ep ${e.frontmatter.episode} - ` : ''}${e.frontmatter.guest}`,
  }))
  return (
    <main className="min-h-screen bg-[#0a1628] px-4 py-8 text-white sm:px-6 lg:px-8">
      <div className="mx-auto max-w-3xl">
        <Link href="/" className="text-xs text-white/60 hover:text-[#f5a623]">&larr; All episodes</Link>
        <h1 className="mt-3 text-2xl font-bold">Admin</h1>
        <div className="mt-6">
          <AdminPanel episodes={episodes} />
        </div>
      </div>
    </main>
  )
}
