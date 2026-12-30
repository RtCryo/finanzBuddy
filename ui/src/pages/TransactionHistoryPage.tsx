import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { getTransactionHistory, getTransactionTags, UNCATEGORIZED_CATEGORY } from '../api/transactions'
import { HistoryTagFilter } from '../components/HistoryTagFilter'
import type { TransactionTag } from '../types/transaction'
import { getErrorMessage } from '../api/errors'
import { AppShell } from '../components/AppShell'
import { ErrorNotice } from '../components/ErrorNotice'
import { SearchIcon, SortAscendingIcon, SortDescendingIcon, SortIcon, TransactionsIcon } from '../components/Icons'
import { PageHeading } from '../components/PageHeading'
import { Stepper } from '../components/Stepper'
import { TransactionDetailsDialog } from '../components/TransactionDetailsDialog'
import { formatDateOnly, formatTransactionCategory, formatTransactionText, normalizeTransactionText, transactionAmountTone } from '../format'
import type {
  TransactionHistorySortDirection,
  TransactionHistorySortField,
  TransactionRecord,
} from '../types/transaction'
import { useListView } from './useListView'

const PAGE_SIZE = 20

type PaginationItem = number | 'left-ellipsis' | 'right-ellipsis'

export function TransactionHistoryPage() {
  const [tagChoices, setTagChoices] = useState<TransactionTag[]>([])
  const [selectedTags, setSelectedTags] = useState<TransactionTag[]>([])
  const [tagMode, setTagMode] = useState<'AND' | 'OR'>('AND')
  const [tagError, setTagError] = useState('')
  const [page, setPage] = useState(0)
  const [query, setQuery] = useState('')
  const [appliedQuery, setAppliedQuery] = useState('')
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [category, setCategory] = useState('')
  const [sortField, setSortField] = useState<TransactionHistorySortField>('valueDate')
  const [sortDirection, setSortDirection] = useState<TransactionHistorySortDirection>('DESC')
  const [selectedTransaction, setSelectedTransaction] = useState<TransactionRecord | null>(null)
  const transactionOpenerRef = useRef<HTMLElement | null>(null)

  const load = useCallback(async (isCurrent: () => boolean) => {
    const result = await getTransactionHistory({
      page,
      size: PAGE_SIZE,
      ...(appliedQuery ? { query: appliedQuery } : {}),
      ...(from ? { from } : {}),
      ...(to ? { to } : {}),
      ...(category ? { category } : {}),
      ...(selectedTags.length ? { tagIds: selectedTags.map(tag => tag.id) } : {}),
      tagMode,
      sortField,
      sortDirection,
    })
    if (page > 0 && page >= result.totalPages) {
      if (isCurrent()) setPage(Math.max(0, result.totalPages - 1))
      return null
    }
    return { ...result, page }
  }, [appliedQuery, category, from, page, sortDirection, sortField, to, selectedTags, tagMode])

  const { loaded, shown, isCurrent, isLoading, error, refresh, retry, update } = useListView(
    JSON.stringify([
      page, appliedQuery, from, to, category, selectedTags.map(tag => tag.id), tagMode, sortField, sortDirection,
    ]),
    load,
    'We could not load your transaction history.',
  )

  const loadTags = useCallback(async () => {
    try { setTagChoices(await getTransactionTags()); setTagError('') }
    catch (error) { setTagError(getErrorMessage(error, 'We could not load tag choices.')) }
  }, [])

  useEffect(() => {
    const initialLoad = window.setTimeout(() => void loadTags(), 0)
    return () => window.clearTimeout(initialLoad)
  }, [loadTags])

  useEffect(() => {
    const timer = window.setTimeout(() => {
      const nextQuery = query.trim()
      if (nextQuery !== appliedQuery) {
        setAppliedQuery(nextQuery)
        setPage(0)
      }
    }, 300)
    return () => window.clearTimeout(timer)
  }, [appliedQuery, query])

  function clearFilters() {
    setQuery('')
    setAppliedQuery('')
    setFrom('')
    setTo('')
    setCategory('')
    setSelectedTags([])
    setTagMode('AND')
    setPage(0)
  }

  function changeSort(field: TransactionHistorySortField) {
    if (field === sortField) {
      setSortDirection((current) => current === 'ASC' ? 'DESC' : 'ASC')
    } else {
      setSortField(field)
      setSortDirection('ASC')
    }
    setPage(0)
  }

  function changeFrom(value: string) {
    if (value === from) return
    setFrom(value)
    setPage(0)
  }

  function changeTo(value: string) {
    if (value === to) return
    setTo(value)
    setPage(0)
  }

  function changeCategory(value: string) {
    if (value === category) return
    setCategory(value)
    setPage(0)
  }

  function handleTransactionSaved(updated: TransactionRecord) {
    setSelectedTransaction((current) => current?.id === updated.id ? updated : current)
    update((result) => ({
      ...result,
      content: result.content.map((transaction) => transaction.id === updated.id ? updated : transaction),
    }))
    // Refresh the current page and category choices without resetting pagination or filters.
    void refresh()
    void loadTags()
  }

  const hasFilters = Boolean(query || from || to || category || selectedTags.length || tagMode !== 'AND')
  const transactions = shown?.content ?? []
  const totalElements = loaded?.totalElements ?? 0
  const totalPages = loaded?.totalPages ?? 0

  return (
    <AppShell>
      <PageHeading title="Transaction history" />

      <section className="surface transactions-card history-card" aria-labelledby="history-transactions-heading">
        <div className="documents-toolbar history-toolbar">
          <div className="history-title-row">
            <div>
              <h2 id="history-transactions-heading">All transactions</h2>
              <p className="list-count">
                {isLoading && transactions.length > 0
                  ? <span role="status">Loading transactions…</span>
                  : loaded && isCurrent && `${totalElements} ${totalElements === 1 ? 'transaction' : 'transactions'}`}
              </p>
            </div>
            <button className="button button-secondary" type="button" onClick={clearFilters} disabled={!hasFilters}>
              Clear filters
            </button>
          </div>
          <div className="history-filters" role="group" aria-label="Transaction filters">
            <label className="field field-inset">
              <SearchIcon />
              <span className="visually-hidden">Search description or counterparty</span>
              <input
                aria-label="Search description or counterparty"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search transactions"
              />
            </label>
            <label className="field field-inset">
              <span className="field-prefix">From</span>
              <input aria-label="Value date from" type="date" value={from} onChange={(event) => changeFrom(event.target.value)} />
            </label>
            <label className="field field-inset">
              <span className="field-prefix">To</span>
              <input aria-label="Value date to" type="date" value={to} onChange={(event) => changeTo(event.target.value)} />
            </label>
            <label className="field">
              <span className="visually-hidden">Filter by category</span>
              <select aria-label="Filter by category" value={category} onChange={(event) => changeCategory(event.target.value)}>
                <option value="">All categories</option>
                {loaded?.categories.map((value) => <option key={value} value={value}>{value}</option>)}
                {loaded?.hasUncategorized && <option value={UNCATEGORIZED_CATEGORY}>Uncategorized</option>}
              </select>
            </label>
            <HistoryTagFilter choices={tagChoices} selected={selectedTags} mode={tagMode} error={tagError}
              onRetry={() => void loadTags()}
              onSelectionChange={tags => { setSelectedTags(tags); setPage(0) }}
              onModeChange={mode => { setTagMode(mode); setPage(0) }} />
          </div>
        </div>

        {error && <ErrorNotice className="list-notice" message={error} onRetry={retry} />}
        {transactions.length > 0 ? (
          <div className="transaction-table-wrap">
            <div
              className={`transaction-table history-transaction-table${isLoading ? ' rows-loading' : ''}`}
              role="table"
              aria-label="Transaction history"
              aria-busy={isLoading}
            >
              <div className="transaction-row transaction-header" role="row">
                <SortHeader field="valueDate" label="Value date" activeField={sortField} direction={sortDirection} onSort={changeSort} />
                <SortHeader field="amount" label="Amount" activeField={sortField} direction={sortDirection} onSort={changeSort} />
                <SortHeader field="currency" label="Currency" activeField={sortField} direction={sortDirection} onSort={changeSort} />
                <SortHeader field="counterparty" label="Counterparty" activeField={sortField} direction={sortDirection} onSort={changeSort} />
                <SortHeader field="description" label="Description" activeField={sortField} direction={sortDirection} onSort={changeSort} />
                <SortHeader field="category" label="Category" activeField={sortField} direction={sortDirection} onSort={changeSort} />
              </div>
              {transactions.map((transaction) => (
                <HistoryRow
                  key={transaction.id}
                  transaction={transaction}
                  isSelected={selectedTransaction?.id === transaction.id}
                  isDisabled={isLoading}
                  onSelect={(selected, opener) => {
                    transactionOpenerRef.current = opener
                    setSelectedTransaction(selected)
                  }}
                />
              ))}
            </div>
          </div>
        ) : isLoading ? (
          <div className="list-state" role="status">Loading transactions…</div>
        ) : error ? null : (
          <div className="list-state empty-list" role="status">
            <span className="empty-icon" aria-hidden="true"><TransactionsIcon size={24} /></span>
            <strong>{hasFilters ? 'No matching transactions' : 'No transactions available'}</strong>
            <span>{hasFilters ? 'Try changing or clearing your filters.' : 'Transactions from processed statements will appear here.'}</span>
            {hasFilters && <button className="button button-secondary" type="button" onClick={clearFilters}>Clear filters</button>}
          </div>
        )}

        {totalPages > 0 && (
          <nav className="history-pagination" aria-label="Transaction history pages">
            <span>
              {shown && `Showing ${shown.page * PAGE_SIZE + 1}–${Math.min((shown.page + 1) * PAGE_SIZE, totalElements)} of ${totalElements} transactions`}
            </span>
            <Stepper
              label="Pages"
              previousLabel="Previous page"
              nextLabel="Next page"
              onPrevious={() => setPage(Math.max(0, page - 1))}
              onNext={() => setPage(Math.min(totalPages - 1, page + 1))}
              previousDisabled={page === 0}
              nextDisabled={page >= totalPages - 1}
            >
              <PageNumbers total={totalPages} current={page} onSelect={setPage} />
            </Stepper>
          </nav>
        )}
      </section>
      <TransactionDetailsDialog
        transaction={selectedTransaction}
        openerRef={transactionOpenerRef}
        onClose={() => setSelectedTransaction(null)}
        onSaved={handleTransactionSaved}
      />
    </AppShell>
  )
}

