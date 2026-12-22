import { ApiError } from '../lib/apiError'

const DELAYS_MS = [500, 1500]

/** Try again after a network failure or a server error. A 4xx is an answer,
 * so it is not retried. */
export async function retry<T>(
  request: () => Promise<T>,
  delays: number[] = DELAYS_MS,
): Promise<T> {
  for (const delay of delays) {
    try {
      return await request()
    } catch (err) {
      if (err instanceof ApiError && err.status < 500) throw err
      await new Promise((resolve) => setTimeout(resolve, delay))
    }
  }
  return request()
}
