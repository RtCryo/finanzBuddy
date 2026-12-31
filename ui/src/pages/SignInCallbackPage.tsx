import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { completeSignIn, signIn } from '../auth/session'
import { SessionScreen } from '../auth/SessionScreen'

/** `/auth/callback`: exchanges the code and opens the requested page in place of itself. */
export function SignInCallbackPage() {
  const navigate = useNavigate()
  const [failedPath, setFailedPath] = useState<string | null>(null)

  useEffect(() => {
    let shown = true
    void completeSignIn().then((result) => {
      if (!shown) return
      if (result.ok) navigate(result.returnPath, { replace: true })
      else setFailedPath(result.returnPath)
    })
    return () => { shown = false }
  }, [navigate])

  if (failedPath === null) return <SessionScreen title="Signing you in…" />

  return (
    <SessionScreen
      title="Signing in did not work"
      text="The sign-in could not be completed. Please start it again."
      onRetry={() => void signIn(failedPath)}
    />
  )
}
