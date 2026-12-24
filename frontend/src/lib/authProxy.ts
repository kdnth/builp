/** Neon Auth lives on neon.tech, so its session cookie is a third-party one,
 * and Safari drops those: people signed in and were still signed out. This
 * serves it from the app's own address instead. It runs in a Netlify edge
 * function (netlify/edge-functions/neon-auth.ts).
 *
 * Not a plain Netlify redirect, because Neon Auth refuses requests that carry
 * an X-Forwarded-Host header. Only the headers below are passed on. */
export const AUTH_PROXY_PATH = '/neon-auth'

const REQUEST_HEADERS = [
  'accept',
  'authorization',
  'content-type',
  'referer',
  'user-agent',
  'x-neon-client-info',
]
const RESPONSE_HEADERS = [
  'content-type',
  'location',
  'retry-after',
  'set-auth-jwt',
  'set-auth-token',
  'x-neon-ret-request-id',
]
const COOKIE_PREFIX = '__Secure-neon-auth.'

/** Only Neon Auth's own cookies are its business. */
function authCookies(header: string | null): string {
  return (header ?? '')
    .split(/;\s*/)
    .filter((cookie) => cookie.startsWith(COOKIE_PREFIX))
    .join('; ')
}

/** The cookie now belongs to the site the reader is on. */
export function asFirstPartyCookie(cookie: string): string {
  return cookie
    .replace(/;\s*Partitioned/i, '')
    .replace(/;\s*SameSite=None/i, '; SameSite=Lax')
}

export async function proxyAuth(
  request: Request,
  authUrl: string | undefined,
): Promise<Response> {
  if (!authUrl) {
    return Response.json(
      { message: 'VITE_NEON_AUTH_URL is not set for edge functions.' },
      { status: 503 },
    )
  }

  const url = new URL(request.url)
  const path = url.pathname.slice(AUTH_PROXY_PATH.length)
  const headers = new Headers()
  for (const name of REQUEST_HEADERS) {
    const value = request.headers.get(name)
    if (value) headers.set(name, value)
  }
  // Browsers leave Origin out of a same-origin GET.
  headers.set('origin', request.headers.get('origin') ?? url.origin)
  const cookies = authCookies(request.headers.get('cookie'))
  if (cookies) headers.set('cookie', cookies)

  const hasBody = request.method !== 'GET' && request.method !== 'HEAD'
  const upstream = await fetch(
    `${authUrl.replace(/\/+$/, '')}${path}${url.search}`,
    {
      method: request.method,
      headers,
      body: hasBody ? await request.text() : undefined,
      redirect: 'manual',
    },
  )

  const responseHeaders = new Headers({ 'cache-control': 'no-store' })
  for (const name of RESPONSE_HEADERS) {
    const value = upstream.headers.get(name)
    if (value) responseHeaders.set(name, value)
  }
  for (const cookie of upstream.headers.getSetCookie()) {
    responseHeaders.append('set-cookie', asFirstPartyCookie(cookie))
  }
  return new Response(upstream.body, {
    status: upstream.status,
    headers: responseHeaders,
  })
}
