import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { api } from '../api/client'
import { getErrorMessage } from '../api/errors'
import { fakeAuth, fakeGateway, grant } from '../testing/backend'
import { browser } from './browser'
import { challengeFor } from './pkce'
import * as session from './session'

const originalAdapter = api.defaults.adapter

let auth: ReturnType<typeof fakeAuth>
let replace: ReturnType<typeof vi.spyOn>
let reload: ReturnType<typeof vi.spyOn>

const tick = (ms: number) => vi.advanceTimersByTimeAsync(ms)
const redirected = async () => {
  await vi.waitFor(() => expect(replace).toHaveBeenCalled())
  return new URL(replace.mock.calls[0][0] as string)
}

beforeEach(() => {
  vi.useFakeTimers()
  session.resetSession()
  localStorage.clear()
  sessionStorage.clear()
  window.history.replaceState(null, '', '/dashboard')
  auth = fakeAuth()
  vi.spyOn(browser, 'hostname').mockReturnValue('finanz.localhost')
  vi.spyOn(browser, 'origin').mockReturnValue('https://finanz.localhost')
  replace = vi.spyOn(browser, 'replace').mockImplementation(() => {})
  reload = vi.spyOn(browser, 'reload').mockImplementation(() => {})
})

afterEach(() => {
  session.resetSession()
  api.defaults.adapter = originalAdapter
  vi.useRealTimers()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

async function started() {
  session.start()
  await tick(0)
}

describe('starting', () => {
  it('opens with a token from a renewal that carries no body and keeps the cookie on its own host', async () => {
    await started()

    expect(session.getState()).toMatchObject({ phase: 'open', email: 'alex@example.com' })
    expect(auth.calls).toHaveLength(1)
    expect(auth.calls[0].path).toBe('/api/auth/refresh')
    expect(auth.calls[0].init).toMatchObject({ method: 'POST', credentials: 'same-origin', body: undefined })
    await expect(session.tokenFor()).resolves.toBe('token-1')
  })

  it('goes to authBuddy after 401', async () => {
    auth.refresh = () => ({ status: 401 })
    await started()

    const target = await redirected()
    expect(target.origin + target.pathname).toBe('https://auth.localhost/api/auth/authorize')
    expect(session.getState().phase).toBe('redirecting')
  })

  it.each([429, 500, 503, 502])('says that signing in is unavailable after %i and tries again', async (status) => {
    auth.refresh = () => ({ status })
    await started()
    expect(session.getState().phase).toBe('unavailable')
    expect(replace).not.toHaveBeenCalled()

    auth.refresh = () => grant('back')
    await tick(1_000)

    expect(session.getState().phase).toBe('open')
    await expect(session.tokenFor()).resolves.toBe('back')
  })

  it('tries again at growing intervals up to 30 seconds while there is no answer', async () => {
    auth.refresh = () => 'no answer'
    await started()
    expect(session.getState().phase).toBe('unavailable')

    for (const [attempt, delay] of [1, 2, 4, 8, 16, 30, 30].entries()) {
      await tick(delay * 1_000 - 1)
      expect(auth.count('/api/auth/refresh')).toBe(attempt + 1)
      await tick(1)
      expect(auth.count('/api/auth/refresh')).toBe(attempt + 2)
    }
  })

  it('treats a renewal that never answers as no answer', async () => {
    vi.stubGlobal('fetch', vi.fn((_path: string, init: RequestInit) => new Promise((_resolve, reject) => {
      init.signal?.addEventListener('abort', () => reject(new DOMException('aborted', 'AbortError')))
    })))
    await started()
    await tick(10_000)

    expect(session.getState().phase).toBe('unavailable')
  })

  it.each([
    ['403', { status: 403 }],
    ['404', { status: 404 }],
    ['an answer without a token', { status: 200, body: { email: 'alex@example.com' } }],
  ])('shows an error without a redirect or a new attempt after %s', async (_name, answer) => {
    auth.refresh = () => answer
    await started()
    await tick(120_000)

    expect(session.getState().phase).toBe('error')
    expect(replace).not.toHaveBeenCalled()
    expect(auth.calls).toHaveLength(1)

    auth.refresh = () => grant('again')
    session.retry()
    await tick(0)
    expect(session.getState().phase).toBe('open')
  })

  it('starts once however often it is asked', async () => {
    session.start()
    session.start()
    await tick(0)

    expect(auth.calls).toHaveLength(1)
  })
})

describe('renewal', () => {
  it('follows when less than one minute is left', async () => {
    await started()
    await tick(14 * 60_000 - 1)
    expect(auth.calls).toHaveLength(1)

    await tick(1)

    expect(auth.calls).toHaveLength(2)
    await expect(session.tokenFor()).resolves.toBe('token-2')
  })

  it('follows when the page becomes visible again', async () => {
    await started()

    session.resume()
    await tick(0)

    expect(auth.calls).toHaveLength(2)
  })

  it('follows a sleep during which the monotonic clock and the timers stood still', async () => {
    await started()
    vi.setSystemTime(Date.now() + 60 * 60_000)

    await expect(session.tokenFor()).resolves.toBe('token-2')
  })

  it('is one request for ten callers', async () => {
    await started()
    vi.setSystemTime(Date.now() + 15 * 60_000)

    const tokens = await Promise.all(Array.from({ length: 10 }, () => session.tokenFor()))

    expect(new Set(tokens)).toEqual(new Set(['token-2']))
    expect(auth.calls).toHaveLength(2)
  })

  it('keeps the page and a still valid token while authBuddy cannot be reached', async () => {
    await started()
    auth.refresh = () => 'no answer'
    await tick(14 * 60_000)

    await expect(session.tokenFor()).resolves.toBe('token-1')
    expect(session.getState().phase).toBe('open')

    await tick(2 * 60_000)
    const refused = session.tokenFor().catch((error: Error) => error.message)
    await expect(refused).resolves.toBe('Sign-in is temporarily unavailable. Please try again.')
    expect(session.getState().phase).toBe('open')
    expect(replace).not.toHaveBeenCalled()

    auth.refresh = () => grant('back')
    await tick(30_000)
    await expect(session.tokenFor()).resolves.toBe('back')
  })

  it('goes to authBuddy when an open page is refused', async () => {
    window.history.replaceState(null, '', '/rules?x=1#top')
    await started()
    auth.refresh = () => ({ status: 401 })
    await tick(14 * 60_000)

    await redirected()
    expect(JSON.parse(sessionStorage.getItem(session.SIGN_IN_KEY)!).returnPath).toBe('/rules?x=1#top')
    await expect(session.tokenFor()).rejects.toThrow('Your sign-in has ended.')
  })

  it('sends the browser away once however many callers are refused', async () => {
    await started()
    auth.refresh = () => ({ status: 401 })
    vi.setSystemTime(Date.now() + 15 * 60_000)

    const results = await Promise.allSettled([session.tokenFor(), session.tokenFor(), session.tokenFor()])
    await redirected()

    expect(results.every((result) => result.status === 'rejected')).toBe(true)
    expect(replace).toHaveBeenCalledOnce()
  })
})

describe('a page restored from the back/forward cache', () => {
  it('waits for a renewal that starts after it was restored', async () => {
    await started()
    const answers: ((value: ReturnType<typeof grant>) => void)[] = []
    auth.refresh = () => new Promise((resolve) => { answers.push(resolve) })
    void session.renew()
    await tick(0)

    session.cover()
    session.restore()
    await tick(0)
    answers[0](grant('from-before'))
    await tick(0)
    expect(session.getState().covered).toBe('renewing')

    answers[1](grant('after'))
    await tick(0)
    expect(session.getState().covered).toBe(false)
    await expect(session.tokenFor()).resolves.toBe('after')
  })
})

describe('API requests', () => {
  it('carry the token and are repeated once after one common renewal', async () => {
    await started()
    const requests = fakeGateway((config) => ({
      status: config.headers.Authorization === 'Bearer token-1' ? 401 : 200,
      data: 'ok',
    }))

    const answers = await Promise.all([api.get('/a'), api.put('/b', { n: 1 }), api.get('/c')])

    expect(answers.map((answer) => answer.data)).toEqual(['ok', 'ok', 'ok'])
    expect(auth.count('/api/auth/refresh')).toBe(2)
    expect(requests).toHaveLength(6)
    expect(requests.filter((request) => request.url === '/b').map((request) => request.data))
      .toEqual(['{"n":1}', '{"n":1}'])
    expect(requests.filter((request) => request.token === 'token-2')).toHaveLength(3)
  })

  it('are repeated with the new token without another renewal when it arrived meanwhile', async () => {
    await started()
    let answerSlow!: () => void
    const slow = new Promise<void>((resolve) => { answerSlow = resolve })
    const requests = fakeGateway(async (config) => {
      if (config.headers.Authorization !== 'Bearer token-1') return { status: 200 }
      await slow
      return { status: 401 }
    })
    const pending = api.get('/slow')
    await tick(14 * 60_000)

    answerSlow()
    await pending

    expect(auth.count('/api/auth/refresh')).toBe(2)
    expect(requests.map((request) => request.token)).toEqual(['token-1', 'token-2'])
  })

  it('show an error when the repeated request is refused too, without a loop or a redirect', async () => {
    await started()
    const requests = fakeGateway(() => ({ status: 401 }))

    const error = await api.get('/a').catch((reason: unknown) => reason)

    expect(getErrorMessage(error, 'fallback')).toBe('Request failed with status code 401')
    expect(requests).toHaveLength(2)
    expect(auth.count('/api/auth/refresh')).toBe(2)
    expect(replace).not.toHaveBeenCalled()
    expect(session.getState().phase).toBe('open')
  })

  it('are not repeated when the renewal cannot be reached', async () => {
    await started()
    auth.refresh = () => ({ status: 503 })
    const requests = fakeGateway(() => ({ status: 401 }))

    const error = await api.get('/a').catch((reason: unknown) => reason)

    expect(getErrorMessage(error, 'fallback')).toBe('Sign-in is temporarily unavailable. Please try again.')
    expect(requests).toHaveLength(1)
  })

  it('are not sent without a token', async () => {
    await started()
    auth.refresh = () => ({ status: 401 })
    vi.setSystemTime(Date.now() + 15 * 60_000)
    const requests = fakeGateway(() => ({ status: 200 }))

    await expect(api.post('/a', {})).rejects.toThrow('Your sign-in has ended.')

    expect(requests).toHaveLength(0)
  })
})

describe('another account', () => {
  it('reloads the page before any request carries the new token', async () => {
    await started()
    auth.refresh = () => grant('other-token', 'account-2', 'sam@example.com')
    const requests = fakeGateway(() => ({ status: 401 }))
    let settled = false

    void api.put('/transactions/1', { category: 'x' }).finally(() => { settled = true })
    await tick(1_000)
    void api.get('/later').finally(() => { settled = true })
    await tick(60 * 60_000)

    expect(reload).toHaveBeenCalledOnce()
    expect(requests.map((request) => [request.url, request.token])).toEqual([['/transactions/1', 'token-1']])
    expect(settled).toBe(false)
    expect(session.getState().email).toBe('alex@example.com')
    expect(auth.count('/api/auth/refresh')).toBe(2)
  })
})

describe('the way to authBuddy', () => {
  it('computes S256 as in the example of RFC 7636, appendix B', async () => {
    await expect(challengeFor('dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk'))
      .resolves.toBe('E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM')
  })

  it.each([
    ['finanz.localhost', 'https://auth.localhost'],
    ['finanz.homebuddy.home.arpa', 'https://auth.homebuddy.home.arpa'],
  ])('derives the auth host of %s', async (host, expected) => {
    expect(session.authOrigin(host)).toBe(expected)
  })

  it('names client, callback, state, and challenge, and stores only what the callback needs', async () => {
    window.history.replaceState(null, '', '/documents/4?page=2#row')
    auth.refresh = () => ({ status: 401 })
    await started()

    const target = await redirected()
    const flow = JSON.parse(sessionStorage.getItem(session.SIGN_IN_KEY)!)
    expect(Object.fromEntries(target.searchParams)).toEqual({
      client_id: 'finanzbuddy',
      redirect_uri: 'https://finanz.localhost/auth/callback',
      state: flow.state,
      code_challenge: await challengeFor(flow.verifier),
      code_challenge_method: 'S256',
    })
    expect(flow.verifier).toMatch(/^[A-Za-z0-9_-]{43}$/)
    expect(target.href).not.toContain(flow.verifier)
    expect(flow.returnPath).toBe('/documents/4?page=2#row')
    expect(Object.keys(sessionStorage)).toEqual([session.SIGN_IN_KEY])
  })

  it.each([
    ['/dashboard', '/dashboard'],
    ['/documents', '/documents'],
    ['/documents/upload', '/documents/upload'],
    ['/documents/12', '/documents/12'],
    ['/transactions?page=2#recent', '/transactions?page=2#recent'],
    ['/rules', '/rules'],
    ['/login?next=%2Frules', '/rules'],
    ['/register', '/dashboard'],
    ['/login?next=//example.com', '/dashboard'],
    ['/login?next=https%3A%2F%2Fexample.com', '/dashboard'],
    ['/login?next=%2F%5Cexample.com', '/dashboard'],
    ['/login?next=javascript%3Aalert(1)', '/dashboard'],
    ['/login?next=%2F%09%2Fexample.com', '/dashboard'],
    ['/unknown', '/dashboard'],
  ])('returns from %s to %s', async (address, returnPath) => {
    window.history.replaceState(null, '', address)
    auth.refresh = () => ({ status: 401 })
    await started()

    await redirected()
    expect(JSON.parse(sessionStorage.getItem(session.SIGN_IN_KEY)!).returnPath).toBe(returnPath)
  })

  it('shows an error when storage is blocked instead of leaving without a state', async () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('blocked') })
    auth.refresh = () => ({ status: 401 })
    await started()
    await vi.waitFor(() => expect(session.getState().phase).toBe('error'))

    expect(replace).not.toHaveBeenCalled()
  })
})

