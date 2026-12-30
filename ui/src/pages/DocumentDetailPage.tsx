import { useCallback, useEffect, useRef, useState } from 'react'
import { useParams } from 'react-router-dom'
import { getDocument, getDocumentTransactions } from '../api/documents'
import { getErrorMessage } from '../api/errors'
import { api } from '../api/client'
import { AppShell } from '../components/AppShell'
import { DocumentStatusBadge } from '../components/DocumentStatusBadge'
import { ErrorNotice } from '../components/ErrorNotice'
import { IconButton, IconLink } from '../components/IconButton'
import { AlertIcon, BackIcon, ClockIcon, DownloadIcon } from '../components/Icons'
import { TransactionDetailsDialog } from '../components/TransactionDetailsDialog'
import {
  formatDateOnly,
  formatDeduplicationSummary,
  formatInstant,
  formatTransactionCategory,
  formatTransactionText,
  normalizeTransactionText,
  transactionAmountTone,
} from '../format'
import type { DocumentRecord } from '../types/document'
import type { TransactionRecord } from '../types/transaction'

export function DocumentDetailPage() {
  const { id = '' } = useParams()
  const [document, setDocument] = useState<DocumentRecord | null>(null)
  const [transactions, setTransactions] = useState<TransactionRecord[]>([])
  const [error, setError] = useState('')
  const [transactionsError, setTransactionsError] = useState('')
  const [selectedTransaction, setSelectedTransaction] = useState<TransactionRecord | null>(null)
  const transactionOpenerRef = useRef<HTMLElement | null>(null)
  const [downloadError, setDownloadError] = useState('')
  const [loadedId, setLoadedId] = useState<string | null>(null)
  const [areTransactionsLoading, setAreTransactionsLoading] = useState(false)
  const [isDownloading, setIsDownloading] = useState(false)
  const requestId = useRef(0)
  const isLoading = loadedId !== id
  const shownDocument = isLoading || error ? null : document
  const deduplicationSummary = document ? formatDeduplicationSummary(document) : null
  const allDuplicates = document?.status === 'PROCESSED' && document.savedTransactions === 0 && (document.skippedDuplicates ?? 0) > 0
  const isOpen = document?.status === 'PENDING' || document?.status === 'PROCESSING'

  const load = useCallback(async () => {
    const current = ++requestId.current

    try {
      const result = await getDocument(id)
      if (current !== requestId.current) return
      setDocument(result)
      setError('')

      if (result.status !== 'PROCESSED') {
        setTransactions([])
        setTransactionsError('')
        setAreTransactionsLoading(false)
        return
      }

      setAreTransactionsLoading(true)
      try {
        const rows = await getDocumentTransactions(id)
        if (current !== requestId.current) return
        setTransactions(rows)
        setTransactionsError('')
      } catch (requestError) {
        if (current !== requestId.current) return
        setTransactionsError(getErrorMessage(requestError, 'We could not load this document’s transactions.'))
      } finally {
        if (current === requestId.current) setAreTransactionsLoading(false)
      }
    } catch (requestError) {
      if (current !== requestId.current) return
      setError(getErrorMessage(requestError, 'We could not load this document.'))
    } finally {
      if (current === requestId.current) {
        setLoadedId(id)
      }
    }
  }, [id])

  useEffect(() => {
    const initialLoad = window.setTimeout(() => void load(), 0)
    return () => window.clearTimeout(initialLoad)
  }, [load])

  useEffect(() => {
    if (!isOpen) return
    const interval = window.setInterval(() => void load(), 5000)
    return () => window.clearInterval(interval)
  }, [isOpen, load])

  function retry() {
    setLoadedId(null)
    void load()
  }

  async function downloadOriginalFile() {
    if (!document) return
    setDownloadError('')
    setIsDownloading(true)

    try {
      const response = await api.get<Blob>(`/documents/${encodeURIComponent(id)}/download`, {
        responseType: 'blob',
        headers: {
          Accept: 'application/octet-stream, application/problem+json, application/json',
        },
      })
      const disposition = response.headers['content-disposition'] as string | undefined
      const encodedFilename = disposition?.match(/filename\*=UTF-8''([^;]+)/i)?.[1]
      const quotedFilename = disposition?.match(/filename="?([^";]+)"?/i)?.[1]
      const filename = encodedFilename
        ? decodeURIComponent(encodedFilename)
        : quotedFilename ?? document.originalFilename
      const objectUrl = URL.createObjectURL(response.data)
      const anchor = window.document.createElement('a')
      anchor.href = objectUrl
      anchor.download = filename
      window.document.body.appendChild(anchor)
      anchor.click()
      anchor.remove()
      window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1000)
    } catch (requestError) {
      const responseData = (requestError as { response?: { data?: unknown } }).response?.data
      if (responseData instanceof Blob) {
        try {
          const payload = JSON.parse(await responseData.text()) as { detail?: string; message?: string }
          setDownloadError(payload.detail ?? payload.message ?? 'The original file could not be downloaded.')
        } catch {
          setDownloadError('The original file could not be downloaded.')
        }
      } else {
        setDownloadError(getErrorMessage(requestError, 'The original file could not be downloaded.'))
      }
    } finally {
      setIsDownloading(false)
    }
  }

  function handleTransactionSaved(updated: TransactionRecord) {
    setSelectedTransaction((current) => current?.id === updated.id ? updated : current)
    setTransactions((current) => current.map((transaction) => transaction.id === updated.id ? updated : transaction))
    void getDocumentTransactions(id)
      .then((rows) => {
        setTransactions(rows)
        setTransactionsError('')
      })
      .catch((requestError) => {
        setTransactionsError(getErrorMessage(requestError, 'We could not refresh this document’s transactions.'))
      })
  }

  return (
    <AppShell>
      <div className="detail-heading">
        <IconLink label="Back to documents" icon={<BackIcon />} to="/documents" className="quiet" />
        <div className="detail-title">
          <div>
            <h1>{shownDocument?.originalFilename ?? 'Document details'}</h1>
            {shownDocument && <DocumentStatusBadge status={shownDocument.status} />}
          </div>
          {shownDocument && (
            <p>Uploaded {formatInstant(shownDocument.createdAt)} · {shownDocument.type} · Document ID {shownDocument.id}</p>
          )}
        </div>
        {shownDocument && (
          <IconButton
            label={`Download original file ${shownDocument.originalFilename}`}
            icon={<DownloadIcon />}
            onClick={() => void downloadOriginalFile()}
            disabled={isDownloading}
          />
        )}
      </div>
      {isLoading ? (
        <div className="detail-state" role="status">Loading document…</div>
      ) : error ? (
        <ErrorNotice message={error} onRetry={retry} />
      ) : document ? (
        <>
          {downloadError && <div className="notice notice-error" role="alert">{downloadError}</div>}
          <section className="surface detail-information" aria-labelledby="file-information-heading">
            <h2 id="file-information-heading">File information</h2>
            <dl>
              <div><dt>File name</dt><dd>{document.originalFilename}</dd></div>
              <div><dt>Document type</dt><dd>{document.type}</dd></div>
              <div><dt>Uploaded</dt><dd>{formatInstant(document.createdAt)}</dd></div>
              {deduplicationSummary && <div><dt>Import result</dt><dd>{deduplicationSummary}</dd></div>}
            </dl>
          </section>
          {document.status === 'PENDING' || document.status === 'PROCESSING' ? (
            <section className="surface processing-panel" aria-live="polite">
              <span className="processing-symbol" aria-hidden="true"><ClockIcon size={32} /></span>
              <h2>{document.status === 'PENDING' ? 'Your document is queued for processing' : 'Your document is being processed'}</h2>
              <p>We’re extracting transactions from this file. Status refreshes automatically every 5 seconds.</p>
            </section>
          ) : document.status === 'FAILED' ? (
            <section className="surface failed-panel" aria-labelledby="failed-title">
              <div className="failed-panel-heading">
                <span className="failed-symbol" aria-hidden="true"><AlertIcon size={24} /></span>
                <div>
                  <h2 id="failed-title">We couldn’t process this document</h2>
                  <p>Check the file and try uploading it again.</p>
                </div>
              </div>
              <div className="error-details">
                <strong>Error details</strong>
                <p>{document.errorMessage || 'No additional error details were provided.'}</p>
              </div>
            </section>
          ) : (
            <section className="surface transactions-card" aria-labelledby="transactions-title">
              <div className="transactions-heading">
                <h2 id="transactions-title">Transactions</h2>
                <p>Normalized data extracted from this document</p>
              </div>
              {transactionsError && <ErrorNotice className="list-notice" message={transactionsError} onRetry={() => void load()} />}
              {areTransactionsLoading ? (
                <div className="detail-state" role="status">Loading transactions…</div>
              ) : transactions.length === 0 ? (
                transactionsError ? null : allDuplicates ? (
                  <div className="transactions-empty" role="status">
                    All transactions in this file were already imported, so none were added. {document.skippedDuplicates} {document.skippedDuplicates === 1 ? 'duplicate' : 'duplicates'} skipped.
                  </div>
                ) : (
                  <div className="transactions-empty" role="status">No transactions are available for this document yet.</div>
                )
              ) : (
                <div className="transaction-table-wrap">
                  <div className="transaction-table" role="table" aria-label="Document transactions">
                    <div className="transaction-row transaction-header" role="row">
                      <span role="columnheader">Booking date</span>
                      <span role="columnheader">Value date</span>
                      <span role="columnheader">Amount</span>
                      <span role="columnheader">Currency</span>
                      <span role="columnheader">Counterparty</span>
                      <span role="columnheader">Description</span>
                      <span role="columnheader">Category</span>
                    </div>
                    {transactions.map((transaction) => (
                      <div
                        className={`transaction-row${selectedTransaction?.id === transaction.id ? ' transaction-row-selected' : ''}`}
                        role="row"
                        key={transaction.id}
                        onClick={(event) => {
                          const opener = event.currentTarget.querySelector<HTMLButtonElement>('.transaction-row-action')
                          if (!opener) return
                          transactionOpenerRef.current = opener
                          setSelectedTransaction(transaction)
                        }}
                      >
                        <span className="transaction-action-cell" role="cell">
                          <button
                            className="transaction-row-action"
                            type="button"
                            aria-label={`View transaction details: ${normalizeTransactionText(transaction.description) || normalizeTransactionText(transaction.counterparty) || 'transaction'}`}
                          />
                          {formatDateOnly(transaction.bookingDate)}
                        </span>
                        <span role="cell">{formatDateOnly(transaction.valueDate)}</span>
                        <span className={`transaction-amount ${transactionAmountTone(transaction.amount)}`} role="cell">{formatAmount(transaction.amount)}</span>
                        <span role="cell">{transaction.currency || '—'}</span>
                        <span role="cell">{formatTransactionText(transaction.counterparty)}</span>
                        <span role="cell">{formatTransactionText(transaction.description)}</span>
                        <span role="cell"><span className="category-chip">{formatTransactionCategory(transaction.category)}</span></span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </section>
          )}
        </>
      ) : null}
      <TransactionDetailsDialog
        transaction={selectedTransaction}
        openerRef={transactionOpenerRef}
        onClose={() => setSelectedTransaction(null)}
        onSaved={handleTransactionSaved}
      />
    </AppShell>
  )
}

function formatAmount(amount: number | string | null) {
  if (amount === null || amount === '') return '—'
  const value = Number(amount)
  if (!Number.isFinite(value)) return `${amount}`
  return new Intl.NumberFormat('en-US', { maximumFractionDigits: 4 }).format(value)
}
