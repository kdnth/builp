import { describe, expect, it, vi } from 'vitest'
import { retry } from '../helpers/retry'
import { ApiError, userMessage } from './apiError'

describe('userMessage', () => {
  it('shows a message the API wrote for people', () => {
    const body = { detail: 'Try again in about 3 hours.' }
    expect(userMessage(429, body, 'Failed.')).toBe(body.detail)
  })

  it.each([
    ['a validation dump', 422, { detail: [{ msg: 'Field required' }] }],
    ['a server error', 500, { detail: 'KeyError: units' }],
    ['a page that is not JSON', 502, null],
  ])('hides %s', (_name, status, body) => {
    expect(userMessage(status, body, 'Could not save.')).toBe(
      'Could not save. Try again.',
    )
  })
})

describe('retry', () => {
  it('tries again after a server error', async () => {
    const request = vi
      .fn()
      .mockRejectedValueOnce(new ApiError(503, 'x'))
      .mockRejectedValueOnce(new TypeError('Failed to fetch'))
      .mockResolvedValue('ok')

    await expect(retry(request, [0, 0])).resolves.toBe('ok')
  })

  it('does not repeat a request the API refused', async () => {
    const request = vi.fn().mockRejectedValue(new ApiError(403, 'x'))

    await expect(retry(request, [0, 0])).rejects.toThrow('x')
    expect(request).toHaveBeenCalledTimes(1)
  })
})