describe('the callback', () => {
  function arrive(fragment: string, flow: object | null = { state: 's1', verifier: 'v1', returnPath: '/rules' }) {
    if (flow) sessionStorage.setItem(session.SIGN_IN_KEY, JSON.stringify(flow))
    window.history.replaceState(null, '', `/auth/callback${fragment}`)
    return session.completeSignIn()
  }

  it('removes the code from the address first, exchanges it, and forgets state and verifier', async () => {
    let addressAtExchange = ''
    auth.token = () => {
      addressAtExchange = window.location.href
      return grant('fresh')
    }

    await expect(arrive('#code=c1&state=s1')).resolves.toEqual({ ok: true, returnPath: '/rules' })

    expect(addressAtExchange).not.toContain('c1')
    expect(window.location.hash).toBe('')
    expect(sessionStorage.getItem(session.SIGN_IN_KEY)).toBeNull()
    expect(JSON.stringify({ ...sessionStorage })).not.toMatch(/c1|v1|fresh/)
    expect(JSON.parse(auth.calls[0].init.body as string)).toEqual({
      clientId: 'finanzbuddy',
      code: 'c1',
      codeVerifier: 'v1',
      redirectUri: 'https://finanz.localhost/auth/callback',
    })
    await expect(session.tokenFor()).resolves.toBe('fresh')
  })

  it('exchanges a code once even when asked twice', async () => {
    const first = arrive('#code=c1&state=s1')
    const second = session.completeSignIn()

    await expect(second).resolves.toEqual(await first)
    expect(auth.count('/api/auth/token')).toBe(1)
  })

  it('exchanges nothing when the back button leads here again, and opens the same page', async () => {
    await arrive('#code=c1&state=s1')
    session.resetSession()

    await expect(arrive('#code=c2&state=s1', null)).resolves.toEqual({ ok: true, returnPath: '/rules' })
    session.resetSession()
    await expect(arrive('#code=c3&state=other', null)).resolves.toMatchObject({ ok: false })

    expect(auth.count('/api/auth/token')).toBe(1)
    expect(window.location.hash).toBe('')
  })

  it.each([
    ['a missing state', '#code=c1', undefined],
    ['a wrong state', '#code=c1&state=other', undefined],
    ['a missing code', '#state=s1', undefined],
    ['nothing stored', '#code=c1&state=s1', null],
  ])('exchanges nothing with %s', async (_name, fragment, flow) => {
    await expect(arrive(fragment, flow)).resolves.toMatchObject({ ok: false })

    expect(auth.calls).toHaveLength(0)
    expect(sessionStorage).toHaveLength(0)
    expect(window.location.hash).toBe('')
  })

  it.each([
    ['a refusal', { status: 400 }],
    ['an outage', { status: 503 }],
    ['no answer', 'no answer' as const],
  ])('fails after %s and repeats nothing', async (_name, answer) => {
    auth.token = () => answer

    await expect(arrive('#code=c1&state=s1')).resolves.toEqual({ ok: false, returnPath: '/rules' })
    await tick(120_000)

    expect(auth.calls).toHaveLength(1)
    expect(replace).not.toHaveBeenCalled()
  })

  it('does not follow a stored destination outside the workspace', async () => {
    await expect(arrive('#code=c1&state=s1', { state: 's1', verifier: 'v1', returnPath: '//example.com' }))
      .resolves.toEqual({ ok: true, returnPath: '/dashboard' })
  })
})

