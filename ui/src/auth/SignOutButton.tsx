import { IconButton } from '../components/IconButton'
import { SignOutIcon } from '../components/Icons'
import { signOut } from './session'
import { useSession } from './useSession'

export function SignOutButton() {
  const { signOut: progress } = useSession()
  return (
    <IconButton
      label="Sign out"
      icon={<SignOutIcon />}
      className="quiet"
      disabled={progress === 'pending'}
      onClick={() => void signOut()}
    />
  )
}
