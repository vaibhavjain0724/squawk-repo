export function LoadingState({ label = "Loading…" }) {
  return <div className="page-state page-state--loading">{label}</div>;
}

export function ErrorState({ message, onRetry }) {
  return (
    <div className="page-state page-state--error" role="alert">
      <strong>Something went wrong</strong>
      <p>{message}</p>
      {onRetry && <button type="button" className="button button--secondary" onClick={onRetry}>Try again</button>}
    </div>
  );
}

export function EmptyState({ title, description, action }) {
  return (
    <div className="page-state page-state--empty">
      <strong>{title}</strong>
      <p>{description}</p>
      {action}
    </div>
  );
}
