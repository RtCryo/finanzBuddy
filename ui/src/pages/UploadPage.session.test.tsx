/** Uploads and the end of a token (capability document-upload-ui). */
import { act, cleanup, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { api } from '../api/client'
import { browser } from '../auth/browser'
import * as session from '../auth/session'
import { fakeAuth, fakeGateway } from '../testing/backend'
import { UploadPage } from './UploadPage'

const originalAdapter = api.defaults.adapter
const created = { status: 201, data: { originalFilename: 'statement.csv', status: 'PENDING' } }

let auth: ReturnType<typeof fakeAuth>
let replace: ReturnType<typeof vi.spyOn>

beforeEach(async () => {
  vi.useFakeTimers({ shouldAdvanceTime: true })
  session.resetSession()
  sessionStorage.clear()
  window.history.replaceState(null, '', '/documents/upload')
  auth = fakeAuth()
  replace = vi.spyOn(browser, 'replace').mockImplementation(() => {})
  session.start()
  await vi.waitFor(() => expect(session.getState().phase).toBe('open'))
})

afterEach(() => {
  cleanup()
  session.resetSession()
  api.defaults.adapter = originalAdapter
  vi.useRealTimers()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

/** Lets `minutes` pass without the timer's renewal, as for a device that slept. */
function sleep(minutes: number) {
  vi.setSystemTime(Date.now() + minutes * 60_000)
}

async function upload() {
  const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime })
  render(<MemoryRouter><UploadPage /></MemoryRouter>)
  const file = new File(['a,b'], 'statement.csv', { type: 'text/csv' })
  await user.upload(screen.getByLabelText('Choose a CSV file'), file)
  await user.click(screen.getByRole('button', { name: 'Upload document' }))
}

const sentFiles = (requests: { data: unknown }[]) =>
  requests.map((request) => ((request.data as FormData).get('file') as File).name)

describe('UploadPage and the token', () => {
  it('sends with the current token while it lasts five more minutes', async () => {
    const requests = fakeGateway(() => created)
    sleep(9)

    await upload()

    expect(await screen.findByText('statement.csv uploaded successfully.')).toBeInTheDocument()
    expect(requests.map((request) => request.token)).toEqual(['token-1'])
    expect(auth.count('/api/auth/refresh')).toBe(1)
  })

  it('renews before sending when less is left', async () => {
    const requests = fakeGateway(() => created)
    sleep(11)

    await upload()

    await screen.findByText('statement.csv uploaded successfully.')
    expect(requests.map((request) => request.token)).toEqual(['token-2'])
  })

  it('sends the same file once more when the token expired during the upload', async () => {
    let documents = 0
    let refuse!: () => void
    const slowBody = new Promise<void>((resolve) => { refuse = resolve })
    const requests = fakeGateway(async (config) => {
      if (config.headers.Authorization === 'Bearer token-1') {
        await slowBody
        return { status: 401 }
      }
      documents += 1
      return created
    })

    await upload()
    // The body takes longer than the token is valid; the page renews meanwhile.
    await act(() => vi.advanceTimersByTimeAsync(16 * 60_000))
    await act(async () => refuse())

    expect(await screen.findByText('statement.csv uploaded successfully.')).toBeInTheDocument()
    expect(sentFiles(requests)).toEqual(['statement.csv', 'statement.csv'])
    expect(requests.map((request) => request.token)).toEqual(['token-1', 'token-2'])
    expect(documents).toBe(1)
  })

  it('never sends a file more than twice', async () => {
    const requests = fakeGateway(() => ({ status: 401 }))

    await upload()

    expect(await screen.findByRole('alert')).toHaveTextContent('401')
    expect(requests).toHaveLength(2)
    expect(screen.getByText('statement.csv')).toBeInTheDocument()
  })

  it('sends nothing when the renewal is refused, and returns to the upload page', async () => {
    const requests = fakeGateway(() => created)
    auth.refresh = () => ({ status: 401 })
    sleep(11)

    await upload()

    await waitFor(() => expect(replace).toHaveBeenCalledOnce())
    expect(requests).toHaveLength(0)
    expect(JSON.parse(sessionStorage.getItem(session.SIGN_IN_KEY)!).returnPath).toBe('/documents/upload')
  })
})
