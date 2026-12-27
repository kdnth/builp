export interface Place {
  page: string
  pageDetail?: string
  errorDetail?: string
  jobId?: string
}

/** Where someone is right now, for a report.
 *
 * Only the path: a query string can hold a password reset token. A page whose
 * address doesn't say enough describes itself in a data-report-detail
 * attribute, and a crashed one keeps its error in data-report-error. */
export function currentPlace(
  pathname: string,
  root: ParentNode = document,
): Place {
  const read = (name: string) =>
    root.querySelector(`[${name}]`)?.getAttribute(name)
  return {
    page: pathname.slice(0, 300),
    pageDetail: read('data-report-detail')?.slice(0, 500) || undefined,
    errorDetail: read('data-report-error')?.slice(0, 8000) || undefined,
    jobId: /^\/courses\/generate\/([^/]+)/.exec(pathname)?.[1],
  }
}

/** The course a page belongs to, or null. */
export function courseOnPage(page: string | undefined): string | null {
  const id = /^\/courses\/([^/]+)/.exec(page ?? '')?.[1]
  return id && id !== 'new' && id !== 'generate' ? id : null
}
