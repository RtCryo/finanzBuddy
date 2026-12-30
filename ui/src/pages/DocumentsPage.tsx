import { useCallback, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { getDocuments } from '../api/documents'
import type { DocumentPage } from '../api/documents'
import { getErrorMessage } from '../api/errors'
import { AppShell } from '../components/AppShell'
import { DocumentStatusBadge } from '../components/DocumentStatusBadge'
import { ErrorNotice } from '../components/ErrorNotice'
import { CheckIcon, ClockIcon, DocumentIcon, PlusIcon, SearchIcon } from '../components/Icons'
import { MetricCard } from '../components/MetricCard'
import { PageHeading } from '../components/PageHeading'
import { Stepper } from '../components/Stepper'
import { formatDeduplicationSummary, formatInstant } from '../format'
import type { DocumentStatus } from '../types/document'

const statusLabels: Record<DocumentStatus, string> = {
  PENDING: 'Pending',
  PROCESSING: 'Processing',
  PROCESSED: 'Processed',
  FAILED: 'Failed',
}

export function DocumentsPage() {
  const [page, setPage] = useState(0)
  const [search, setSearch] = useState('')
  const [appliedSearch, setAppliedSearch] = useState('')
  // The last loaded page stays for its totals; its rows belong to `rowsView`.
  const [loaded, setLoaded] = useState<DocumentPage | null>(null)
  const [rowsView, setRowsView] = useState<string | null>(null)
  const [failure, setFailure] = useState<{ view: string; message: string } | null>(null)
  const requestId = useRef(0)
  const searchTimer = useRef<number | null>(null)

  // Page and search that the user asked for. While neither its rows nor its error is there, it is loading.
  const view = JSON.stringify([page, appliedSearch])
  const error = failure?.view === view ? failure.message : ''
  const isLoading = rowsView !== view && !error
  const isLoadingRef = useRef(isLoading)
  const documents = rowsView === null ? [] : loaded?.content ?? []
  const totalPages = loaded?.totalPages ?? 0

  const refresh = useCallback(async () => {
    const current = ++requestId.current
    try {
      const result = await getDocuments(page, appliedSearch)
      if (current !== requestId.current) return
      setLoaded(result)
      setRowsView(view)
      setFailure(null)
    } catch (requestError) {
      if (current !== requestId.current) return
      setFailure({ view, message: getErrorMessage(requestError, 'We could not load your documents.') })
      // Rows of another page would mislead under this page number.
      setRowsView((shown) => shown === view ? shown : null)
    }
  }, [appliedSearch, page, view])

  useEffect(() => {
    isLoadingRef.current = isLoading
  }, [isLoading])

  useEffect(() => {
    const initialLoad = window.setTimeout(() => void refresh(), 0)
    const interval = window.setInterval(() => {
      // A poll must not discard the answer that the user is waiting for.
      if (!isLoadingRef.current) void refresh()
    }, 5000)
    return () => {
      window.clearTimeout(initialLoad)
      window.clearInterval(interval)
    }
  }, [refresh])

  function retry() {
    setFailure(null)
    void refresh()
  }

  useEffect(() => () => {
    if (searchTimer.current) window.clearTimeout(searchTimer.current)
  }, [])

  function updateSearch(value: string) {
    setSearch(value)
    if (searchTimer.current) window.clearTimeout(searchTimer.current)
    searchTimer.current = window.setTimeout(() => {
      setAppliedSearch(value.trim())
      setPage(0)
    }, 300)
  }

  return (
    <AppShell>
      <PageHeading
        title="Your documents"
        action={<Link className="button button-primary" to="/documents/upload"><PlusIcon /> Upload document</Link>}
      />

      <section className="summary-grid" aria-label="Document summary">
        <MetricCard label="Total documents" value={loaded?.totalDocuments} icon={<DocumentIcon />} tone="accent" />
        <MetricCard label="Processed" value={loaded?.processedCount} icon={<CheckIcon />} tone="success" />
        <MetricCard label="In progress" value={loaded?.inProgressCount} icon={<ClockIcon />} tone="amber" />
      </section>

      <section className="surface documents-card" aria-labelledby="documents-heading">
        <div className="documents-toolbar">
          <div>
            <h2 id="documents-heading">All documents</h2>
            <p className="list-count">
              {isLoading && documents.length > 0
                ? <span role="status">Loading your documents…</span>
                : loaded && rowsView === view && `${loaded.totalElements} ${loaded.totalElements === 1 ? 'file' : 'files'}`}
            </p>
          </div>
          <label className="field field-inset search-field">
            <SearchIcon />
            <span className="visually-hidden">Search documents</span>
            <input value={search} onChange={(event) => updateSearch(event.target.value)} placeholder="Search documents" />
          </label>
        </div>

        {error && <ErrorNotice className="list-notice" message={error} onRetry={retry} />}
        {documents.length > 0 ? (
          <div className="document-table-wrap">
            <div className={isLoading ? 'rows-loading' : undefined} role="table" aria-label="Your uploaded documents" aria-busy={isLoading}>
              <div className="document-table-header" role="row">
                <span role="columnheader">Name</span>
                <span role="columnheader">Type</span>
                <span role="columnheader">Date uploaded</span>
                <span role="columnheader">Status</span>
              </div>
              {documents.map((document) => (
                <Link
                  className="document-row"
                  key={document.id}
                  to={`/documents/${document.id}`}
                  role="row"
                  aria-label={`Open ${document.originalFilename}, ${statusLabels[document.status]}`}
                  aria-disabled={isLoading || undefined}
                  onClick={(event) => { if (isLoading) event.preventDefault() }}
                >
                  <span className="document-name" role="cell">
                    <span className="document-file-icon" aria-hidden="true"><DocumentIcon /></span>
                    <span><strong title={document.originalFilename}>{document.originalFilename}</strong><small>Document ID {document.id}</small>{formatDeduplicationSummary(document) && <small>{formatDeduplicationSummary(document)}</small>}</span>
                  </span>
                  <span role="cell"><span className="type-chip">{document.type}</span></span>
                  <span role="cell">{formatInstant(document.createdAt)}</span>
                  <span role="cell"><DocumentStatusBadge status={document.status} /></span>
                </Link>
              ))}
            </div>
          </div>
        ) : isLoading ? (
          <div className="list-state" role="status">Loading your documents…</div>
        ) : error ? null : (
          <div className="list-state empty-list">
            <span className="empty-icon" aria-hidden="true"><DocumentIcon size={24} /></span>
            <strong>{appliedSearch ? 'No matching documents' : 'No documents yet'}</strong>
            <span>{appliedSearch ? 'Try a different filename.' : 'Upload your first financial document to see it here.'}</span>
            {!appliedSearch && <Link className="button button-primary" to="/documents/upload">Upload document</Link>}
          </div>
        )}
        {totalPages > 1 && (
          <div className="pager">
            <Stepper
              label="Document pages"
              previousLabel="Previous page"
              nextLabel="Next page"
              onPrevious={() => setPage((current) => current - 1)}
              onNext={() => setPage((current) => current + 1)}
              previousDisabled={page === 0}
              nextDisabled={page + 1 >= totalPages}
            >
              {/* As wide as the longest text, so previous stays in place too. */}
              <span className="stepper-text" style={{ minWidth: `${`Page ${totalPages} of ${totalPages}`.length + 2}ch` }}>
                Page {page + 1} of {totalPages}
              </span>
            </Stepper>
          </div>
        )}
      </section>
      <p className="polling-note">Document statuses refresh automatically every 5 seconds.</p>
    </AppShell>
  )
}
