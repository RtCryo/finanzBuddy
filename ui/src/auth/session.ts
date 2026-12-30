/**
 * The only owner of the user's token and the only caller of `/api/auth/`. The token, email, account
 * id, and expiry live in memory and nowhere else (root capability homebuddy-single-sign-on).
 */
import { browser } from './browser'
import { challengeFor, randomValue } from './pkce'
import { DEFAULT_PATH, requestedPath, safeReturnPath } from './returnPath'

const CLIENT_ID = 'finanzbuddy'
export const SIGN_IN_KEY = 'finanzbuddy.sign-in'
/** The state and destination of the sign-in that this tab has completed; neither is a secret by then. */
const COMPLETED_KEY = 'finanzbuddy.signed-in'
/** Keys under which earlier versions kept the token and the email in browser storage. */
const LEGACY_KEYS = ['finanzbuddy.token', 'finanzbuddy.email']

/** A token is renewed when less than this is left. */
export const RENEW_BEFORE_MS = 60_000
const MINIMUM_TIMER_MS = 5_000
const CALL_TIMEOUT_MS = 10_000
const RETRY_DELAYS_MS = [1_000, 2_000, 4_000, 8_000, 16_000, 30_000]

export type SessionState = {
  /**
   * `open` once a token was obtained. A later outage does not leave it, so the page and its input
   * stay.
   */
  phase: 'starting' | 'open' | 'unavailable' | 'error' | 'redirecting'
  /** Set while a page from the back/forward cache waits for a renewal; its content stays hidden. */
  covered: false | 'renewing' | 'unavailable' | 'error'
  signOut: 'idle' | 'pending' | 'failed'
  email: string | null
}

export type Renewal = 'renewed' | 'signed-out' | 'unavailable' | 'error' | 'discarded'

type Grant = { token: string; email: string; accountId: string; expiresInSeconds: number }

export type SignInResult = { ok: true; returnPath: string } | { ok: false; returnPath: string }

const initialState: SessionState = { phase: 'starting', covered: false, signOut: 'idle', email: null }

let state = initialState
const listeners = new Set<() => void>()

let token: string | null = null
/** Survives the end of the token, so that another account is noticed whenever it appears. */
let accountId: string | null = null
let lifetimeMs = 0
let obtainedAt = { monotonic: 0, wall: 0 }
let renewing: Promise<Renewal> | null = null
let signingOut: Promise<void> | null = null
let exchanging: Promise<SignInResult> | null = null
let leaving = false
let reloading = false
/** Grows when the session is discarded, so that answers to earlier requests are ignored. */
let generation = 0
let timer: ReturnType<typeof setTimeout> | undefined
let failures = 0

function update(change: Partial<SessionState>) {
  state = { ...state, ...change }
  for (const listener of listeners) listener()
}

export function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => { listeners.delete(listener) }
}

export function getState() {
  return state
}

export function removeLegacyTokens() {
  for (const storage of ['localStorage', 'sessionStorage'] as const) {
    try {
      for (const key of LEGACY_KEYS) window[storage].removeItem(key)
    } catch {
      // Blocked storage holds no token.
    }
  }
}

/** `auth.` plus the own host name without its first label, so it needs no setting. */
export function authOrigin(hostname = browser.hostname()) {
  const base = hostname.split('.').slice(1).join('.') || hostname
  return `https://auth.${base}`
}

// Calls to authBuddy through the own host.

async function call(path: 'token' | 'refresh' | 'logout', body?: object) {
  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), CALL_TIMEOUT_MS)
  try {
    const response = await fetch(`/api/auth/${path}`, {
      method: 'POST',
      credentials: 'same-origin',
      cache: 'no-store',
      redirect: 'error',
      headers: body ? { 'Content-Type': 'application/json' } : undefined,
      body: body ? JSON.stringify(body) : undefined,
      signal: controller.signal,
    })
    const data: unknown = response.status === 200 ? await response.json().catch(() => null) : null
    // A body cut off by the timeout is no answer.
    return controller.signal.aborted ? null : { status: response.status, data }
  } catch {
    return null
  } finally {
    clearTimeout(timeout)
  }
}

function readGrant(data: unknown): Grant | null {
  const grant = data as Partial<Grant> | null
  return typeof grant?.token === 'string' && grant.token
    && typeof grant.email === 'string'
    && typeof grant.accountId === 'string' && grant.accountId
    && typeof grant.expiresInSeconds === 'number' && grant.expiresInSeconds > 0
    ? grant as Grant
    : null
}

// The token and its renewal.

/**
 * What is left of the token. The monotonic clock may stand still while a device sleeps, so the larger
 * of the two elapsed times counts.
 */
