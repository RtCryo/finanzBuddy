import type { ReactNode } from 'react'
import { IconButton } from './IconButton'
import { NextIcon, PreviousIcon } from './Icons'

/**
 * Previous and next as one segmented control, with what stands between them.
 * An end that leads nowhere stays in place and is disabled.
 */
export function Stepper({
  label, previousLabel, nextLabel, onPrevious, onNext, previousDisabled = false, nextDisabled = false, children,
}: {
  label: string
  previousLabel: string
  nextLabel: string
  onPrevious: () => void
  onNext: () => void
  previousDisabled?: boolean
  nextDisabled?: boolean
  children?: ReactNode
}) {
  return (
    <div className="stepper" role="group" aria-label={label}>
      <IconButton label={previousLabel} icon={<PreviousIcon />} onClick={onPrevious} disabled={previousDisabled} />
      {children}
      <IconButton label={nextLabel} icon={<NextIcon />} onClick={onNext} disabled={nextDisabled} />
    </div>
  )
}
