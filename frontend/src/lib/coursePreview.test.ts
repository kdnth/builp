import { afterEach, describe, expect, it, vi } from 'vitest'
import { addCoursePreview } from './coursePreview'

const PAGE = '<html><head><title>builp</title></head><body></body></html>'
const COURSE = {
  title: 'Dogs',
  author: { name: 'Sam' },
  units: [{ lessons: [{}, {}] }, { lessons: [{}] }],
  cover: { art: 'paw', color: 'yellow' },
}

function open(api: () => Promise<Response>, apiUrl?: string) {
  const fetchMock = vi.fn<typeof fetch>().mockImplementation(api)
  vi.stubGlobal('fetch', fetchMock)
  const result = addCoursePreview(
    new Request('https://builp.example.com/courses/abc?x=1'),
    () =>
      Promise.resolve(
        new Response(PAGE, {
          headers: { 'content-type': 'text/html; charset=UTF-8', etag: '"a"' },
        }),
      ),
    apiUrl,
  )
  return { result, fetchMock }
}

const API = 'https://api.example.com/'

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe('addCoursePreview', () => {
  it.each([
    ['link', true],
    ['public', false],
  ])(
    'keeps a course shared by link out of search (%s)',
    async (visibility, hidden) => {
      const { result } = open(
        () => Promise.resolve(Response.json({ ...COURSE, visibility })),
        API,
      )
      expect((await (await result).text()).includes('content="noindex"')).toBe(
        hidden,
      )
    },
  )

  it('describes the course in the head', async () => {
    const { result, fetchMock } = open(
      () => Promise.resolve(Response.json(COURSE)),
      API,
    )
    const page = await result
    const html = await page.text()
    expect(fetchMock.mock.calls[0][0]).toBe(
      'https://api.example.com/api/courses/abc',
    )
    expect(html).toContain('<meta property="og:title" content="Dogs" />')
    expect(html).toContain('content="A free course by Sam with 3 lessons."')
    expect(html).toContain(
      'content="https://builp.example.com/link-cards/paw-yellow.png"',
    )
    expect(html.indexOf('og:title')).toBeLessThan(html.indexOf('</head>'))
    expect(page.headers.get('etag')).toBeNull()
  })

  it('never lets a title become markup', async () => {
    const title = '"><script>alert(1)</script> $& R&B'
    const { result } = open(
      () => Promise.resolve(Response.json({ ...COURSE, title })),
      API,
    )
    const html = await (await result).text()
    expect(html).not.toContain('<script>')
    expect(html).toContain(
      'content="&quot;&gt;&lt;script&gt;alert(1)&lt;/script&gt; $&amp; R&amp;B"',
    )
  })

  it.each([
    [
      'a missing course',
      () => Promise.resolve(new Response('', { status: 404 })),
    ],
    ['an unreachable API', () => Promise.reject(new TypeError('offline'))],
    ['an unexpected answer', () => Promise.resolve(Response.json({}))],
  ])('serves the page unchanged after %s', async (_, api) => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const page = await open(api, API).result
    expect(await page.text()).toBe(PAGE)
  })

  it('serves the page unchanged without an API address', async () => {
    const { result, fetchMock } = open(() => Promise.reject(new Error()))
    expect(await (await result).text()).toBe(PAGE)
    expect(fetchMock).not.toHaveBeenCalled()
  })
})
