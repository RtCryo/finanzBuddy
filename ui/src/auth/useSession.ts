import { useSyncExternalStore } from 'react'
import { getState, subscribe } from './session'

export function useSession() {
  return useSyncExternalStore(subscribe, getState)
}