/** The page numbers scroll inside the control where they do not fit; the current one is kept in view. */
function PageNumbers({ total, current, onSelect }: { total: number; current: number; onSelect: (page: number) => void }) {
  const numbersRef = useRef<HTMLDivElement>(null)

  useLayoutEffect(() => {
    const numbers = numbersRef.current
    if (!numbers) return
    function showCurrent() {
      const button = numbers?.querySelector<HTMLElement>('[aria-current]')
      if (numbers && button) numbers.scrollLeft = button.offsetLeft - (numbers.clientWidth - button.offsetWidth) / 2
    }
    showCurrent()
    if (typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(showCurrent)
    observer.observe(numbers)
    return () => observer.disconnect()
  }, [current, total])

  return (
    <div className="page-numbers" ref={numbersRef}>
      {getPaginationItems(total, current).map((item) => typeof item === 'number' ? (
        <button
          className="page-number"
          type="button"
          key={item}
          aria-label={`Page ${item + 1}`}
          aria-current={item === current ? 'page' : undefined}
          onClick={() => onSelect(item)}
        >
          {item + 1}
        </button>
      ) : (
        <span className="page-number" key={item} aria-hidden="true">…</span>
      ))}
    </div>
  )
}

function HistoryRow({
  transaction,
  isSelected,
  isDisabled,
  onSelect,
}: {
  transaction: TransactionRecord
  isSelected: boolean
  /** The row is about to be replaced; opening it would show a transaction of another page. */
  isDisabled: boolean
  onSelect: (transaction: TransactionRecord, opener: HTMLElement) => void
}) {
  const category = formatTransactionCategory(transaction.category)
  const actionName = normalizeTransactionText(transaction.description) || normalizeTransactionText(transaction.counterparty) || 'transaction'

  return (
    <div
      className={`transaction-row${isSelected ? ' transaction-row-selected' : ''}`}
      role="row"
      onClick={(event) => {
        if (isDisabled) return
        const opener = event.currentTarget.querySelector<HTMLButtonElement>('.transaction-row-action')
        if (opener) onSelect(transaction, opener)
      }}
    >
      <span className="transaction-action-cell" role="cell">
        <button
          className="transaction-row-action"
          type="button"
          aria-label={`View transaction details: ${actionName}`}
          aria-disabled={isDisabled || undefined}
        />
        {formatDateOnly(transaction.valueDate)}
      </span>
      <span className={`transaction-amount ${transactionAmountTone(transaction.amount)}`} role="cell">{formatAmount(transaction.amount)}</span>
      <span role="cell">{transaction.currency || '—'}</span>
      <span role="cell"><span className="cell-text">{formatTransactionText(transaction.counterparty)}</span></span>
      <span role="cell"><span className="cell-text">{formatTransactionText(transaction.description)}</span></span>
      <span role="cell"><span className="category-chip">{category}</span></span>
    </div>
  )
}

function SortHeader({
  field,
  label,
  activeField,
  direction,
  onSort,
}: {
  field: TransactionHistorySortField
  label: string
  activeField: TransactionHistorySortField
  direction: TransactionHistorySortDirection
  onSort: (field: TransactionHistorySortField) => void
}) {
  const isActive = activeField === field
  const Icon = isActive ? direction === 'ASC' ? SortAscendingIcon : SortDescendingIcon : SortIcon
  const ariaSort = isActive ? direction === 'ASC' ? 'ascending' : 'descending' : 'none'

  return (
    <span role="columnheader" aria-sort={ariaSort}>
      <button className="history-sort-button" type="button" onClick={() => onSort(field)}>
        {label}<Icon size={14} />
      </button>
    </span>
  )
}

function getPaginationItems(total: number, current: number): PaginationItem[] {
  if (total <= 7) return Array.from({ length: total }, (_, index) => index)
  if (current <= 2) return [0, 1, 2, 3, 4, 'right-ellipsis', total - 1]
  if (current >= total - 3) {
    return [0, 'left-ellipsis', total - 5, total - 4, total - 3, total - 2, total - 1]
  }
  return [0, 'left-ellipsis', current - 1, current, current + 1, 'right-ellipsis', total - 1]
}

function formatAmount(amount: number | string | null) {
  if (amount === null || amount === '') return '—'
  const value = Number(amount)
  if (!Number.isFinite(value)) return `${amount}`
  return new Intl.NumberFormat('en-US', { maximumFractionDigits: 4 }).format(value)
}
