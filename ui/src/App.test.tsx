import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { api } from './api/client'
import { browser } from './auth/browser'
import { safeReturnPath } from './auth/returnPath'
import * as session from './auth/session'
import { fakeAuth, fakeGateway, grant } from './testing/backend'
import App from './App'
import appSource from './App.tsx?raw'

const originalAdapter = api.defaults.adapter
const rule = { id: 3, tagId: 4, mode: 'AND', conditions: [{ field: 'COUNTERPARTY', operator: 'EXACT', value: 'X' }] }
const transaction = {
  id: 7, bookingDate: '2024-01-31', valueDate: '2024-02-01', amount: '-12.00', currency: 'EUR',
  counterparty: 'ACME GmbH', description: 'Monthly rent', category: 'Housing',
}

function answerFor(url: string, method: string) {
  if (url === '/dashboard') {
    return {
      totalDocuments: 0, processedDocuments: 0, inProgressDocuments: 0,
      savedTransactions: 0, uniqueCategories: 0, uniqueCounterparties: 0,
    }
  }
  if (url === '/transactions') {
    return { content: [transaction], totalElements: 1, totalPages: 1, number: 0, size: 20, categories: ['Housing'], hasUncategorized: false }
  }
  if (url === '/transactions/rules') return method === 'get' ? [rule] : rule
  if (url === '/transactions/categories') return ['Food', 'Housing']
  if (url === '/transactions/tags') return [{ id: 4, name: 'Travel' }]
  if (url === '/transactions/7') return { transaction: { ...transaction, category: 'Food' }, tags: [] }
  if (url === '/transactions/7/versions') return [{ versionNumber: 1, transaction, createdAt: null }]
  if (url.endsWith('/related-expenses')) return { items: [], page: 0, size: 20, totalElements: 0, totalPages: 0 }
  return []
}

let auth: ReturnType<typeof fakeAuth>
let requests: ReturnType<typeof fakeGateway>
let replace: ReturnType<typeof vi.spyOn>

const wait = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms))
const minutes = (count: number) => wait(count * 60_000)

function open(path: string) {
  window.history.replaceState(null, '', path)
  return render(<App />)
}

function pageEvent(type: 'pagehide' | 'pageshow') {
  act(() => { window.dispatchEvent(Object.assign(new Event(type), { persisted: true })) })
}

beforeEach(() => {
  vi.useFakeTimers({ shouldAdvanceTime: true })
  session.resetSession()
  localStorage.clear()
  sessionStorage.clear()
  auth = fakeAuth()
  requests = fakeGateway((config) => ({ status: 200, data: answerFor(config.url ?? '', config.method ?? 'get') }))
  vi.spyOn(browser, 'hostname').mockReturnValue('finanz.localhost')
  vi.spyOn(browser, 'origin').mockReturnValue('https://finanz.localhost')
  replace = vi.spyOn(browser, 'replace').mockImplementation(() => {})
  vi.spyOn(browser, 'reload').mockImplementation(() => {})
})

