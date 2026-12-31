import type { ReactNode } from 'react'

export type MetricTone = 'accent' | 'success' | 'amber' | 'blue' | 'purple' | 'teal'

/** One number with its label. The icon and its tone are decorative; an unknown value is a dash, never zero. */
export function MetricCard({ label, value, icon, tone }: {
  label: string
  value: number | undefined
  icon: ReactNode
  tone: MetricTone
}) {
  return (
    <div className="surface summary-card">
      <span>{label}</span>
      <strong>{value ?? '—'}</strong>
      <span className={`summary-icon summary-icon-${tone}`} aria-hidden="true">{icon}</span>
    </div>
  )
}
