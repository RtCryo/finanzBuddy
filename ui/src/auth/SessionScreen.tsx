/** What a page shows in place of the workspace while it has no token. */
export function SessionScreen({ title, text, onRetry }: { title: string; text?: string; onRetry?: () => void }) {
  return (
    <main className="session-screen">
      <div className="surface session-card" role={onRetry ? 'alert' : 'status'}>
        <h1>{title}</h1>
        {text && <p>{text}</p>}
        {onRetry && <button className="button button-primary" type="button" onClick={onRetry}>Try again</button>}
      </div>
    </main>
  )
}