afterEach(() => {
  cleanup()
  session.resetSession()
  api.defaults.adapter = originalAdapter
  vi.useRealTimers()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

describe('opening the app', () => {
  it('shows nothing of the user before the renewal answers', async () => {
    let answer!: (value: ReturnType<typeof grant>) => void
    auth.refresh = () => new Promise((resolve) => { answer = resolve })
    open('/dashboard')

    expect(screen.getByRole('status')).toHaveTextContent('Signing you in')
    expect(screen.queryByRole('navigation')).not.toBeInTheDocument()
    expect(requests).toHaveLength(0)

    await act(async () => answer(grant('token-1')))
    expect(await screen.findByRole('heading', { name: 'Dashboard' })).toBeInTheDocument()
    expect(screen.getByText('alex@example.com')).toBeInTheDocument()
    expect(requests[0].token).toBe('token-1')
  })

  it('opens the requested page for a signed-in user', async () => {
    open('/rules')

    expect(await screen.findByRole('heading', { name: 'Tag rules' })).toBeInTheDocument()
  })

  it.each([
    ['/', '/dashboard'],
    ['/nothing', '/dashboard'],
    ['/login', '/dashboard'],
    ['/register', '/dashboard'],
    ['/login?next=//example.com', '/dashboard'],
    ['/login?next=%2Frules', '/rules'],
  ])('leads a signed-in user from %s to %s without a form', async (from, to) => {
    open(from)

    await waitFor(() => expect(window.location.pathname).toBe(to))
    expect(screen.queryByLabelText('Password')).not.toBeInTheDocument()
    expect(replace).not.toHaveBeenCalled()
  })

  it('leaves for authBuddy without a sign-in and keeps the requested page', async () => {
    auth.refresh = () => ({ status: 401 })
    open('/rules')

    await waitFor(() => expect(replace).toHaveBeenCalledOnce())
    expect(replace.mock.calls[0][0]).toMatch(/^https:\/\/auth\.localhost\/api\/auth\/authorize\?client_id=finanzbuddy&/)
    expect(JSON.parse(sessionStorage.getItem(session.SIGN_IN_KEY)!).returnPath).toBe('/rules')
    expect(screen.queryByRole('navigation')).not.toBeInTheDocument()
  })

  it('says that signing in is unavailable and opens by itself when authBuddy is back', async () => {
    auth.refresh = () => ({ status: 503 })
    open('/dashboard')
    expect(await screen.findByRole('heading', { name: 'Sign-in is temporarily unavailable' })).toBeInTheDocument()

    auth.refresh = () => grant('token-1')
    await wait(1_000)

    expect(await screen.findByRole('heading', { name: 'Dashboard' })).toBeInTheDocument()
  })

  it('tries again on request', async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime })
    auth.refresh = () => ({ status: 403 })
    open('/dashboard')
    await screen.findByRole('heading', { name: 'Signing in did not work' })
    expect(replace).not.toHaveBeenCalled()

    auth.refresh = () => grant('token-1')
    await user.click(screen.getByRole('button', { name: 'Try again' }))

    expect(await screen.findByRole('heading', { name: 'Dashboard' })).toBeInTheDocument()
  })

  it('renews when the page becomes visible again', async () => {
    open('/dashboard')
    await screen.findByRole('heading', { name: 'Dashboard' })

    act(() => { document.dispatchEvent(new Event('visibilitychange')) })

    await waitFor(() => expect(auth.count('/api/auth/refresh')).toBe(2))
  })

  it('lists every page of the workspace as a destination after signing in', () => {
    const pages = [...appSource.matchAll(/path="([^"]+)"/g)].map((match) => match[1])
      .filter((path) => !['/', '*', '/login', '/register', '/auth/callback'].includes(path))
      .map((path) => path.replace(':id', '1'))

    expect(pages.length).toBeGreaterThanOrEqual(6)
    expect(pages.map((path) => safeReturnPath(path))).toEqual(pages)
  })
})

describe('the callback page', () => {
  function arrive(fragment: string) {
    sessionStorage.setItem(session.SIGN_IN_KEY, JSON.stringify({ state: 's1', verifier: 'v1', returnPath: '/rules' }))
    return open(`/auth/callback${fragment}`)
  }

  it('opens the requested page in place of itself, so back does not show it again', async () => {
    const entries = window.history.length
    arrive('#code=c1&state=s1')

    expect(await screen.findByRole('heading', { name: 'Tag rules' })).toBeInTheDocument()
    expect(window.location.pathname).toBe('/rules')
    expect(window.location.href).not.toContain('c1')
    expect(window.history.length).toBe(entries)
    expect(auth.calls.map((call) => call.path)).toEqual(['/api/auth/token'])
  })

  it('explains a failure and starts again only on request', async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime })
    arrive('#code=c1&state=wrong')

    expect(await screen.findByRole('heading', { name: 'Signing in did not work' })).toBeInTheDocument()
    await minutes(5)
    expect(replace).not.toHaveBeenCalled()
    expect(auth.calls).toHaveLength(0)

    await user.click(screen.getByRole('button', { name: 'Try again' }))

    await waitFor(() => expect(replace).toHaveBeenCalledOnce())
    expect(JSON.parse(sessionStorage.getItem(session.SIGN_IN_KEY)!).returnPath).toBe('/rules')
  })
})

