import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { getErrorMessage } from '../api/errors'

/**
 * Loads one view of a list, that is one combination of page, sorting, and filters named by `view`.
 *
 * Until the requested view has loaded, the previous result stays and `isLoading` is true. When it
 * fails, that result is no longer shown, because old rows under a new page number would mislead.
 * Refreshing the view that is already shown is silent. `load` can answer null after it has requested
 * another view instead; `isCurrent` tells it whether its answer still counts.
 */
export function useListView<Result>(
  view: string,
  load: (isCurrent: () => boolean) => Promise<Result | null>,
  failureMessage: string,
) {
  const [loaded, setLoaded] = useState<Result | null>(null)
  const [shownView, setShownView] = useState<string | null>(null)
  const [failure, setFailure] = useState<{ view: string; message: string } | null>(null)
  const requestId = useRef(0)
  const error = failure?.view === view ? failure.message : ''

  const request = useCallback(async () => {
    const current = ++requestId.current
    try {
      const result = await load(() => current === requestId.current)
      if (current !== requestId.current || result === null) return
      setLoaded(result)
      setShownView(view)
      setFailure(null)
    } catch (requestError) {
      if (current !== requestId.current) return
      setFailure({ view, message: getErrorMessage(requestError, failureMessage) })
      setShownView((shown) => shown === view ? shown : null)
    }
  }, [failureMessage, load, view])

  useEffect(() => {
    const initialLoad = window.setTimeout(() => void request(), 0)
    return () => window.clearTimeout(initialLoad)
  }, [request])

  // A caller may hold on to `refresh` while the view changes, for example until an edit is saved.
  // It must then refresh the view of now; loading the earlier one would discard the awaited answer.
  const latestRequest = useRef(request)
  useLayoutEffect(() => { latestRequest.current = request }, [request])
  const refresh = useCallback(() => latestRequest.current(), [])

  const retry = useCallback(() => {
    setFailure(null)
    void refresh()
  }, [refresh])

  const update = useCallback((change: (result: Result) => Result) => {
    setLoaded((result) => result && change(result))
  }, [])

  return {
    /** The last result, also after a failure: its totals stay valid for the page controls. */
    loaded,
    /** The last result while its rows may be shown. */
    shown: shownView === null ? null : loaded,
    isCurrent: shownView === view,
    isLoading: shownView !== view && !error,
    error,
    refresh,
    retry,
    update,
  }
}