describe('tokens in browser storage', () => {
  const everything = () => JSON.stringify([{ ...localStorage }, { ...sessionStorage }, document.cookie])

  it('are removed at the start and never written before, during, or after signing in', async () => {
    localStorage.setItem('finanzbuddy.token', 'old-token')
    localStorage.setItem('finanzbuddy.email', 'alex@example.com')
    localStorage.setItem('finanzbuddy.sidebar-collapsed', 'yes')

    auth.refresh = () => ({ status: 401 })
    await started()
    await redirected()
    expect(everything()).not.toContain('token')
    expect(everything()).not.toContain('alex@')
    expect(localStorage.getItem('finanzbuddy.sidebar-collapsed')).toBe('yes')

    const flow = JSON.parse(sessionStorage.getItem(session.SIGN_IN_KEY)!)
    session.resetSession()
    window.history.replaceState(null, '', `/auth/callback#code=c1&state=${flow.state}`)
    localStorage.setItem('finanzbuddy.token', 'old-token')
    await session.completeSignIn()

    expect(everything()).not.toContain('token')
    expect(everything()).not.toContain('c1')
  })
})

describe('signing out', () => {
  it('discards the session and opens authBuddy after 204', async () => {
    await started()

    await session.signOut()

    expect(replace).toHaveBeenCalledExactlyOnceWith('https://auth.localhost/')
    expect(session.getState()).toMatchObject({ phase: 'redirecting', email: null })
    await expect(session.tokenFor()).rejects.toThrow()
    await tick(60 * 60_000)
    expect(auth.calls.map((call) => call.path)).toEqual(['/api/auth/refresh', '/api/auth/logout'])
  })

  it.each([
    ['503', { status: 503 }],
    ['403', { status: 403 }],
    ['no answer', 'no answer' as const],
  ])('stays signed in after %s and can try again', async (_name, answer) => {
    await started()
    auth.logout = () => answer

    await session.signOut()

    expect(session.getState()).toMatchObject({ phase: 'open', signOut: 'failed' })
    expect(replace).not.toHaveBeenCalled()
    await expect(session.tokenFor()).resolves.toBe('token-1')

    auth.logout = () => ({ status: 204 })
    await session.signOut()
    expect(replace).toHaveBeenCalledExactlyOnceWith('https://auth.localhost/')
  })

  it('is one request for two clicks', async () => {
    await started()

    await Promise.all([session.signOut(), session.signOut()])

    expect(auth.count('/api/auth/logout')).toBe(1)
  })

  it('ignores a renewal that answers after signing out', async () => {
    await started()
    let answer!: (value: ReturnType<typeof grant>) => void
    auth.refresh = () => new Promise((resolve) => { answer = resolve })
    const renewal = session.renew()
    await tick(0)

    await session.signOut()
    answer(grant('too-late'))

    await expect(renewal).resolves.toBe('discarded')
    await expect(session.tokenFor()).rejects.toThrow()
  })

  it('does not start a new sign-in when a renewal is refused while signing out', async () => {
    await started()
    let confirm!: (value: { status: number }) => void
    auth.logout = () => new Promise((resolve) => { confirm = resolve })
    const leaving = session.signOut()
    await tick(0)
    auth.refresh = () => ({ status: 401 })

    await expect(session.renew()).resolves.toBe('discarded')
    confirm({ status: 204 })
    await leaving

    expect(replace).toHaveBeenCalledExactlyOnceWith('https://auth.localhost/')
  })
})
