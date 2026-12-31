/** Stand-ins for authBuddy (behind `fetch`) and the API Gateway (behind the Axios adapter). */
import { AxiosError } from 'axios'
import type { AxiosResponse, InternalAxiosRequestConfig } from 'axios'
import { vi } from 'vitest'
import { api } from '../api/client'

export type Answer = { status: number; body?: unknown } | 'no answer' | Promise<{ status: number; body?: unknown }>

export function grant(token: string, accountId = 'account-1', email = 'alex@example.com') {
  return { status: 200, body: { token, email, accountId, expiresInSeconds: 900 } }
}

export function fakeAuth() {
  let issued = 0
  const auth = {
    calls: [] as { path: string; init: RequestInit }[],
    /** Replace to script an answer; the default issues `token-1`, `token-2`, … */
    token: (): Answer => grant(`token-${++issued}`),
    refresh: (): Answer => grant(`token-${++issued}`),
    logout: (): Answer => ({ status: 204 }),
    count: (path: string) => auth.calls.filter((call) => call.path === path).length,
  }
  vi.stubGlobal('fetch', vi.fn(async (path: string, init: RequestInit) => {
    auth.calls.push({ path, init })
    const name = path.replace('/api/auth/', '') as 'token' | 'refresh' | 'logout'
    const answer = await auth[name]()
    if (answer === 'no answer') throw new TypeError('Failed to fetch')
    return new Response(answer.body === undefined ? null : JSON.stringify(answer.body), { status: answer.status })
  }))
  return auth
}

type Handler = (config: InternalAxiosRequestConfig) => { status: number; data?: unknown } | Promise<{ status: number; data?: unknown }>

export function fakeGateway(handler: Handler) {
  const requests: { method: string; url: string; token: string; data: unknown }[] = []
  api.defaults.adapter = async (config) => {
    requests.push({
      method: config.method ?? 'get',
      url: config.url ?? '',
      token: String(config.headers.Authorization ?? '').replace('Bearer ', ''),
      data: config.data,
    })
    const { status, data } = await handler(config)
    const response: AxiosResponse = { status, data, statusText: '', headers: {}, config }
    if (status >= 400) {
      throw new AxiosError(`Request failed with status code ${status}`, 'ERR_BAD_REQUEST', config, undefined, response)
    }
    return response
  }
  return requests
}
