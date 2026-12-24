export function normalizeApiBaseUrl(value: string): string {
  const trimmed = value.trim()
  if (!trimmed) {
    return ''
  }
  const withoutTrailingSlash = trimmed.replace(/\/+$/, '')
  // Most routes in this app already include a leading /api segment; trim an
  // accidentally configured base ".../api" to avoid ".../api/api/..." 404s.
  return withoutTrailingSlash.replace(/\/api$/, '')
}
