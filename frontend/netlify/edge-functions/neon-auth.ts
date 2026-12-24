import { proxyAuth } from '../../src/lib/authProxy.ts'

declare const Netlify: { env: { get(name: string): string | undefined } }

export default (request: Request) =>
  proxyAuth(request, Netlify.env.get('VITE_NEON_AUTH_URL'))

// The same path as AUTH_PROXY_PATH. Netlify reads this without running it, so
// it has to be written out.
export const config = { path: '/neon-auth/*' }
