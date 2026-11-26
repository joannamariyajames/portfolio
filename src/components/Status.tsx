export function Loading({ label = 'Loading' }: { label?: string }) {
  return (
    <div className="status" role="status">
      <span className="status__dots" aria-hidden="true"><i /><i /><i /></span>
      <p className="mono">{label}…</p>
    </div>
  )
}

export function Failure({ title, message, onRetry }: { title: string; message: string; onRetry?: () => void }) {
  return (
    <div className="status" role="alert">
      <h1>{title}</h1>
      <p>{message}</p>
      {onRetry && <button type="button" className="button" onClick={onRetry}>Try again</button>}
    </div>
  )
}
