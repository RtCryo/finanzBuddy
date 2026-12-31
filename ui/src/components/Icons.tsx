import type { ReactNode } from 'react'

const icon = (path: ReactNode) => function Icon({ size = 20 }: { size?: number }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth="2"
      strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">{path}</svg>
  )
}

// Shared with calendarBuddy: keep these paths equal in both products.
export const SignOutIcon = icon(<path d="M14 4h4a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-4M10 8l-4 4 4 4M6 12h10" />)
export const SidebarIcon = icon(<><rect x="3" y="4" width="18" height="16" rx="3" /><path d="M9 4v16" /></>)
export const UsersIcon = icon(<><circle cx="9" cy="8" r="3" /><circle cx="17" cy="9" r="2.5" /><path d="M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6M15 14.5c3 0 6 1 6 5.5" /></>)
export const PreviousIcon = icon(<path d="m15 5-7 7 7 7" />)
export const NextIcon = icon(<path d="m9 5 7 7-7 7" />)
export const BackIcon = icon(<path d="M20 12H4m7-7-7 7 7 7" />)
export const PlusIcon = icon(<path d="M12 5v14M5 12h14" />)
export const CloseIcon = icon(<path d="M6 6l12 12M18 6 6 18" />)
export const CheckIcon = icon(<path d="m5 12.5 4.5 4.5L19 7" />)
export const TrashIcon = icon(<path d="M4 7h16M10 11v6M14 11v6M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12M9 7V4h6v3" />)
export const EditIcon = icon(<path d="M4 20h4L19.5 8.5a2.1 2.1 0 0 0-3-3L5 17v3ZM14.5 7.5l3 3" />)
export const ClockIcon = icon(<><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3.5 2" /></>)
export const SearchIcon = icon(<><circle cx="11" cy="11" r="6" /><path d="m20 20-4.5-4.5" /></>)

// Only in finanzBuddy.
export const DashboardIcon = icon(<><rect x="3" y="3" width="7" height="8" rx="1.5" /><rect x="14" y="3" width="7" height="5" rx="1.5" /><rect x="3" y="15" width="7" height="6" rx="1.5" /><rect x="14" y="12" width="7" height="9" rx="1.5" /></>)
export const DocumentIcon = icon(<path d="M6 3h8l5 5v11a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Zm8 0v5h5M8 13h7M8 17h5" />)
export const TransactionsIcon = icon(<path d="M4 8h16m-4-4 4 4-4 4M20 16H4m4-4-4 4 4 4" />)
export const TagIcon = icon(<path d="M3 5a2 2 0 0 1 2-2h6.5a2 2 0 0 1 1.4.6l7.5 7.5a2 2 0 0 1 0 2.8l-6.5 6.5a2 2 0 0 1-2.8 0l-7.5-7.5a2 2 0 0 1-.6-1.4V5ZM7.5 7.5h.01" />)
export const CategoriesIcon = icon(<path d="m12 3 9 5-9 5-9-5 9-5ZM3 12.5l9 5 9-5M3 17l9 5 9-5" />)
export const DownloadIcon = icon(<path d="M12 4v11m-5-5 5 5 5-5M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2" />)
export const UploadIcon = icon(<path d="M12 15V4M7 9l5-5 5 5M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2" />)
export const LockIcon = icon(<><rect x="4" y="10" width="16" height="11" rx="2.5" /><path d="M8 10V7a4 4 0 0 1 8 0v3M12 14.5v2" /></>)
export const AlertIcon = icon(<><circle cx="12" cy="12" r="9" /><path d="M12 7v6M12 16.5h.01" /></>)
export const ArrowRightIcon = icon(<path d="M4 12h16m-7-7 7 7-7 7" />)
export const SortIcon = icon(<path d="m8 9 4-4 4 4M8 15l4 4 4-4" />)
export const SortAscendingIcon = icon(<path d="M12 19V5m-6 6 6-6 6 6" />)
export const SortDescendingIcon = icon(<path d="M12 5v14m-6-6 6 6 6-6" />)
