import type { ReactNode } from 'react'

/** The page's only h1 and, where there is one, its main action. */
export function PageHeading({ title, action }: { title: string; action?: ReactNode }) {
  return (
    <div className="page-heading">
      <h1>{title}</h1>
      {action}
    </div>
  )
}