function remainingMs() {
  if (!token) return 0
  const elapsed = Math.max(performance.now() - obtainedAt.monotonic, Date.now() - obtainedAt.wall)
  return lifetimeMs - elapsed
}

function schedule(delay: number) {
  clearTimeout(timer)
  timer = setTimeout(() => void renew(), delay)
}

function adopt(grant: Grant, requestedAt: typeof obtainedAt) {
  token = grant.token
  accountId = grant.accountId
  lifetimeMs = grant.expiresInSeconds * 1000
  obtainedAt = requestedAt
  failures = 0
  schedule(Math.max(remainingMs() - RENEW_BEFORE_MS, MINIMUM_TIMER_MS))
  update({ phase: 'open', covered: false, email: grant.email })
}

function now() {
  return { monotonic: performance.now(), wall: Date.now() }
}

const never = <T>() => new Promise<T>(() => {})

/** Renews the token. Callers at the same time share one request. */
export function renew(): Promise<Renewal> {
  if (reloading) return never()
  if (!renewing) {
    const request: Promise<Renewal> = requestRenewal().finally(() => {
      if (renewing === request) renewing = null
    })
    renewing = request
  }
  return renewing
}

async function requestRenewal(): Promise<Renewal> {
  const startedIn = generation
  const requestedAt = now()
  const answer = await call('refresh')
  if (startedIn !== generation) return 'discarded'

  if (answer?.status === 401) {
    // Signing out answers for itself; its renewal must not start a new sign-in beside it.
    if (state.signOut === 'pending') return 'discarded'
    token = null
    clearTimeout(timer)
    await signIn()
    return 'signed-out'
  }

  if (!answer || answer.status === 429 || answer.status >= 500) return failed('unavailable')

  const grant = answer.status === 200 ? readGrant(answer.data) : null
  if (!grant) return failed('error')

  if (accountId && grant.accountId !== accountId) {
    // Nothing is sent with the new token: the page starts again for the new account.
    reloading = true
    token = null
    clearTimeout(timer)
    browser.reload()
    return never()
  }

  adopt(grant, requestedAt)
  return 'renewed'
}

function failed(outcome: 'unavailable' | 'error'): Renewal {
  clearTimeout(timer)
  if (outcome === 'unavailable') {
    schedule(RETRY_DELAYS_MS[Math.min(failures, RETRY_DELAYS_MS.length - 1)])
    failures += 1
  }
  if (state.covered) update({ covered: outcome })
  if (state.phase !== 'open') update({ phase: outcome })
  return outcome
}

/** A request cannot be sent, because there is no token for it. */
export class SessionError extends Error {
  readonly outcome: Renewal
  constructor(outcome: Renewal) {
    super(outcome === 'signed-out' || outcome === 'discarded'
      ? 'Your sign-in has ended.'
      : 'Sign-in is temporarily unavailable. Please try again.')
    this.name = 'SessionError'
    this.outcome = outcome
  }
}

/** A token that is valid for at least `minimumMs`, or a shorter one while it cannot be renewed. */
export async function tokenFor(minimumMs = RENEW_BEFORE_MS): Promise<string> {
  if (leaving) throw new SessionError('signed-out')
  if (token && remainingMs() >= minimumMs) return token

  const outcome = await renew()
  const usable = outcome === 'renewed' || outcome === 'unavailable' || outcome === 'error'
  if (usable && token && remainingMs() > 0) return token
  throw new SessionError(outcome)
}

/** After an API refused `sentToken`: makes sure that another token is there to repeat the request. */
export async function renewAfterRefusal(sentToken: string) {
  if (leaving) throw new SessionError('signed-out')
  if (token && token !== sentToken) return
  const outcome = await renew()
  if (outcome !== 'renewed') throw new SessionError(outcome)
}

// Starting, the way to authBuddy, and back.

/** Obtains the first token of this page. Safe to call more than once. */
export function start() {
  removeLegacyTokens()
  if (state.phase === 'starting') void renew()
}

export function retry() {
  if (state.phase !== 'open') update({ phase: 'starting' })
  if (state.covered) update({ covered: 'renewing' })
  void renew()
}

/** The page became visible again; the device may have slept. */
export function resume() {
  if (state.phase === 'open' || state.phase === 'unavailable') void renew()
}

/** Hides the content before the browser keeps the page for its back button. */
export function cover() {
  update({ covered: 'renewing' })
}

/** The browser restored the page from its back/forward cache. */
export function restore() {
  leaving = false
  // Only a renewal that starts now may show the page again, not one from before it was put away.
  generation += 1
  renewing = null
  update({
    covered: 'renewing',
    signOut: 'idle',
    phase: state.phase === 'redirecting' ? 'starting' : state.phase,
  })
  void renew()
}

