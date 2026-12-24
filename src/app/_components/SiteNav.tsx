import Link from 'next/link'

// Home links are plain links, not router links. They open the first archive tab,
// so #search is never hidden, and they drop filters: after landing on /?topic=x
// the router treats a link to / as that same filtered address.
const HOME = '/'

const LINKS = [
  ['Live', '/live'],
  ['Search', '/#search'],
  ['Episodes', '/#archive'],
  ['Guests', '/guests'],
  ['Topics', '/topics'],
  ['Subscribe', '/subscribe'],
] as const

const LINK_CLASS = 'py-2 text-white/80 hover:text-[#f5a623] hover:underline'

export function SiteNav() {
  return (
    <>
      <a
        href="#main-content"
        className="sr-only text-[#f5a623] focus:not-sr-only focus:block focus:p-3"
      >
        Skip to content
      </a>
      <nav aria-label="Primary" className="border-b border-white/10 px-4 text-sm sm:px-6 lg:px-8">
        <div className="mx-auto grid max-w-5xl grid-cols-4 items-center gap-x-2 py-2 sm:flex sm:gap-x-5">
          <a href={HOME} className="col-span-2 mr-auto py-2 font-bold text-[#f5a623]">
            BCZ YapZ
          </a>
          {LINKS.map(([label, href]) =>
            href.startsWith('/#') ? (
              <a key={href} href={href} className={LINK_CLASS}>
                {label}
              </a>
            ) : (
              <Link key={href} href={href} className={LINK_CLASS}>
                {label}
              </Link>
            )
          )}
        </div>
      </nav>
    </>
  )
}
