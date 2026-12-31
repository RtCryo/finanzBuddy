import { act, cleanup, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { api } from '../api/client'
import { getDocument, getDocumentTransactions } from '../api/documents'
import {
  createPersonalTransactionCategory,
  editTransaction,
  getAssignedTransactionTags,
  getTransactionCategories,
  getTransactionTags,
  getTransactionVersions,
  getRelatedExpenses,
  updateTransactionCategory,
} from '../api/transactions'
import { DocumentDetailPage } from './DocumentDetailPage'

vi.mock('../api/documents', () => ({
  getDocument: vi.fn(),
  getDocumentTransactions: vi.fn(),
}))

vi.mock('../api/transactions', () => ({
  createPersonalTransactionCategory: vi.fn(),
  editTransaction: vi.fn(),
  getAssignedTransactionTags: vi.fn(),
  getTransactionCategories: vi.fn(),
  getTransactionTags: vi.fn(),
  getTransactionVersions: vi.fn(),
  getRelatedExpenses: vi.fn(),
  updateTransactionCategory: vi.fn(),
}))

const processingDocument = {
  id: 7,
  originalFilename: 'statement.csv',
  type: 'CSV',
  status: 'PROCESSING' as const,
  createdAt: '2026-09-28T12:00:00Z',
  errorMessage: null,
}

const processedDocument = { ...processingDocument, status: 'PROCESSED' as const }
const transaction = {
  id: 12,
  bookingDate: '2024-03-14',
  valueDate: '2024-03-15',
  amount: '42.75',
  currency: 'USD',
  counterparty: 'Example Books',
  description: 'Book purchase',
  category: 'Shopping',
}

function renderDetail() {
  return render(
    <MemoryRouter initialEntries={['/documents/7']}>
      <Routes>
        <Route path="/documents/:id" element={<DocumentDetailPage />} />
      </Routes>
    </MemoryRouter>,
  )
}

describe('DocumentDetailPage', () => {
  beforeEach(() => {
    vi.mocked(getRelatedExpenses).mockResolvedValue({ items: [], page: 0, size: 20, totalElements: 0, totalPages: 0 })
    vi.mocked(getDocument).mockReset()
    vi.mocked(getDocumentTransactions).mockReset()
    vi.mocked(getTransactionCategories).mockResolvedValue(['Food', 'Shopping'])
    vi.mocked(getTransactionVersions).mockResolvedValue([
      { versionNumber: 1, transaction, createdAt: null },
    ])
    vi.mocked(getTransactionTags).mockResolvedValue([])
    vi.mocked(getAssignedTransactionTags).mockResolvedValue([])
    vi.mocked(editTransaction).mockResolvedValue({ transaction: { ...transaction, category: 'Food' }, tags: [] })
    vi.mocked(updateTransactionCategory).mockResolvedValue({ ...transaction, category: 'Food' })
    vi.mocked(createPersonalTransactionCategory).mockResolvedValue({
      name: 'Travel',
      transaction: { ...transaction, category: 'Travel' },
    })
    URL.createObjectURL = vi.fn(() => 'blob:mock')
    URL.revokeObjectURL = vi.fn()
  })


  it.each(['existing', 'personal'])('preserves the original session when saving a %s category on a related expense', async (mode) => {
    vi.mocked(getDocument).mockResolvedValue(processedDocument)
    vi.mocked(getDocumentTransactions).mockResolvedValue([transaction])
    const user = userEvent.setup()
    const target = { ...transaction, id: 99, amount: '-42', description: 'Related expense' }
    const updated = { ...target, category: mode === 'personal' ? 'Travel' : 'Food' }
    let saved = false
    vi.mocked(getTransactionVersions).mockImplementation(async (id) => id === transaction.id
      ? [{ versionNumber: 1, transaction, createdAt: null }]
      : [{ versionNumber: 1, transaction: target, createdAt: null }, ...(saved
        ? [{ versionNumber: 2, transaction: updated, createdAt: null }]
        : [])])
    vi.mocked(getRelatedExpenses).mockImplementation(async (id) => ({
      items: id === transaction.id ? [target] : [], page: 0, size: 20,
      totalElements: id === transaction.id ? 1 : 0, totalPages: id === transaction.id ? 1 : 0,
    }))
    vi.mocked(updateTransactionCategory).mockImplementation(async () => { saved = true; return updated })
    vi.mocked(createPersonalTransactionCategory).mockImplementation(async () => { saved = true; return { name: updated.category, transaction: updated } })
    vi.mocked(editTransaction).mockImplementation(async () => { saved = true; return { transaction: updated, tags: [] } })
    renderDetail()
    const opener = await screen.findByRole('button', { name: 'View transaction details: ' + transaction.description })
    await user.click(opener)
    await user.click(await screen.findByRole('button', { name: /Open transaction:.*-42/ }))
    const dialog = screen.getByRole('dialog')
    const scroll = dialog.querySelector('.transaction-details-scroll')!
    scroll.scrollTop = 240
    const relatedCalls = vi.mocked(getRelatedExpenses).mock.calls.length
    const categoryCalls = vi.mocked(getTransactionCategories).mock.calls.length
    await user.click(screen.getByRole('button', { name: 'Edit transaction' }))
    await user.selectOptions(screen.getByRole('combobox', { name: 'Transaction category' }), mode === 'personal' ? '__create_category__' : 'Food')
    if (mode === 'personal') await user.type(screen.getByRole('textbox', { name: 'New personal category' }), 'Travel')
    await user.click(screen.getByRole('button', { name: 'Save changes' }))
    await screen.findByRole('tab', { name: 'Version 2, current' })
    expect(dialog.querySelector('.transaction-details-scroll')).toBe(scroll)
    expect(scroll.scrollTop).toBe(240)
    expect(within(dialog).getByText(updated.category, { selector: '.transaction-details-fields dd' })).toBeInTheDocument()
    expect(getRelatedExpenses).toHaveBeenCalledTimes(relatedCalls)
    expect(getTransactionCategories).toHaveBeenCalledTimes(categoryCalls)
    await user.click(screen.getByRole('button', { name: 'Close transaction details' }))
    expect(opener).toHaveFocus()
    await user.click(opener)
    expect(within(screen.getByRole('dialog')).getByText(transaction.description, { selector: '.transaction-details-fields dd' })).toBeInTheDocument()
  })

  afterEach(() => {
    cleanup()
    vi.useRealTimers()
  })

  it('shows saved and skipped counts for a processed document with partial duplicates', async () => {
    vi.mocked(getDocument).mockResolvedValue({ ...processedDocument, savedTransactions: 28, skippedDuplicates: 300 })
    vi.mocked(getDocumentTransactions).mockResolvedValue([transaction])

    renderDetail()

    expect(await screen.findByText('28 saved, 300 duplicates skipped')).toBeInTheDocument()
    expect(screen.getByRole('table', { name: 'Document transactions' })).toBeInTheDocument()
    expect(screen.queryByText(/already imported/)).not.toBeInTheDocument()
  })

  it('explains that everything was already imported when every line was a duplicate', async () => {
    vi.mocked(getDocument).mockResolvedValue({ ...processedDocument, savedTransactions: 0, skippedDuplicates: 328 })
    vi.mocked(getDocumentTransactions).mockResolvedValue([])

    renderDetail()

    expect(await screen.findByText(/All transactions in this file were already imported/)).toHaveTextContent('328 duplicates skipped')
    expect(screen.getByText('0 saved, 328 duplicates skipped')).toBeInTheDocument()
    expect(screen.queryByText('No transactions are available for this document yet.')).not.toBeInTheDocument()
  })

  it('shows no deduplication text for a historic processed document', async () => {
    vi.mocked(getDocument).mockResolvedValue(processedDocument)
    vi.mocked(getDocumentTransactions).mockResolvedValue([])

    renderDetail()

    expect(await screen.findByText('No transactions are available for this document yet.')).toBeInTheDocument()
    expect(screen.queryByText(/duplicates? skipped/)).not.toBeInTheDocument()
    expect(screen.queryByText('Import result')).not.toBeInTheDocument()
  })

  it('polls a processing document automatically without a manual refresh control', async () => {
    vi.useFakeTimers()
    vi.mocked(getDocument)
      .mockResolvedValueOnce(processingDocument)
      .mockResolvedValue({ ...processingDocument, status: 'PROCESSED' })
    vi.mocked(getDocumentTransactions).mockResolvedValue([])

    renderDetail()
    await act(async () => {
      await vi.advanceTimersByTimeAsync(0)
    })

    expect(screen.getByText('Your document is being processed')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Refresh' })).not.toBeInTheDocument()
    expect(getDocument).toHaveBeenCalledTimes(1)

    await act(async () => {
      await vi.advanceTimersByTimeAsync(5000)
    })
    expect(getDocument).toHaveBeenCalledTimes(2)
    expect(screen.getByText('No transactions are available for this document yet.')).toBeInTheDocument()
  })

  it('fetches the current document and its transactions again when details are reopened', async () => {
    vi.mocked(getDocument).mockResolvedValue({ ...processingDocument, status: 'PROCESSED' })
    vi.mocked(getDocumentTransactions).mockResolvedValue([])

    const firstVisit = renderDetail()
    await waitFor(() => expect(getDocumentTransactions).toHaveBeenCalledTimes(1))
    expect(screen.queryByRole('button', { name: 'Refresh' })).not.toBeInTheDocument()

    firstVisit.unmount()
    renderDetail()
    await waitFor(() => expect(getDocumentTransactions).toHaveBeenCalledTimes(2))
    expect(getDocument).toHaveBeenCalledTimes(2)
  })

  it('opens details for a keyboard-activated document transaction with every normalized field', async () => {
    vi.mocked(getDocument).mockResolvedValue(processedDocument)
    vi.mocked(getDocumentTransactions).mockResolvedValue([transaction])
    const user = userEvent.setup()
    renderDetail()

    const action = await screen.findByRole('button', { name: 'View transaction details: Book purchase' })
    action.focus()
    await user.keyboard('{Enter}')

    const dialog = screen.getByRole('dialog', { name: 'Transaction details' })
    expect(dialog).toHaveTextContent('Booking date')
    expect(dialog).toHaveTextContent('Mar 14, 2024')
    expect(dialog).toHaveTextContent('Value date')
    expect(dialog).toHaveTextContent('Mar 15, 2024')
    expect(dialog).toHaveTextContent('42.75')
    expect(dialog).toHaveTextContent('USD')
    expect(dialog).toHaveTextContent('Example Books')
    expect(dialog).toHaveTextContent('Book purchase')
    expect(dialog).toHaveTextContent('Shopping')
  })

  it('uses positive, negative, and neutral amount treatments in the document table', async () => {
    vi.mocked(getDocument).mockResolvedValue(processedDocument)
    vi.mocked(getDocumentTransactions).mockResolvedValue([
      transaction,
      { ...transaction, id: 13, amount: '-9.5', description: 'Refund' },
      { ...transaction, id: 14, amount: null, description: 'Unavailable amount' },
    ])
    renderDetail()

    const rows = await screen.findAllByRole('row')
    expect(within(rows[1]).getByText('42.75').closest('.transaction-amount')).toHaveClass('amount-positive')
    expect(within(rows[2]).getByText('-9.5').closest('.transaction-amount')).toHaveClass('amount-negative')
    expect(within(rows[3]).getByText('—').closest('.transaction-amount')).toHaveClass('amount-neutral')
  })

  it('normalizes blank and padded transaction values the same in document rows and details', async () => {
    vi.mocked(getDocument).mockResolvedValue(processedDocument)
    const paddedTransaction = {
      ...transaction,
      counterparty: '   ',
      description: '  Book purchase  ',
      category: '  ',
    }
    vi.mocked(getDocumentTransactions).mockResolvedValue([paddedTransaction])
    vi.mocked(getTransactionVersions).mockResolvedValue([{ versionNumber: 1, transaction: paddedTransaction, createdAt: null }])
    const user = userEvent.setup()
    renderDetail()

    const row = await screen.findByRole('row', { name: /Book purchase/ })
    expect(within(row).getByText('—')).toBeInTheDocument()
    expect(within(row).getByText('Book purchase')).toBeInTheDocument()
    expect(within(row).getByText('Uncategorized')).toBeInTheDocument()

    await user.click(within(row).getByText('Book purchase'))
    const dialog = screen.getByRole('dialog', { name: 'Transaction details' })
    expect(within(dialog).getByText('—')).toBeInTheDocument()
    expect(within(dialog).getAllByText('Book purchase')).toHaveLength(1)
    expect(within(dialog).getByText('Uncategorized')).toBeInTheDocument()
  })

  it('closes document transaction details to the activating row without changing the transaction list', async () => {
    Object.defineProperty(window, 'scrollY', { configurable: true, value: 480 })
    vi.mocked(getDocument).mockResolvedValue(processedDocument)
    vi.mocked(getDocumentTransactions).mockResolvedValue([transaction])
    const user = userEvent.setup()
    renderDetail()

    const action = await screen.findByRole('button', { name: 'View transaction details: Book purchase' })
    const row = screen.getByRole('row', { name: /Book purchase/ })
    await user.click(within(row).getByText('Book purchase'))
    expect(row).toHaveClass('transaction-row-selected')
    expect(await screen.findByText('No other expenses with this counterparty.')).toBeInTheDocument()
    expect(getRelatedExpenses).toHaveBeenCalledWith(transaction.id, 0)
    await user.click(screen.getByRole('button', { name: 'Close transaction details' }))

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(row).not.toHaveClass('transaction-row-selected')
    expect(action).toHaveFocus()
    expect(window.scrollY).toBe(480)
    expect(screen.getByRole('table', { name: 'Document transactions' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'View transaction details: Book purchase' })).toBeInTheDocument()
    expect(getDocumentTransactions).toHaveBeenCalledTimes(1)
  })

  it('refreshes a saved category in the source document without duplicating its row', async () => {
    vi.mocked(getDocument).mockResolvedValue(processedDocument)
    const updated = { ...transaction, category: 'Food' }
    vi.mocked(getDocumentTransactions)
      .mockResolvedValueOnce([transaction])
      .mockResolvedValue([updated])
    vi.mocked(editTransaction).mockResolvedValue({ transaction: updated, tags: [] })
    const user = userEvent.setup()
    renderDetail()

    const row = await screen.findByRole('row', { name: /Book purchase/ })
    await user.click(within(row).getByText('Book purchase'))
    await user.click(await screen.findByRole('button', { name: 'Edit transaction' }))
    await user.selectOptions(screen.getByRole('combobox', { name: 'Transaction category' }), 'Food')
    await user.click(screen.getByRole('button', { name: 'Save changes' }))

    const updatedRow = await screen.findByRole('row', { name: /Food/ })
    expect(updatedRow).toHaveTextContent('Food')
    expect(screen.getAllByRole('row')).toHaveLength(2)
    await waitFor(() => expect(getDocumentTransactions).toHaveBeenCalledTimes(2))
  })

  it('saves tags from the document transaction editor and shows them after reopening', async () => {
    vi.mocked(getDocument).mockResolvedValue(processedDocument)
    vi.mocked(getDocumentTransactions).mockResolvedValue([transaction])
    vi.mocked(getTransactionTags).mockResolvedValue([{ id: 4, name: 'Work' }])
    vi.mocked(editTransaction).mockResolvedValue({ transaction, tags: [{ id: 4, name: 'Work' }] })
    const user = userEvent.setup()
    renderDetail()

    const row = await screen.findByRole('row', { name: /Book purchase/ })
    await user.click(within(row).getByText('Book purchase'))
    await user.click(await screen.findByRole('button', { name: 'Edit transaction' }))
    await user.click(screen.getByRole('textbox', { name: 'Search or create tags' }))
    await user.click(screen.getByRole('option', { name: /Work/ }))
    await user.click(screen.getByRole('button', { name: 'Save changes' }))
    await waitFor(() => expect(editTransaction).toHaveBeenCalledWith(transaction.id, { tags: [{ id: 4 }] }))
    expect(screen.getByRole('region', { name: 'Tags' })).toHaveTextContent('Work')
    await waitFor(() => expect(getDocumentTransactions).toHaveBeenCalledTimes(2))

    vi.mocked(getAssignedTransactionTags).mockResolvedValue([{ id: 4, name: 'Work' }])
    await user.click(screen.getByRole('button', { name: 'Close transaction details' }))
    await user.click(within(row).getByText('Book purchase'))
    expect(await screen.findByText('Work', { selector: '.transaction-details-section .tag-chip' })).toBeInTheDocument()
  })

  it('requests the original file as a download and attaches the link', async () => {
    vi.mocked(getDocument).mockResolvedValue({ ...processingDocument, status: 'PROCESSED' })
    vi.mocked(getDocumentTransactions).mockResolvedValue([])
    const get = vi.spyOn(api, 'get').mockResolvedValue({ data: new Blob(['csv']), headers: {} })
    const append = vi.spyOn(document.body, 'appendChild')
    const user = userEvent.setup()

    renderDetail()
    await user.click(await screen.findByRole('button', { name: 'Download original file statement.csv' }))

    expect(get).toHaveBeenCalledWith('/documents/7/download', expect.objectContaining({
      responseType: 'blob',
      headers: { Accept: 'application/octet-stream, application/problem+json, application/json' },
    }))
    expect(append).toHaveBeenCalled()
    append.mockRestore()
    get.mockRestore()
  })
  it('has one page heading in every state and leads back to the documents', async () => {
    vi.mocked(getDocument).mockRejectedValueOnce(new Error('offline')).mockResolvedValue(processingDocument)
    const user = userEvent.setup()
    renderDetail()
    const headings = () => screen.getAllByRole('heading', { level: 1 }).map((heading) => heading.textContent)

    expect(screen.getByRole('status')).toHaveTextContent('Loading document…')
    expect(headings()).toEqual(['Document details'])
    expect(screen.getByRole('link', { name: 'Back to documents' })).toHaveAttribute('href', '/documents')

    expect(await screen.findByRole('alert')).toHaveTextContent('We could not load this document.')
    expect(headings()).toEqual(['Document details'])

    await user.click(screen.getByRole('button', { name: 'Retry' }))
    expect(await screen.findByRole('heading', { level: 1, name: 'statement.csv' })).toBeInTheDocument()
    expect(headings()).toHaveLength(1)
    expect(screen.getByRole('button', { name: 'Download original file statement.csv' }))
      .toHaveAttribute('title', 'Download original file statement.csv')
  })

  it('does not call the transactions empty when they could not be loaded', async () => {
    vi.mocked(getDocument).mockResolvedValue(processedDocument)
    vi.mocked(getDocumentTransactions).mockRejectedValue(new Error('offline'))
    renderDetail()

    expect(await screen.findByRole('alert')).toHaveTextContent('transactions')
    expect(screen.queryByText('No transactions are available for this document yet.')).not.toBeInTheDocument()
  })
})
