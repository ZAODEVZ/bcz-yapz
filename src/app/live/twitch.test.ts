import { afterEach, describe, expect, it, vi } from 'vitest'
import { nextScheduled } from '@/lib/upcoming-state'
import { chatUrl, connectPlayer, fitsPlayer, parents } from './twitch'

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

function setup(blocked = false) {
  vi.useFakeTimers()
  const listeners = new Map<string, () => void>()
  const options = vi.fn()
  class Player {
    static READY = 'ready'
    static ONLINE = 'online'
    static OFFLINE = 'offline'
    constructor(id: string, config: object) {
      options(id, config)
    }
    addEventListener(event: string, fn: () => void) {
      listeners.set(event, fn)
    }
    removeEventListener(event: string) {
      listeners.delete(event)
    }
  }
  const script = { remove: vi.fn(), onerror: vi.fn() }
  vi.stubGlobal('window', blocked ? {} : { Twitch: { Player } })
  vi.stubGlobal('document', { createElement: () => script, head: { append: vi.fn() } })
  const node = { id: 'stage', querySelector: () => null, replaceChildren: vi.fn() }
  const update = vi.fn()
  const connect = (host: string) => connectPlayer(node as unknown as HTMLElement, [host], update)
  const stop = connect('localhost')
  return { script, update, stop, connect, listeners, options }
}

describe('Twitch signals', () => {
  it('starts unknown and changes only on explicit channel events', () => {
    const { listeners, update, stop } = setup()
    expect(update).toHaveBeenLastCalledWith('unknown', 'Loading Twitch...')
    listeners.get('ready')!()
    expect(update).toHaveBeenLastCalledWith('unknown', '')
    listeners.get('offline')!()
    expect(update).toHaveBeenLastCalledWith('offline', '')
    listeners.get('online')!()
    expect(update).toHaveBeenLastCalledWith('live', '')
    stop()
    expect(listeners.size).toBe(0)
  })

  it('stays unknown on timeout', () => {
    const { update } = setup()
    vi.advanceTimersByTime(12000)
    expect(update).toHaveBeenLastCalledWith('unknown', 'Twitch status unavailable')
  })

  it('keeps a blocked script unknown', () => {
    const { script, update } = setup(true)
    script.onerror()
    vi.advanceTimersByTime(12000)
    expect(update).toHaveBeenLastCalledWith('unknown', 'Twitch unavailable')
  })

  it('drops stale events on a host change and passes each parent to chat', () => {
    const { connect, stop, listeners, options, update } = setup()
    const stale = listeners.get('online')!
    stop()
    connect('bczyapz.com')
    stale()
    expect(update).toHaveBeenLastCalledWith('unknown', 'Loading Twitch...')
    expect(options).toHaveBeenLastCalledWith(
      'stage',
      expect.objectContaining({
        channel: 'bettercallzaal',
        autoplay: false,
        parent: ['bczyapz.com'],
      })
    )
    const hosts = parents('bczyapz.com', [
      'https://bczyapz.com',
      'https://wrapper.example:3000',
      'null',
    ])
    expect(new URL(chatUrl(hosts)).searchParams.getAll('parent')).toEqual([
      'bczyapz.com',
      'wrapper.example',
    ])
  })

  it('requires both minimum dimensions', () => {
    expect(fitsPlayer(390, 310)).toBe(false)
    expect(fitsPlayer(533, 299.8125)).toBe(false)
    expect(fitsPlayer(534, 300)).toBe(true)
  })

  it('drops expired schedule entries even if a static page was built earlier', () => {
    const expired = { starts_at: '2026-01-01T12:00:00Z', duration_min: 30 }
    expect(nextScheduled([expired], Date.parse('2026-01-01T12:30:00Z'))).toBeNull()
    const future = { ...expired, starts_at: '2026-01-01T13:00:00Z' }
    expect(nextScheduled([expired, future], Date.parse('2026-01-01T12:15:00Z'))).toBe(future)
  })
})
