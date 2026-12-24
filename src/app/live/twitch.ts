export const channel = 'bettercallzaal'
export const watch = `https://www.twitch.tv/${channel}`
export type Status = 'unknown' | 'live' | 'offline'

export function fitsPlayer(width: number, height: number) {
  return width >= 400 && height >= 300
}

export function parents(host: string, ancestors: readonly string[]) {
  const hosts = new Set([host])
  for (const origin of ancestors) {
    if (origin.startsWith('https://') || origin.startsWith('http://')) {
      hosts.add(new URL(origin).hostname)
    }
  }
  return [...hosts]
}

export function chatUrl(hosts: string[]) {
  const query = new URLSearchParams()
  for (const host of hosts) query.append('parent', host)
  return `https://www.twitch.tv/embed/${channel}/chat?${query}&darkpopout`
}

export interface PlayerConstructor {
  new (
    id: string,
    options: {
      width: string
      height: string
      channel: string
      parent: string[]
      autoplay: boolean
    }
  ): {
    addEventListener(event: string, fn: () => void): void
    removeEventListener?(event: string, fn: () => void): void
  }
  ONLINE: string
  OFFLINE: string
  READY: string
}

export function connectPlayer(
  mount: HTMLElement,
  hosts: string[],
  update: (status: Status, message: string) => void
) {
  let active = true
  const loading = 'Loading Twitch...'
  update('unknown', loading)
  const timeout = setTimeout(() => {
    if (active) update('unknown', 'Twitch status unavailable')
  }, 12000)
  const script = document.createElement('script')
  const cleanup: (() => void)[] = []
  function blocked() {
    clearTimeout(timeout)
    if (active) update('unknown', 'Twitch unavailable')
  }
  function start() {
    const Player = (window as Window & { Twitch?: { Player: PlayerConstructor } }).Twitch?.Player
    if (!Player) return blocked()
    try {
      const player = new Player(mount.id, {
        width: '100%',
        height: '100%',
        channel,
        parent: hosts,
        autoplay: false,
      })
      const frame = mount.querySelector('iframe')
      if (frame) frame.title = 'BetterCallZaal on Twitch'
      let status: Status = 'unknown'
      function listen(event: string, value?: Status) {
        const handler = () => {
          if (!active) return
          clearTimeout(timeout)
          if (value) status = value
          update(status, '')
        }
        player.addEventListener(event, handler)
        cleanup.push(() => player.removeEventListener?.(event, handler))
      }
      listen(Player.READY)
      listen(Player.ONLINE, 'live')
      listen(Player.OFFLINE, 'offline')
    } catch {
      blocked()
    }
  }
  if ('Twitch' in window) start()
  else {
    script.src = 'https://player.twitch.tv/js/embed/v1.js'
    script.onload = start
    script.onerror = blocked
    document.head.append(script)
  }
  return () => {
    active = false
    clearTimeout(timeout)
    script.onload = script.onerror = null
    script.remove()
    cleanup.forEach((remove) => remove())
    mount.replaceChildren()
  }
}
