import { cleanup, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, expect, it, vi } from 'vitest'
import { Stepper } from './Stepper'

afterEach(cleanup)

const names = { label: 'Pages', previousLabel: 'Previous page', nextLabel: 'Next page' }

it('is a named group of previous, the middle part, and next, each with its own handler', async () => {
  const previous = vi.fn()
  const middle = vi.fn()
  const next = vi.fn()
  render(<Stepper {...names} onPrevious={previous} onNext={next}><button type="button" onClick={middle}>1</button></Stepper>)

  const buttons = within(screen.getByRole('group', { name: 'Pages' })).getAllByRole('button')
  expect(buttons.map(button => button.getAttribute('aria-label') ?? button.textContent)).toEqual(['Previous page', '1', 'Next page'])
  for (const button of buttons) await userEvent.click(button)
  expect([previous, middle, next].map(handler => handler.mock.calls.length)).toEqual([1, 1, 1])
})

it('keeps an end that leads nowhere in place and skips it with the keyboard', async () => {
  const previous = vi.fn()
  const next = vi.fn()
  render(<Stepper {...names} onPrevious={previous} onNext={next} previousDisabled><button type="button">1</button></Stepper>)

  expect(screen.getByRole('button', { name: 'Previous page' })).toBeDisabled()
  const user = userEvent.setup()
  await user.tab()
  expect(screen.getByRole('button', { name: '1' })).toHaveFocus()
  await user.tab()
  expect(screen.getByRole('button', { name: 'Next page' })).toHaveFocus()
  await user.keyboard('{Enter}')
  expect(next).toHaveBeenCalledOnce()
  expect(previous).not.toHaveBeenCalled()

  cleanup()
  render(<Stepper {...names} onPrevious={previous} onNext={next} nextDisabled />)
  expect(screen.getByRole('button', { name: 'Next page' })).toBeDisabled()
  expect(screen.getByRole('button', { name: 'Previous page' })).toBeEnabled()
})
