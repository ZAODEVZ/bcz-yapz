import { describe, it, expect } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { HeroSection } from '../_components/HeroSection'

// Paragraph's form starts about 12px down its frame and is 44px tall, and the
// frame does not scroll, so anything under 57px cuts the controls off.
const MIN_HEIGHT_PX = 57

describe('hero email sign-up', () => {
  it('gives the sign-up frame room for the whole form', () => {
    const html = renderToStaticMarkup(<HeroSection />)
    const frame = html.match(/<iframe[^>]*>/)?.[0] ?? ''
    const height = Number(frame.match(/\bh-\[(\d+)px\]/)?.[1])
    expect(height).toBeGreaterThanOrEqual(MIN_HEIGHT_PX)
  })
})
