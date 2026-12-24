export interface Place {
  page: string
  pageDetail?: string
  jobId?: string
}

/** Where someone is right now, for a report.
 *
 * Only the path: a query string can hold a password reset token. A page whose
 * address doesn't say enough describes itself in a data-report-detail
 * attribute. */
export function currentPlace(
  pathname: string,
  root: ParentNode = document,
): Place {
  const detail = root
    .querySelector('[data-report-detail]')
    ?.getAttribute('data-report-detail')
  return {
    page: pathname.slice(0, 300),
    pageDetail: detail?.slice(0, 500) || undefined,
    jobId: /^\/courses\/generate\/([^/]+)/.exec(pathname)?.[1],
  }
}
