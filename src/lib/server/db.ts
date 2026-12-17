// Tiny Supabase (PostgREST) client over fetch. Server-only: it uses the
// service role key, so it must never be imported by a client component.
// No supabase-js dependency, keeping the site's dependency list short.

function config() {
  const url = process.env.SUPABASE_URL
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!url || !key) return null
  return { url: url.replace(/\/$/, ''), key }
}

export function dbConfigured(): boolean {
  return config() !== null
}

export class DbError extends Error {}

export async function db<T>(
  path: string,
  init: { method?: string; body?: unknown; prefer?: string } = {},
): Promise<T> {
  const c = config()
  if (!c) throw new DbError('database not configured')
  const res = await fetch(`${c.url}/rest/v1/${path}`, {
    method: init.method ?? 'GET',
    headers: {
      apikey: c.key,
      authorization: `Bearer ${c.key}`,
      'content-type': 'application/json',
      ...(init.prefer ? { prefer: init.prefer } : {}),
    },
    body: init.body === undefined ? undefined : JSON.stringify(init.body),
    cache: 'no-store',
    signal: AbortSignal.timeout(10_000),
  })
  if (!res.ok) throw new DbError(`database ${res.status}: ${(await res.text()).slice(0, 200)}`)
  if (res.status === 204) return undefined as T
  const text = await res.text()
  return (text ? JSON.parse(text) : undefined) as T
}

// PostgREST filter values must be URL-encoded.
export const eq = (v: string | number) => `eq.${encodeURIComponent(String(v))}`
