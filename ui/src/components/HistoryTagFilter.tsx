import { useEffect, useRef, useState } from 'react'
import { ErrorNotice } from './ErrorNotice'
import type { TransactionTag } from '../types/transaction'

export function HistoryTagFilter({ choices, selected, mode, onSelectionChange, onModeChange, error, onRetry }: {
  choices: TransactionTag[]
  selected: TransactionTag[]
  mode: 'AND' | 'OR'
  onSelectionChange: (tags: TransactionTag[]) => void
  onModeChange: (mode: 'AND' | 'OR') => void
  error: string
  onRetry: () => void
}) {
  const [open, setOpen] = useState(false)
  const rootRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    function closeOutside(event: PointerEvent) {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false)
    }
    document.addEventListener('pointerdown', closeOutside)
    return () => document.removeEventListener('pointerdown', closeOutside)
  }, [open])

  function toggle(tag: TransactionTag) {
    onSelectionChange(selected.some(item => item.id === tag.id)
      ? selected.filter(item => item.id !== tag.id)
      : [...selected, tag])
  }

  const selectionText = selected.length ? `Tags (${selected.length})` : 'All tags'

  return <div className="history-tag-picker" ref={rootRef} onKeyDown={event => {
    if (event.key === 'Escape' && open) {
      event.stopPropagation()
      setOpen(false)
      rootRef.current?.querySelector<HTMLButtonElement>('.select-button')?.focus()
    }
  }}>
    <button className="select-button" type="button" aria-expanded={open}
      aria-controls="history-tag-options" aria-label={`Filter by tags: ${selectionText}`}
      onClick={() => setOpen(current => !current)}>
      {selectionText}
    </button>
    {open && <div className="history-tag-popover" id="history-tag-options">
      <div className="history-tag-popover-heading">
        <strong>Filter by tags</strong>
        <span>{selected.length} selected</span>
      </div>
      {error ? <ErrorNotice message={error} onRetry={onRetry} /> : choices.length ? <div className="history-tag-options" role="group" aria-label="Choose tags">
        {choices.map(tag => <label className="check-label history-tag-option" key={tag.id}>
          <input type="checkbox" checked={selected.some(item => item.id === tag.id)} onChange={() => toggle(tag)} />
          <span>{tag.name}</span>
        </label>)}
      </div> : <p className="history-tag-empty">No personal tags yet.</p>}
      <fieldset className="history-tag-match">
        <legend>Match selected tags</legend>
        <label className="check-label history-tag-option"><input type="radio" name="history-tag-mode" checked={mode === 'AND'} onChange={() => onModeChange('AND')} /> All selected (AND)</label>
        <label className="check-label history-tag-option"><input type="radio" name="history-tag-mode" checked={mode === 'OR'} onChange={() => onModeChange('OR')} /> Any selected (OR)</label>
      </fieldset>
    </div>}
  </div>
}
