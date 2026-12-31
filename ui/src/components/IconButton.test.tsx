import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, expect, it, vi } from 'vitest'
import { IconButton, IconLink } from './IconButton'
import { BackIcon, TrashIcon } from './Icons'

afterEach(cleanup)

it('names the action for assistive technology and as a tooltip', async () => {
  const click = vi.fn()
  render(<IconButton label="Delete" icon={<TrashIcon />} onClick={click} />)
  const button = screen.getByRole('button', { name: 'Delete' })
  expect(button).toHaveAttribute('title', 'Delete')
  expect(button).toHaveAttribute('type', 'button')
  expect(button.querySelector('svg')).toHaveAttribute('aria-hidden', 'true')
  await userEvent.click(button)
  expect(click).toHaveBeenCalledOnce()
})

it('does nothing while disabled', async () => {
  const click = vi.fn()
  render(<IconButton label="Delete" icon={<TrashIcon />} disabled onClick={click} />)
  const button = screen.getByRole('button', { name: 'Delete' })
  expect(button).toBeDisabled()
  await userEvent.click(button)
  expect(click).not.toHaveBeenCalled()
})

it('stays a link when it leads to another page', () => {
  render(<MemoryRouter><IconLink label="Back to documents" icon={<BackIcon />} to="/documents" className="quiet" /></MemoryRouter>)
  const link = screen.getByRole('link', { name: 'Back to documents' })
  expect(link).toHaveAttribute('href', '/documents')
  expect(link).toHaveAttribute('title', 'Back to documents')
  expect(link).toHaveClass('icon-button', 'quiet')
})
