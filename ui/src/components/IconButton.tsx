import type { ComponentProps, ReactNode } from 'react'
import { Link } from 'react-router-dom'

type IconAction = { label: string; icon: ReactNode }

/** An icon-only action: the label is its tooltip and its accessible name; the target is 44 px. */
export function IconButton({ label, icon, className = '', ...rest }:
  Omit<ComponentProps<'button'>, 'children' | 'aria-label' | 'title'> & IconAction) {
  return <button type="button" {...rest} className={`icon-button ${className}`.trim()} aria-label={label} title={label}>{icon}</button>
}

/** The same for an action that leads to another page. */
export function IconLink({ label, icon, className = '', ...rest }:
  Omit<ComponentProps<typeof Link>, 'children' | 'aria-label' | 'title'> & IconAction) {
  return <Link {...rest} className={`icon-button ${className}`.trim()} aria-label={label} title={label}>{icon}</Link>
}
