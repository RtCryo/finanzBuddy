export const DEFAULT_PATH = '/dashboard'

type Address = { pathname: string; search: string; hash: string }

export function safeReturnPath(path: string | null | undefined) {
  if (!path || !isProtectedWorkspacePath(path)) return DEFAULT_PATH
  return path
}

/**
 * The page that a visitor asked for. `/login` and `/register` are only ways into signing in, so there
 * the destination is what their `next` parameter names.
 */
export function requestedPath({ pathname, search, hash }: Address) {
  if (/^\/(?:login|register)\/?$/i.test(pathname)) {
    return safeReturnPath(new URLSearchParams(search).get('next'))
  }
  return safeReturnPath(`${pathname}${search}${hash}`)
}

function isProtectedWorkspacePath(path: string) {
  if (
    !path.startsWith('/')
    || path.startsWith('//')
    || path.includes('\\')
    || path.includes('://')
    || /[\u0000-\u001f\u007f]/.test(path)
    || /%(?:2f|5c|2e)/i.test(path)
  ) return false

  const pathname = path.split(/[?#]/, 1)[0]
  if (pathname.split('/').includes('..')) return false
  return pathname === '/dashboard'
    || pathname === '/transactions'
    || pathname === '/documents'
    || pathname === '/documents/upload'
    || pathname === '/rules'
    || /^\/documents\/\d+$/.test(pathname)
}
