import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { getDocuments } from '../api/documents'
import { DocumentsPage } from './DocumentsPage'

vi.mock('../api/documents', () => ({
  getDocuments: vi.fn(),
}))

const emptyPage = {
  content: [],
  totalElements: 0,
  totalPages: 0,
  number: 0,
  size: 20,
  totalDocuments: 0,
  processedCount: 0,
  inProgressCount: 0,
}

describe('DocumentsPage', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    vi.mocked(getDocuments).mockReset()
  })

  afterEach(() => {
    cleanup()
    vi.useRealTimers()
  })

  it('clears a list error after a later poll succeeds', async () => {
    vi.mocked(getDocuments).mockRejectedValue(new Error('offline'))

    render(
      <MemoryRouter>
        <DocumentsPage />
      </MemoryRouter>,
    )

    await act(async () => {
      await vi.advanceTimersByTimeAsync(0)
    })
    expect(screen.getByRole('alert')).toHaveTextContent('We could not load your documents.')

    vi.mocked(getDocuments).mockResolvedValue(emptyPage)
    await act(async () => {
      await vi.advanceTimersByTimeAsync(5000)
    })
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('shows saved and skipped counts only for processed documents that have them', async () => {
    const base = { type: 'CSV', createdAt: '2026-09-28T12:00:00Z', errorMessage: null }
    vi.mocked(getDocuments).mockResolvedValue({
      ...emptyPage,
      totalElements: 3,
      content: [
        { ...base, id: 1, originalFilename: 'partial.csv', status: 'PROCESSED' as const, savedTransactions: 28, skippedDuplicates: 300 },
        { ...base, id: 2, originalFilename: 'historic.csv', status: 'PROCESSED' as const },
        { ...base, id: 3, originalFilename: 'single.csv', status: 'PROCESSED' as const, savedTransactions: 0, skippedDuplicates: 1 },
      ],
    })

    render(
      <MemoryRouter>
        <DocumentsPage />
      </MemoryRouter>,
    )
    await act(async () => {
      await vi.advanceTimersByTimeAsync(0)
    })

    expect(screen.getByText('28 saved, 300 duplicates skipped')).toBeInTheDocument()
    expect(screen.getByText('0 saved, 1 duplicate skipped')).toBeInTheDocument()
    expect(screen.getAllByText(/skipped/)).toHaveLength(2)
  })

  it('keeps automatic polling and the Documents-page upload action without a manual refresh control', async () => {
    const processingDocument = {
      id: 7,
      originalFilename: 'statement.csv',
      type: 'CSV',
      status: 'PROCESSING' as const,
      createdAt: '2026-09-28T12:00:00Z',
      errorMessage: null,
    }
    const processedDocument = { ...processingDocument, status: 'PROCESSED' as const }
    vi.mocked(getDocuments)
      .mockResolvedValueOnce({ ...emptyPage, content: [processingDocument], totalElements: 1 })
      .mockResolvedValue({ ...emptyPage, content: [processedDocument], totalElements: 1 })

    render(
      <MemoryRouter>
        <DocumentsPage />
      </MemoryRouter>,
    )

    await act(async () => {
      await vi.advanceTimersByTimeAsync(0)
    })
    expect(screen.queryByRole('button', { name: 'Refresh' })).not.toBeInTheDocument()
    expect(screen.getAllByRole('link', { name: 'Upload document' })).toHaveLength(1)
    expect(screen.getByText('Processing')).toBeInTheDocument()
    expect(getDocuments).toHaveBeenCalledTimes(1)

    await act(async () => {
      await vi.advanceTimersByTimeAsync(5000)
    })
    expect(getDocuments).toHaveBeenCalledTimes(2)
    expect(screen.getByRole('row', { name: /statement.csv, Processed/ })).toBeInTheDocument()
  })

  describe('paging', () => {
    const file = (id: number) => ({
      id, originalFilename: `file-${id}.csv`, type: 'CSV', status: 'PROCESSED' as const, createdAt: '2026-09-28T12:00:00Z', errorMessage: null,
    })
    const pageOf = (number: number, id: number, totalPages = 3) => ({
      ...emptyPage, content: [file(id)], number, totalPages, totalElements: 41, totalDocuments: 41,
    })
    const settle = (ms = 0) => act(async () => { await vi.advanceTimersByTimeAsync(ms) })
    const row = (id: number) => screen.queryByRole('row', { name: new RegExp(`file-${id}.csv`) })
    const next = () => screen.getByRole('button', { name: 'Next page' })
    const pages = () => screen.getByRole('group', { name: 'Document pages' })

    async function open() {
      render(<MemoryRouter><DocumentsPage /></MemoryRouter>)
      await settle()
    }

    it('steps to the next and the last page, whose next stays visible and is disabled', async () => {
      vi.mocked(getDocuments).mockImplementation(async (page = 0) => pageOf(page, page + 1))
      await open()
      expect(pages()).toHaveTextContent('Page 1 of 3')
      expect(screen.getByRole('button', { name: 'Previous page' })).toBeDisabled()

      fireEvent.click(next())
      await settle()
      expect(row(2)).toBeInTheDocument()
      fireEvent.click(next())
      await settle()
      expect(getDocuments).toHaveBeenLastCalledWith(2, '')
      expect(pages()).toHaveTextContent('Page 3 of 3')
      expect(next()).toBeDisabled()
      expect(screen.getByRole('button', { name: 'Previous page' })).toBeEnabled()
    })

    it('keeps the previous rows, which cannot be opened, until a slow page has loaded', async () => {
      let answer!: (page: ReturnType<typeof pageOf>) => void
      vi.mocked(getDocuments).mockResolvedValueOnce(pageOf(0, 1))
        .mockReturnValueOnce(new Promise((resolve) => { answer = resolve }))
      await open()
      fireEvent.click(next())
      // Longer than the polling interval: a poll must not discard the awaited answer.
      await settle(12000)

      expect(getDocuments).toHaveBeenCalledTimes(2)
      expect(screen.getByRole('status')).toHaveTextContent('Loading your documents…')
      expect(screen.getByRole('table')).toHaveAttribute('aria-busy', 'true')
      expect(pages()).toHaveTextContent('Page 2 of 3')
      const link = screen.getByRole('link', { name: /file-1.csv/ })
      expect(link).toHaveAttribute('aria-disabled', 'true')
      // fireEvent returns false when the click was prevented.
      expect(fireEvent.click(link)).toBe(false)

      await act(async () => { answer(pageOf(1, 2)) })
      expect(row(1)).not.toBeInTheDocument()
      expect(screen.getByRole('link', { name: /file-2.csv/ })).not.toHaveAttribute('aria-disabled')
      expect(screen.queryByRole('status')).not.toBeInTheDocument()
    })

    it('shows an error instead of the previous rows when a page fails, and loads it again', async () => {
      vi.mocked(getDocuments).mockResolvedValueOnce(pageOf(0, 1)).mockRejectedValueOnce(new Error('offline'))
        .mockResolvedValue(pageOf(1, 2))
      await open()
      fireEvent.click(next())
      await settle()
      expect(screen.getByRole('alert')).toHaveTextContent('We could not load your documents.')
      expect(row(1)).not.toBeInTheDocument()
      expect(screen.queryByText('No documents yet')).not.toBeInTheDocument()
      expect(pages()).toHaveTextContent('Page 2 of 3')

      fireEvent.click(within(screen.getByRole('alert')).getByRole('button', { name: 'Retry' }))
      await settle()
      expect(screen.queryByRole('alert')).not.toBeInTheDocument()
      expect(row(2)).toBeInTheDocument()
    })

    it('keeps the rows while a search loads and returns to the first page', async () => {
      vi.mocked(getDocuments).mockImplementation(async (page = 0, filename = '') => {
        if (filename) await new Promise((resolve) => { setTimeout(resolve, 1000) })
        return filename ? pageOf(0, 9, 1) : pageOf(page, page + 1)
      })
      await open()
      fireEvent.click(next())
      await settle()
      fireEvent.change(screen.getByRole('textbox', { name: 'Search documents' }), { target: { value: 'nine' } })
      await settle(300)
      await settle()
      expect(getDocuments).toHaveBeenLastCalledWith(0, 'nine')
      expect(row(2)).toBeInTheDocument()
      expect(screen.getByRole('status')).toHaveTextContent('Loading your documents…')
      await settle(1000)
      expect(row(9)).toBeInTheDocument()
      expect(screen.queryByRole('group', { name: 'Document pages' })).not.toBeInTheDocument()
    })

    it('polls without a loading status and changes nothing when nothing has changed', async () => {
      vi.mocked(getDocuments).mockResolvedValueOnce(pageOf(0, 1)).mockImplementation(async () => {
        await new Promise((resolve) => { setTimeout(resolve, 1000) })
        return pageOf(0, 1)
      })
      await open()
      const before = document.body.innerHTML
      await settle(5500)
      expect(getDocuments).toHaveBeenCalledTimes(2)
      expect(document.body.innerHTML).toBe(before)
      await settle(1000)
      expect(document.body.innerHTML).toBe(before)
    })
  })
})
