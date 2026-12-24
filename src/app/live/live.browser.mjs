// With a production server running and Playwright on NODE_PATH:
// node --test src/app/live/live.browser.mjs
import { after, before, test } from 'node:test'
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'

const { chromium } = createRequire(import.meta.url)('playwright')
let browser
before(async () => {
  browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH })
})
after(async () => browser?.close())

async function openLive(t, width) {
  const page = await browser.newPage({ viewport: { width, height: 850 } })
  t.after(() => page.close())
  await page.route('https://**.twitch.tv/**', (route) => route.abort('blockedbyclient'))
  await page.goto(process.env.LIVE_URL || 'http://localhost:3000/live')
  if (width >= 1200) await page.getByText('Twitch unavailable', { exact: true }).waitFor()
  return page
}

for (const width of [1200, 1440]) {
  test('cinema widens video and collapses open chat at ' + width, async (t) => {
    const page = await openLive(t, width)
    const video = page.getByRole('link', { name: 'Watch BCZ YapZ on Twitch' })
    const normal = await video.boundingBox()
    const cinema = page.getByRole('button', { name: 'Cinema mode' })
    await cinema.click()
    const wide = await video.boundingBox()
    assert.ok(wide.width > normal.width, JSON.stringify({ normal, wide }))
    assert.ok(wide.x >= 0 && wide.x + wide.width <= width)
    await page.getByRole('button', { name: 'Exit cinema' }).click()
    await page.getByRole('button', { name: 'Show chat' }).click()
    await cinema.click()
    assert.equal(await page.getByTitle('BetterCallZaal Twitch chat').count(), 0)
    assert.equal((await video.boundingBox()).width, wide.width)
    await page.getByRole('button', { name: 'Show chat' }).click()
    assert.ok((await video.boundingBox()).width < wide.width)
  })
}

test('a blocked chat keeps its fallback through a misleading load event', async (t) => {
  const page = await openLive(t, 390)
  await page.getByRole('button', { name: 'Show chat' }).click()
  const chat = page.getByRole('complementary', { name: 'Twitch chat' })
  const frame = chat.locator('iframe')
  await chat.getByText('Chat not loading?').waitFor()
  await frame.dispatchEvent('error')
  await chat.getByText('Chat unavailable').waitFor({ timeout: 2000 })
  await frame.dispatchEvent('load')
  await page.evaluate(
    () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)))
  )
  assert.match(await chat.innerText(), /Chat unavailable/)
  const link = chat.getByRole('link')
  assert.ok(await link.isVisible())
  assert.equal(await link.getAttribute('href'), 'https://www.twitch.tv/bettercallzaal/chat')
})

test('keyboard focus on the watch artwork is painted inside the clipped player', async (t) => {
  const page = await openLive(t, 390)
  const poster = page.getByRole('link', { name: 'Watch BCZ YapZ on Twitch' })
  await poster.locator('img').evaluate((img) => img.decode())
  const beforeFocus = await poster.screenshot()
  for (let i = 0; i < 12 && !(await poster.evaluate((el) => el === document.activeElement)); i++) {
    await page.keyboard.press('Tab')
  }
  // A positioned image can cover an otherwise valid computed outline.
  assert.ok(!beforeFocus.equals(await poster.screenshot()), 'Focus must change the painted poster')
  const ring = await poster.evaluate((el) => {
    const css = getComputedStyle(el)
    return {
      focused: el.matches(':focus-visible'),
      width: parseFloat(css.outlineWidth),
      offset: parseFloat(css.outlineOffset),
      style: css.outlineStyle,
    }
  })
  assert.ok(
    ring.focused && ring.width >= 2 && ring.style !== 'none' && ring.offset <= -ring.width,
    JSON.stringify(ring)
  )
})
