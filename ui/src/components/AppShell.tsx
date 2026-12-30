import { useState } from 'react'
import type { ReactNode } from 'react'
import { Link, NavLink } from 'react-router-dom'
import { SignOutButton } from '../auth/SignOutButton'
import { SignOutNotice } from '../auth/SignOutNotice'
import { useSession } from '../auth/useSession'
import { IconButton } from './IconButton'
import { CheckIcon, DashboardIcon, DocumentIcon, SidebarIcon, TagIcon, TransactionsIcon } from './Icons'

const COLLAPSED_KEY = 'finanzbuddy.sidebar-collapsed'

/** The choice is a convenience: when the browser does not store it, the sidebar simply starts expanded. */
function readCollapsed() {
  try {
    return localStorage.getItem(COLLAPSED_KEY) === 'yes'
  } catch {
    return false
  }
}

function storeCollapsed(collapsed: boolean) {
  try {
    localStorage.setItem(COLLAPSED_KEY, collapsed ? 'yes' : 'no')
  } catch {
    // Kept for this page only.
  }
}

const destinations = [
  { to: '/dashboard', label: 'Dashboard', Icon: DashboardIcon },
  { to: '/documents', label: 'Documents', Icon: DocumentIcon },
  { to: '/transactions', label: 'Transaction history', Icon: TransactionsIcon },
  { to: '/rules', label: 'Tag rules', Icon: TagIcon },
]

export function AppShell({ children }: { children: ReactNode }) {
  const { email } = useSession()
  const [collapsed, setCollapsed] = useState(readCollapsed)

  function toggleSidebar() {
    storeCollapsed(!collapsed)
    setCollapsed(!collapsed)
  }

  return (
    <div className={`app-shell${collapsed ? ' collapsed' : ''}`}>
      <aside className="sidebar">
        <Link className="brand" to="/dashboard" aria-label="finanzBuddy home" title="finanzBuddy home">
          <span className="brand-mark" aria-hidden="true"><CheckIcon /></span>
          <span className="brand-name">finanz<span>Buddy</span></span>
        </Link>
        <p className="nav-caption">Workspace</p>
        <nav className="workspace-nav" aria-label="Main navigation">
          {destinations.map(({ to, label, Icon }) => (
            <NavLink key={to} to={to} title={label} className={({ isActive }) => `nav-link${isActive ? ' active' : ''}`}>
              <Icon />
              <span>{label}</span>
            </NavLink>
          ))}
        </nav>
        <div className="sidebar-foot">
          {email && <span className="profile-email" title={email}>{email}</span>}
          <SignOutButton />
          <IconButton
            label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            icon={<SidebarIcon />}
            className="quiet collapse-toggle"
            onClick={toggleSidebar}
          />
        </div>
      </aside>
      <div className="workspace">
        <main className="main-content">
          <SignOutNotice />
          {children}
        </main>
      </div>
    </div>
  )
}
