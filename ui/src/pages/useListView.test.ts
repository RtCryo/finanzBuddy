import { act, renderHook, waitFor } from '@testing-library/react'
import { expect, it } from 'vitest'
import { useListView } from './useListView'

it('refreshes the current view when an earlier refresh is called after the view changed', async () => {
  const requested: string[] = []
  const loader = (view: string) => async () => { requested.push(view); return view }
  const loaders: Record<string, () => Promise<string>> = { first: loader('first'), second: loader('second') }
  const { result, rerender } = renderHook(({ view }) => useListView(view, loaders[view], 'Failed'),
    { initialProps: { view: 'first' } })

  await waitFor(() => expect(result.current.shown).toBe('first'))
  const earlierRefresh = result.current.refresh
  rerender({ view: 'second' })
  await act(async () => { await earlierRefresh() })

  await waitFor(() => expect(result.current.isLoading).toBe(false))
  expect(result.current.shown).toBe('second')
  expect(requested.slice(1)).not.toContain('first')
})
