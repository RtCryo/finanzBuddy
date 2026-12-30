import { cleanup, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { getToken, setSession } from '../auth/storage'
import { AppShell } from './AppShell'

const destinations = [
  ['Dashboard', '/dashboard'],
  ['Documents', '/documents'],
  ['Transaction history', '/transactions'],
  ['Tag rules', '/rules'],
]

function openAt(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/login" element={<div>login-screen</div>} />
        <Route path="*" element={<AppShell><div>page</div></AppShell>} />
      </Routes>
    </MemoryRouter>,
  )
}

const navigation = () => screen.getByRole('navigation', { name: 'Main navigation' })
const shell = () => document.querySelector('.app-shell')

describe('AppShell', () => {
  afterEach(() => {
    cleanup()
    vi.restoreAllMocks()
    localStorage.clear()
  })

  it('shows the brand, four destinations, email, and sign-out without a top bar, breadcrumb, or footer', () => {
    setSession('token', 'alex@example.com')
    openAt('/dashboard')

    expect(screen.getByRole('link', { name: 'finanzBuddy home' })).toHaveAttribute('href', '/dashboard')
    const links = within(navigation()).getAllByRole('link')
    expect(links.map((link) => [link.textContent, link.getAttribute('href')])).toEqual(destinations)
    for (const link of links) expect(link).toHaveAttribute('title', link.textContent)
    expect(screen.getByText('alex@example.com')).toHaveAttribute('title', 'alex@example.com')
    expect(screen.getByRole('button', { name: 'Sign out' })).toHaveAttribute('title', 'Sign out')
    expect(screen.queryByRole('banner')).not.toBeInTheDocument()
    expect(screen.queryByLabelText('Breadcrumb')).not.toBeInTheDocument()
    expect(screen.queryByRole('contentinfo')).not.toBeInTheDocument()
    expect(screen.queryByText(/financial data is secure/)).not.toBeInTheDocument()
  })

  it.each([
    ['/dashboard', 'Dashboard'],
    ['/documents', 'Documents'],
    ['/documents/upload', 'Documents'],
    ['/documents/1', 'Documents'],
    ['/transactions', 'Transaction history'],
    ['/rules', 'Tag rules'],
  ])('marks the destination of %s', (path, label) => {
    openAt(path)

    const marked = within(navigation()).getAllByRole('link').filter((link) => link.hasAttribute('aria-current'))
    expect(marked.map((link) => link.textContent)).toEqual([label])
    expect(marked[0]).toHaveAttribute('aria-current', 'page')
  })

  it('signs the user out', async () => {
    setSession('token', 'alex@example.com')
    openAt('/documents')

    await userEvent.click(screen.getByRole('button', { name: 'Sign out' }))

    expect(getToken()).toBeNull()
    expect(screen.getByText('login-screen')).toBeInTheDocument()
  })

  it('keeps navigation, sign-out, and the collapse control reachable by keyboard', async () => {
    const user = userEvent.setup()
    openAt('/dashboard')

    await user.tab()
    expect(screen.getByRole('link', { name: 'finanzBuddy home' })).toHaveFocus()
    for (const [name] of destinations) {
      await user.tab()
      expect(screen.getByRole('link', { name })).toHaveFocus()
    }
    await user.tab()
    expect(screen.getByRole('button', { name: 'Sign out' })).toHaveFocus()
    await user.tab()
    expect(screen.getByRole('button', { name: 'Collapse sidebar' })).toHaveFocus()
    await user.keyboard('{Enter}')
    expect(screen.getByRole('button', { name: 'Expand sidebar' })).toHaveFocus()
  })

  it('collapses the sidebar, keeps every accessible name, and remembers the choice', async () => {
    setSession('token', 'alex@example.com')
    openAt('/dashboard')
    expect(shell()).not.toHaveClass('collapsed')

    await userEvent.click(screen.getByRole('button', { name: 'Collapse sidebar' }))
    expect(shell()).toHaveClass('collapsed')
    expect(localStorage.getItem('finanzbuddy.sidebar-collapsed')).toBe('yes')
    expect(screen.getByRole('link', { name: 'finanzBuddy home' })).toBeInTheDocument()
    for (const [name] of destinations) {
      expect(within(navigation()).getByRole('link', { name })).toHaveAttribute('title', name)
    }
    expect(screen.getByRole('button', { name: 'Sign out' })).toBeInTheDocument()

    cleanup()
    openAt('/rules')
    expect(shell()).toHaveClass('collapsed')
    await userEvent.click(screen.getByRole('button', { name: 'Expand sidebar' }))
    expect(shell()).not.toHaveClass('collapsed')

    cleanup()
    openAt('/rules')
    expect(shell()).not.toHaveClass('collapsed')
  })

  it('starts expanded and still collapses when the browser does not store the choice', async () => {
    const read = Storage.prototype.getItem
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(function (this: Storage, key: string) {
      if (key.endsWith('sidebar-collapsed')) throw new Error('blocked')
      return read.call(this, key)
    })
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('blocked') })
    openAt('/dashboard')

    expect(shell()).not.toHaveClass('collapsed')
    await userEvent.click(screen.getByRole('button', { name: 'Collapse sidebar' }))
    expect(shell()).toHaveClass('collapsed')
  })
})
