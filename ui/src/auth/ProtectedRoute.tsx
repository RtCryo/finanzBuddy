import { useEffect } from 'react'
import { flushSync } from 'react-dom'
import { Outlet } from 'react-router-dom'
import { cover, restore, resume, retry, start } from './session'
import type { SessionState } from './session'
import { SessionScreen } from './SessionScreen'
import { useSession } from './useSession'

function screenFor(problem: SessionState['phase'] | SessionState['covered']) {
  if (problem === 'unavailable') {
    return <SessionScreen title="Sign-in is temporarily unavailable" text="We keep trying." onRetry={retry} />
  }
  if (problem === 'error') {
    return <SessionScreen title="Signing in did not work" text="Your sign-in could not be checked." onRetry={retry} />
  }
  return <SessionScreen title="Signing you in…" />
}

/** Shows nothing of the user before authBuddy has confirmed the sign-in. */
export function ProtectedRoute() {
  const { phase, covered } = useSession()

  useEffect(() => {
    start()
    const onVisibility = () => { if (document.visibilityState === 'visible') resume() }
    const onPageHide = (event: PageTransitionEvent) => { if (event.persisted) flushSync(cover) }
    const onPageShow = (event: PageTransitionEvent) => { if (event.persisted) restore() }
    document.addEventListener('visibilitychange', onVisibility)
    window.addEventListener('pagehide', onPageHide)
    window.addEventListener('pageshow', onPageShow)
    return () => {
      document.removeEventListener('visibilitychange', onVisibility)
      window.removeEventListener('pagehide', onPageHide)
      window.removeEventListener('pageshow', onPageShow)
    }
  }, [])

  if (phase !== 'open') return screenFor(phase)

  // The covered page stays mounted, so that its input survives the renewal.
  return (
    <>
      {covered && screenFor(covered)}
      <div hidden={Boolean(covered)}>
        <Outlet />
      </div>
    </>
  )
}