/** Sends the browser to authBuddy, once. It comes back to `/auth/callback`. */
export async function signIn(returnPath = requestedPath(window.location)) {
  if (leaving) return
  leaving = true
  update({ phase: 'redirecting' })
  try {
    const flow = { state: randomValue(), verifier: randomValue(), returnPath }
    const query = new URLSearchParams({
      client_id: CLIENT_ID,
      redirect_uri: `${browser.origin()}/auth/callback`,
      state: flow.state,
      code_challenge: await challengeFor(flow.verifier),
      code_challenge_method: 'S256',
    })
    sessionStorage.setItem(SIGN_IN_KEY, JSON.stringify(flow))
    browser.replace(`${authOrigin()}/api/auth/authorize?${query}`)
  } catch {
    // Without storage or Web Crypto there is no safe way to sign in.
    leaving = false
    update({ phase: 'error' })
  }
}

/** Reads and forgets what was stored before leaving, so that state and verifier are used once. */
function takeFlow() {
  try {
    const stored = sessionStorage.getItem(SIGN_IN_KEY)
    sessionStorage.removeItem(SIGN_IN_KEY)
    const flow = JSON.parse(stored ?? 'null') as
      { state?: unknown; verifier?: unknown; returnPath?: unknown } | null
    return typeof flow?.state === 'string' && typeof flow.verifier === 'string'
      ? {
          state: flow.state,
          verifier: flow.verifier,
          returnPath: safeReturnPath(typeof flow.returnPath === 'string' ? flow.returnPath : null),
        }
      : null
  } catch {
    return null
  }
}

/**
 * The way back through authBuddy's pages (the browser's back button) can answer a sign-in that this
 * tab has completed already. Nothing is exchanged then; the page that was opened is opened again.
 */
function completedPath(answeredState: string | null) {
  try {
    const completed = JSON.parse(sessionStorage.getItem(COMPLETED_KEY) ?? 'null') as
      { state?: unknown; returnPath?: unknown } | null
    return answeredState && completed?.state === answeredState && typeof completed.returnPath === 'string'
      ? safeReturnPath(completed.returnPath)
      : null
  } catch {
    return null
  }
}

/** Finishes a sign-in on the callback page. A code is exchanged at most once. */
export function completeSignIn() {
  exchanging ??= exchange()
  return exchanging
}

async function exchange(): Promise<SignInResult> {
  // The code leaves the address and the history before anything else happens.
  const answered = new URLSearchParams(window.location.hash.slice(1))
  window.history.replaceState(window.history.state, '', window.location.pathname)
  removeLegacyTokens()

  const flow = takeFlow()
  const completed = flow ? null : completedPath(answered.get('state'))
  if (completed) return { ok: true, returnPath: completed }
  const returnPath = flow?.returnPath ?? DEFAULT_PATH
  const code = answered.get('code')
  if (!flow || !code || answered.get('state') !== flow.state) return { ok: false, returnPath }

  const requestedAt = now()
  const answer = await call('token', {
    clientId: CLIENT_ID,
    code,
    codeVerifier: flow.verifier,
    redirectUri: `${browser.origin()}/auth/callback`,
  })
  const grant = answer?.status === 200 ? readGrant(answer.data) : null
  if (!grant) return { ok: false, returnPath }
  adopt(grant, requestedAt)
  try {
    sessionStorage.setItem(COMPLETED_KEY, JSON.stringify({ state: flow.state, returnPath }))
  } catch {
    // Only the back button then ends on the page that says signing in did not work.
  }
  return { ok: true, returnPath }
}

// Signing out.

/** Ends the sign-in of all products in this browser. Stays signed in unless authBuddy confirms. */
export function signOut() {
  signingOut ??= requestSignOut().finally(() => { signingOut = null })
  return signingOut
}

async function requestSignOut() {
  update({ signOut: 'pending' })
  const answer = await call('logout')
  if (answer?.status !== 204) {
    update({ signOut: 'failed' })
    return
  }
  generation += 1
  leaving = true
  token = null
  clearTimeout(timer)
  update({ signOut: 'idle', phase: 'redirecting', email: null })
  try {
    sessionStorage.removeItem(SIGN_IN_KEY)
    sessionStorage.removeItem(COMPLETED_KEY)
  } catch {
    // Nothing to forget.
  }
  browser.replace(`${authOrigin()}/`)
}

/** For tests only: the module as a new page sees it. */
export function resetSession() {
  clearTimeout(timer)
  generation += 1
  token = null
  accountId = null
  renewing = null
  signingOut = null
  exchanging = null
  leaving = false
  reloading = false
  failures = 0
  state = initialState
}
