/** An error in place of data that could not be loaded, with a way to try again. */
export function ErrorNotice({ message, onRetry, className = '' }: { message: string; onRetry: () => void; className?: string }) {
  return (
    <div className={`notice notice-error ${className}`.trim()} role="alert">
      <span>{message}</span>
      <button className="button button-secondary" type="button" onClick={onRetry}>Retry</button>
    </div>
  )
}
