// What the auth pages read from their search params on the server and pass to
// AuthForm as props, so the form starts with these values and no effect has to
// read window.location.search after mount.

type SearchParams = Record<string, string | string[] | undefined>

// Shown when /auth/callback sends someone here after a refused sign in. Only
// these two fixed messages are ever displayed, never text from the URL.
export const AUTH_FAILED_MESSAGE = "Sign in didn't finish. Try again, and if it keeps happening, try a different sign in method."
export const AUTH_NO_EMAIL_MESSAGE = "That account didn't share a verified email address with LazyGrip. Verify the email on the account you're signing in with, or sign up with email and password instead."

// Next gives an array when a key repeats. URLSearchParams.get, which AuthForm
// used before, returns the first value, so this does too.
function first(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value
}

// The message for ?auth_error=, or '' when there is none.
export function authErrorMessage(params: SearchParams): string {
  const reason = first(params.auth_error)
  if (reason === 'no_email') return AUTH_NO_EMAIL_MESSAGE
  if (reason) return AUTH_FAILED_MESSAGE
  return ''
}

// The one-time token_hash from a cross-device password reset link
// (?token_hash=...&type=recovery), or null when the link has none.
export function recoveryTokenHash(params: SearchParams): string | null {
  const tokenHash = first(params.token_hash)
  return tokenHash && first(params.type) === 'recovery' ? tokenHash : null
}
