import { afterEach, describe, expect, it, vi } from 'vitest'
import { config } from '../../netlify/edge-functions/neon-auth'
import { AUTH_PROXY_PATH, proxyAuth } from './authProxy'

const AUTH_URL = 'https://auth.example.com/db/auth'

function stubFetch(response: Response) {
  const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(response)
  vi.stubGlobal('fetch', fetchMock)
  return () => {
    const [url, init] = fetchMock.mock.calls[0]
    return { url, init, headers: new Headers(init?.headers) }
  }
}

afterEach(() => vi.unstubAllGlobals())

describe('proxyAuth', () => {
  it('answers on the path the app calls', () => {
    expect(config.path).toBe(`${AUTH_PROXY_PATH}/*`)
  })

  it('passes on only the headers Neon Auth accepts, and its own cookies', async () => {
    const sent = stubFetch(new Response('null'))
    await proxyAuth(
      new Request('https://app.example.com/neon-auth/get-session?a=1', {
        headers: {
          cookie: 'theme=dark; __Secure-neon-auth.session_token=abc',
          'x-forwarded-host': 'app.example.com',
        },
      }),
      AUTH_URL,
    )
    const { url, headers } = sent()
    expect(url).toBe(`${AUTH_URL}/get-session?a=1`)
    expect(headers.get('x-forwarded-host')).toBeNull()
    expect(headers.get('origin')).toBe('https://app.example.com')
    expect(headers.get('cookie')).toBe('__Secure-neon-auth.session_token=abc')
  })

  it('sends the body and turns the cookies into first-party ones', async () => {
    const upstream = new Response('{"ok":true}', {
      status: 200,
      headers: { 'set-auth-jwt': 'a.b.c' },
    })
    const attributes = 'Path=/; HttpOnly; Secure; SameSite=None; Partitioned'
    upstream.headers.append('set-cookie', `one=1; ${attributes}`)
    upstream.headers.append('set-cookie', `two=2; ${attributes}`)
    const sent = stubFetch(upstream)

    const response = await proxyAuth(
      new Request('https://app.example.com/neon-auth/sign-in/email', {
        method: 'POST',
        body: '{"email":"a@b.co"}',
      }),
      AUTH_URL,
    )
    expect(sent().init?.body).toBe('{"email":"a@b.co"}')
    expect(response.headers.get('set-auth-jwt')).toBe('a.b.c')
    expect(response.headers.getSetCookie()).toEqual([
      'one=1; Path=/; HttpOnly; Secure; SameSite=Lax',
      'two=2; Path=/; HttpOnly; Secure; SameSite=Lax',
    ])
  })

  it('keeps an error an error', async () => {
    stubFetch(Response.json({ code: 'INVALID' }, { status: 401 }))
    const request = new Request('https://app.example.com/neon-auth/x')
    expect((await proxyAuth(request, AUTH_URL)).status).toBe(401)
    expect((await proxyAuth(request, undefined)).status).toBe(503)
  })
})
