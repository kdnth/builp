import { addCoursePreview } from '../../src/lib/coursePreview.ts'

declare const Netlify: { env: { get(name: string): string | undefined } }

export default (request: Request, context: { next(): Promise<Response> }) =>
  addCoursePreview(
    request,
    () => context.next(),
    Netlify.env.get('VITE_API_URL'),
  )

export const config = {
  path: '/courses/:courseId',
  excludedPath: ['/courses/new', '/courses/generate'],
  method: 'GET',
  // Without a preview the page still works, so a crash here must not stop it.
  onError: 'bypass',
}