describe('signing out', () => {
  it('removes the data of the account and opens authBuddy', async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime })
    open('/transactions')
    await screen.findByText('ACME GmbH')

    await user.click(screen.getByRole('button', { name: 'Sign out' }))

    await waitFor(() => expect(replace).toHaveBeenCalledExactlyOnceWith('https://auth.localhost/'))
    expect(screen.queryByText('ACME GmbH')).not.toBeInTheDocument()
    expect(screen.queryByText('alex@example.com')).not.toBeInTheDocument()

    // Back: the browser restores the document, and authBuddy refuses its renewal.
    auth.refresh = () => ({ status: 401 })
    pageEvent('pageshow')
    await waitFor(() => expect(replace).toHaveBeenCalledTimes(2))
    expect(screen.queryByText('ACME GmbH')).not.toBeInTheDocument()
  })

  it('says that the user is still signed in when it fails, and offers to try again', async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime })
    auth.logout = () => ({ status: 503 })
    open('/transactions')
    await screen.findByText('ACME GmbH')

    await user.click(screen.getByRole('button', { name: 'Sign out' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('You are still signed in.')
    expect(screen.getByText('ACME GmbH')).toBeInTheDocument()

    auth.logout = () => ({ status: 204 })
    await user.click(screen.getByRole('button', { name: 'Try again' }))
    await waitFor(() => expect(replace).toHaveBeenCalledExactlyOnceWith('https://auth.localhost/'))
  })
})

describe('a page restored by the back button', () => {
  it('hides its content until a renewal has succeeded', async () => {
    open('/transactions')
    await screen.findByText('ACME GmbH')
    let answer!: (value: ReturnType<typeof grant>) => void
    auth.refresh = () => new Promise((resolve) => { answer = resolve })

    pageEvent('pagehide')
    expect(screen.getByText('ACME GmbH')).not.toBeVisible()
    pageEvent('pageshow')
    expect(screen.getByText('ACME GmbH')).not.toBeVisible()

    await act(async () => answer(grant('token-2')))
    expect(screen.getByText('ACME GmbH')).toBeVisible()
  })

  it('stays hidden and says why while authBuddy cannot be reached', async () => {
    open('/transactions')
    await screen.findByText('ACME GmbH')
    auth.refresh = () => 'no answer'

    pageEvent('pagehide')
    pageEvent('pageshow')

    expect(await screen.findByRole('heading', { name: 'Sign-in is temporarily unavailable' })).toBeInTheDocument()
    expect(screen.getByText('ACME GmbH')).not.toBeVisible()

    auth.refresh = () => grant('token-2')
    await wait(1_000)
    expect(screen.getByText('ACME GmbH')).toBeVisible()
  })
})

describe('editors', () => {
  it('saves a tag rule that was edited across renewals and an outage, without losing input', async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime })
    open('/rules')
    await user.click(await screen.findByRole('button', { name: 'Edit rule for Travel' }))
    const text = screen.getByRole('textbox', { name: 'Text' })
    await user.clear(text)
    await user.type(text, 'Bakery')

    await minutes(14)
    auth.refresh = () => ({ status: 503 })
    await minutes(20)
    expect(text).toBeInTheDocument()
    expect(text).toHaveValue('Bakery')

    // Saving during the outage fails and keeps the input.
    await user.click(screen.getByRole('button', { name: 'Review existing transactions' }))
    await user.click(screen.getByRole('button', { name: 'Save changes' }))
    expect(await screen.findByRole('alert')).toBeInTheDocument()
    expect(requests.some((request) => request.method === 'put')).toBe(false)

    auth.refresh = () => grant('after-outage')
    await minutes(6)
    await user.click(screen.getByRole('button', { name: 'Save changes' }))

    await waitFor(() => expect(requests.find((request) => request.method === 'put'))
      .toMatchObject({ url: '/transactions/rules/3', token: 'after-outage' }))
    expect(JSON.parse(requests.find((request) => request.method === 'put')!.data as string).conditions[0].value)
      .toBe('Bakery')
    expect(replace).not.toHaveBeenCalled()
  })

  it('saves a transaction that was edited for 40 minutes, with an outage in between', async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime })
    open('/transactions')
    await user.click(await screen.findByRole('button', { name: /View transaction details/ }))
    await user.click(await screen.findByRole('button', { name: 'Edit transaction' }))
    const category = await screen.findByRole('combobox', { name: 'Transaction category' })
    await user.selectOptions(category, 'Food')

    await minutes(14)
    auth.refresh = () => 'no answer'
    await minutes(20)
    expect(category).toHaveValue('Food')
    auth.refresh = () => grant('after-outage')
    await minutes(6)
    expect(category).toHaveValue('Food')
    fireEvent.click(screen.getByRole('button', { name: /^Save/ }))

    await waitFor(() => expect(requests.find((request) => request.method === 'put')?.url).toBe('/transactions/7'))
    const put = requests.find((request) => request.method === 'put')!
    expect(put.token).toBe('after-outage')
    expect(JSON.parse(put.data as string)).toMatchObject({ category: 'Food' })
    expect(replace).not.toHaveBeenCalled()
  })
})
