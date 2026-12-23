import { describe, it, expect } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import type { ReactElement } from 'react'
import JubjubPage, { metadata } from '../jubjub/page'

function visibleText(html: string): string {
  return html
    .replace(/<[^>]+>/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&#x27;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/\s+/g, ' ')
    .trim()
}

function collectHrefs(node: unknown, out: string[] = []): string[] {
  if (!node || typeof node !== 'object') return out
  if (Array.isArray(node)) {
    for (const child of node) collectHrefs(child, out)
    return out
  }
  const el = node as ReactElement<{ href?: string; children?: unknown }>
  if (typeof el.props?.href === 'string') out.push(el.props.href)
  collectHrefs(el.props?.children, out)
  return out
}

describe('jubjub page', () => {
  it('stays a development collaboration page with the episode and public sources', async () => {
    expect(metadata.alternates).toMatchObject({ canonical: 'https://bczyapz.com/jubjub' })
    expect(metadata.robots).toMatchObject({ index: false, follow: false })
    const tree = await JubjubPage()
    const html = renderToStaticMarkup(tree as ReactElement)
    const text = visibleText(html)
    const hrefs = collectHrefs(tree)

    expect(text).toContain('In development')
    expect(text).toContain('This collaboration is in development')
    expect(text).toContain('not a signed partnership')
    expect(text).toContain('Tom McCarthy')
    expect(text).toContain('Apache 2.0 license')
    expect(text).not.toContain('MIT license')
    expect(html).toContain('8 December 2026')
    expect(html).toContain('Tom McCarthy')
    expect(html).toContain('In development')
    expect(html).toContain('fI0S1-zAmBw')
    expect(html).toContain('hqdefault.jpg')
    expect(text).toContain('Pending')
    expect(text).toContain('Proposed')
    expect(text).toContain('Completed')
    expect(text).toContain('DJ ZAO')
    expect(text).toContain('Sparkz')
    expect(text).toContain('Questions for Tom')
    expect(text).not.toMatch(/waits for an OK from each artist/i)
    expect(text).not.toMatch(/artists? (have|has) (agreed|approved|cleared)/i)
    expect(text).toContain("written OK before their music is used")
    expect(text).toContain("A Hearth is a project's home on Sparkz")
    expect(text).toContain('Spark is anything that grows a Hearth')
    expect(text).not.toContain('home for projects')
    expect(text).toContain('Guest consent first')
    expect(text).toContain('Base Sepolia')
    expect(text).toContain('moves real USDC')
    expect(text).toContain('written yes from both Tom and Zaal')
    expect(text).not.toContain('\u00d7')
    expect(text).not.toContain('started the idea')
    expect(text).not.toContain('idea from the episode 33 conversation')
    expect(text).toContain('Tell us and we will correct it')
    expect(text).not.toContain('before it is public')
    expect(text).not.toContain('written on Base')
    expect(text).not.toMatch(/\bpartner(ed|s)?\b/i)
    expect(text).not.toMatch(/\d+\s*USDC/i)
    expect(text).not.toMatch(/\$\s*\.?\d/)
    expect(String(metadata.description).toLowerCase()).not.toContain('partnership')
    expect(text.toLowerCase()).not.toContain('guaranteed')
    expect(text).not.toContain('97/3')
    expect(text).not.toContain('Anthropic')
    expect(text).not.toMatch(/\$\s*\d/)
    expect(text).not.toMatch(/\d+\s*%/)
    expect(text).not.toMatch(/\d+\s*\/\s*\d+/)
    expect(text.replace(/not a signed partnership/gi, '').toLowerCase()).not.toContain('partnership')

    expect(hrefs).toContain('/')
    expect(hrefs).toContain('/ep/2026-12-08-tom-jubjub')
    expect(hrefs).toContain('https://jubjubapp.com')
    expect(hrefs).toContain('https://jubjubapp.com/developers')
    expect(hrefs).toContain('https://github.com/JubJub-app/jubjub-sdk')
    expect(hrefs).toContain('https://x.com/jubjubapp')
    expect(hrefs).toContain('https://www.youtube.com/watch?v=fI0S1-zAmBw')
    expect(hrefs).toContain('https://dj.thezao.com')
    expect(hrefs).toContain('https://trysparkz.com')
  })
})
