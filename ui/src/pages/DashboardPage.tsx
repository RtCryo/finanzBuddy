import { useCallback, useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { getDashboard } from '../api/dashboard'
import { getErrorMessage } from '../api/errors'
import { AppShell } from '../components/AppShell'
import { ErrorNotice } from '../components/ErrorNotice'
import { CategoriesIcon, CheckIcon, ClockIcon, DocumentIcon, TransactionsIcon, UsersIcon } from '../components/Icons'
import { MetricCard } from '../components/MetricCard'
import type { MetricTone } from '../components/MetricCard'
import { PageHeading } from '../components/PageHeading'
import type { DashboardMetrics } from '../types/dashboard'

const metricCards: { key: keyof DashboardMetrics; label: string; icon: ReactNode; tone: MetricTone }[] = [
  { key: 'totalDocuments', label: 'Total documents', icon: <DocumentIcon />, tone: 'accent' },
  { key: 'processedDocuments', label: 'Processed documents', icon: <CheckIcon />, tone: 'success' },
  { key: 'inProgressDocuments', label: 'Documents in progress', icon: <ClockIcon />, tone: 'amber' },
  { key: 'savedTransactions', label: 'Saved transactions', icon: <TransactionsIcon />, tone: 'blue' },
  { key: 'uniqueCategories', label: 'Unique categories', icon: <CategoriesIcon />, tone: 'purple' },
  { key: 'uniqueCounterparties', label: 'Unique counterparties', icon: <UsersIcon />, tone: 'teal' },
]

export function DashboardPage() {
  const [metrics, setMetrics] = useState<DashboardMetrics | null>(null)
  const [error, setError] = useState('')
  const [isLoading, setIsLoading] = useState(true)
  const requestId = useRef(0)

  const refresh = useCallback(async () => {
    const current = ++requestId.current
    try {
      const result = await getDashboard()
      if (current !== requestId.current) return
      setMetrics(result)
      setError('')
    } catch (requestError) {
      if (current !== requestId.current) return
      setError(getErrorMessage(requestError, 'We could not load your dashboard.'))
    } finally {
      if (current === requestId.current) setIsLoading(false)
    }
  }, [])

  useEffect(() => {
    const initialLoad = window.setTimeout(() => void refresh(), 0)
    const interval = window.setInterval(() => void refresh(), 5000)
    return () => {
      window.clearTimeout(initialLoad)
      window.clearInterval(interval)
      requestId.current += 1
    }
  }, [refresh])

  function retry() {
    setError('')
    setIsLoading(metrics === null)
    void refresh()
  }

  return (
    <AppShell>
      <PageHeading title="Dashboard" />

      {error && <ErrorNotice message={error} onRetry={retry} />}
      {isLoading && <div className="list-state" role="status">Loading your dashboard…</div>}
      {metrics && (
        <section className="summary-grid" aria-label="Dashboard summary">
          {metricCards.map(({ key, label, icon, tone }) => (
            <MetricCard key={key} label={label} value={metrics[key]} icon={icon} tone={tone} />
          ))}
        </section>
      )}
      <p className="polling-note" aria-live="polite">Dashboard metrics refresh automatically every 5 seconds.</p>
    </AppShell>
  )
}
