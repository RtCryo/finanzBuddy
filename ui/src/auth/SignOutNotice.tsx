import { signOut } from './session'
import { useSession } from './useSession'

/** Says that signing out failed; the page and its input stay as they are. */
export function SignOutNotice() {
  const { signOut: progress } = useSession()
  if (progress !== 'failed') return null
  return (
    <div className="notice notice-error sign-out-notice" role="alert">
      <span>You are still signed in. Signing out did not succeed.</span>
      <button className="button button-secondary" type="button" onClick={() => void signOut()}>Try again</button>
    </div>
  )
}
