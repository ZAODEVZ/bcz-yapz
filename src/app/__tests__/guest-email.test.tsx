import { describe, it, expect } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import SubscribePage from '../subscribe/page'

describe('guest box on /subscribe', () => {
  it('offers an email to guests without Farcaster or X', () => {
    const html = renderToStaticMarkup(<SubscribePage />)
    const box = html.slice(html.indexOf('id="guest"'))
    expect(box).toMatch(/<a href="mailto:[^"?]+@[^"?]+\?subject=/)
  })
})
