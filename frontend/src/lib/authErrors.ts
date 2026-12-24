import { isAuthApiError, isAuthError } from '@neondatabase/auth'

export type AuthErrorCategory =
  | 'invalid_credentials'
  | 'email_unverified'
  | 'rate_limited'
  | 'service_unavailable'
  | 'unknown'

/** The password was right, but the browser didn't hold on to the session. */
export const SESSION_NOT_KEPT_MESSAGE =
  "Your details are right, but your browser didn't keep you signed in. Allow cookies for this site and try again."

const INVALID_CREDENTIAL_CODES = new Set([
  'invalid_credentials',
  'invalid_email_or_password',
  'invalid_password',
  'user_not_found',
])

const EMAIL_UNVERIFIED_CODES = new Set([
  'email_not_confirmed',
  'email_not_verified',
  'email_not_verified_error',
])

const RATE_LIMIT_CODES = new Set([
  'over_request_rate_limit',
  'over_email_send_rate_limit',
  'too_many_requests',
])

const WEAK_PASSWORD_CODES = new Set([
  'weak_password',
  'password_too_short',
  'password_too_long',
])

const INVALID_TOKEN_CODES = new Set([
  'bad_jwt',
  'invalid_token',
  'invalid_grant',
  'session_expired',
])

type ErrorRecord = Record<string, unknown>

function asRecord(value: unknown): ErrorRecord | null {
  if (!value || typeof value !== 'object') {
    return null
  }
  return value as ErrorRecord
}

function normalizeCode(code: unknown): string | null {
  if (typeof code !== 'string') {
    return null
  }
  const normalized = code.trim().toLowerCase()
  return normalized.length > 0 ? normalized : null
}

function readCode(error: unknown): string | null {
  const direct = normalizeCode(asRecord(error)?.code)
  if (direct) {
    return direct
  }
  return normalizeCode(asRecord(asRecord(error)?.error)?.code)
}

function readStatus(error: unknown): number | null {
  const directStatus = asRecord(error)?.status
  if (typeof directStatus === 'number') {
    return directStatus
  }
  const nestedStatus = asRecord(asRecord(error)?.error)?.status
  if (typeof nestedStatus === 'number') {
    return nestedStatus
  }
  return null
}

function readMessage(error: unknown): string {
  if (typeof error === 'string') {
    return error
  }
  if (error instanceof Error) {
    return error.message
  }
  const direct = asRecord(error)?.message
  if (typeof direct === 'string') {
    return direct
  }
  const nested = asRecord(asRecord(error)?.error)?.message
  if (typeof nested === 'string') {
    return nested
  }
  return ''
}

function messageIncludes(error: unknown, needles: string[]): boolean {
  const message = readMessage(error).toLowerCase()
  return needles.some((needle) => message.includes(needle))
}

export function classifyAuthError(error: unknown): AuthErrorCategory {
  const code = readCode(error)
  if (code && INVALID_CREDENTIAL_CODES.has(code)) {
    return 'invalid_credentials'
  }
  if (code && EMAIL_UNVERIFIED_CODES.has(code)) {
    return 'email_unverified'
  }
  if (code && RATE_LIMIT_CODES.has(code)) {
    return 'rate_limited'
  }

  const status = readStatus(error)
  if (status === 429) {
    return 'rate_limited'
  }

  if (
    status === 401 &&
    messageIncludes(error, ['invalid', 'incorrect', 'credential', 'password'])
  ) {
    return 'invalid_credentials'
  }

  if (
    (status === 403 || status === 422) &&
    messageIncludes(error, ['verify', 'verification', 'confirmed'])
  ) {
    return 'email_unverified'
  }

  if (status !== null && status >= 500) {
    return 'service_unavailable'
  }

  if (isAuthError(error) || isAuthApiError(error)) {
    const authStatus = readStatus(error)
    if (authStatus !== null && authStatus >= 500) {
      return 'service_unavailable'
    }
  }

  if (error instanceof TypeError) {
    return 'service_unavailable'
  }

  if (messageIncludes(error, ['network', 'fetch', 'timed out'])) {
    return 'service_unavailable'
  }

  return 'unknown'
}

const WAIT = "That's a lot of tries. Give it a few minutes, then try again."
const OFFLINE =
  "We couldn't reach the server. Check your connection and try again."

/** The user reads a plain sentence. The real cause goes to the console. */
function logAuthError(error: unknown) {
  console.error('Auth error:', readStatus(error), readCode(error), error)
}

export function signInErrorMessage(error: unknown): string {
  logAuthError(error)
  const category = classifyAuthError(error)
  if (category === 'invalid_credentials') {
    return "That email and password don't match. Try again."
  }
  if (category === 'email_unverified') {
    return 'You still need to confirm your email. We sent you a code when you signed up.'
  }
  if (category === 'rate_limited') {
    return WAIT
  }
  if (category === 'service_unavailable') {
    return OFFLINE
  }
  return "We couldn't sign you in. Try again in a moment."
}

export function signUpErrorMessage(error: unknown): string {
  logAuthError(error)
  const code = readCode(error)
  if (code && WEAK_PASSWORD_CODES.has(code)) {
    return 'Pick a stronger password. It needs at least 8 characters.'
  }
  const category = classifyAuthError(error)
  if (category === 'rate_limited') {
    return WAIT
  }
  if (category === 'service_unavailable') {
    return OFFLINE
  }
  return "We couldn't create your account. Try again in a moment."
}

export function verificationErrorMessage(error: unknown): string {
  logAuthError(error)
  const code = readCode(error)
  if (
    (code && INVALID_TOKEN_CODES.has(code)) ||
    messageIncludes(error, ['otp', 'token', 'invalid', 'expired'])
  ) {
    return "That code didn't work. Check it, or send yourself a new one."
  }
  const category = classifyAuthError(error)
  if (category === 'rate_limited') {
    return WAIT
  }
  if (category === 'service_unavailable') {
    return OFFLINE
  }
  return "We couldn't confirm your email. Try again in a moment."
}

export function passwordResetRequestErrorMessage(error: unknown): string {
  logAuthError(error)
  const category = classifyAuthError(error)
  if (category === 'rate_limited') {
    return WAIT
  }
  if (category === 'service_unavailable') {
    return OFFLINE
  }
  return "We couldn't send that email. Try again in a moment."
}

export function passwordResetErrorMessage(error: unknown): string {
  logAuthError(error)
  const code = readCode(error)
  if (
    (code && INVALID_TOKEN_CODES.has(code)) ||
    messageIncludes(error, ['token', 'invalid', 'expired'])
  ) {
    return 'This link has expired. Ask for a new one below.'
  }
  if (code && WEAK_PASSWORD_CODES.has(code)) {
    return 'Pick a stronger password. It needs at least 8 characters.'
  }
  const category = classifyAuthError(error)
  if (category === 'rate_limited') {
    return WAIT
  }
  if (category === 'service_unavailable') {
    return OFFLINE
  }
  return "We couldn't change your password. Try again in a moment."
}

export function sendCodeErrorMessage(error: unknown): string {
  logAuthError(error)
  const category = classifyAuthError(error)
  if (category === 'rate_limited') return WAIT
  if (category === 'service_unavailable') return OFFLINE
  return "We couldn't send that code. Try again in a moment."
}
