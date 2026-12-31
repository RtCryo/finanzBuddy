import axios, { AxiosError } from 'axios'
import { renewAfterRefusal, SessionError, tokenFor } from '../auth/session'

declare module 'axios' {
  interface AxiosRequestConfig {
    /** How long the token has to stay valid when the request starts. */
    minValidityMs?: number
  }
  interface InternalAxiosRequestConfig {
    sentToken?: string
    repeated?: boolean
  }
}

export const api = axios.create({
  baseURL: '/api',
  headers: {
    Accept: 'application/json',
  },
})

/** Pages read messages from Axios errors, so a missing token is reported as one. */
function asRequestError(error: unknown) {
  return error instanceof SessionError ? new AxiosError(error.message, 'ERR_SESSION') : error
}

api.interceptors.request.use(async (config) => {
  try {
    const token = await tokenFor(config.minValidityMs)
    config.headers.Authorization = `Bearer ${token}`
    config.sentToken = token
  } catch (error) {
    throw asRequestError(error)
  }
  return config
})

// The gateway refuses a token before it processes anything, so a request can be repeated safely.
// It is repeated once; a second 401 is an error like any other, which keeps a loop impossible.
api.interceptors.response.use(
  (response) => response,
  async (error: unknown) => {
    if (axios.isAxiosError(error) && error.response?.status === 401) {
      const config = error.config
      if (config?.sentToken && !config.repeated) {
        config.repeated = true
        try {
          await renewAfterRefusal(config.sentToken)
        } catch (renewalError) {
          throw asRequestError(renewalError)
        }
        return api.request(config)
      }
    }
    throw error
  },
)
