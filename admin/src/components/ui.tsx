import type { ReactNode } from 'react'
import type { SubscriptionStatus } from '../lib/api'

export function PageHeader({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <header className="page-header">
      <h1>{title}</h1>
      <div className="actions">{children}</div>
    </header>
  )
}

export function Stat({ label, value, hint }: { label: string; value: ReactNode; hint?: string }) {
  return (
    <div className="card stat">
      <div className="muted small">{label}</div>
      <div className="stat-value">{value}</div>
      {hint && <div className="muted small">{hint}</div>}
    </div>
  )
}

const statusTone: Record<SubscriptionStatus, string> = {
  ACTIVE: 'green',
  TRIALING: 'blue',
  PAST_DUE: 'amber',
  INCOMPLETE: 'amber',
  CANCELED: 'gray',
}

export function StatusBadge({ status }: { status: SubscriptionStatus }) {
  return <span className={`badge ${statusTone[status]}`}>{status.replace('_', ' ').toLowerCase()}</span>
}

export function Badge({ tone = 'gray', children }: { tone?: string; children: ReactNode }) {
  return <span className={`badge ${tone}`}>{children}</span>
}

export function Pager({
  page,
  pageSize,
  total,
  onChange,
}: {
  page: number
  pageSize: number
  total: number
  onChange: (page: number) => void
}) {
  const pages = Math.max(1, Math.ceil(total / pageSize))
  if (pages === 1) return null

  return (
    <div className="pager">
      <button disabled={page <= 1} onClick={() => onChange(page - 1)}>
        Previous
      </button>
      <span className="muted small">
        {page} / {pages}
      </span>
      <button disabled={page >= pages} onClick={() => onChange(page + 1)}>
        Next
      </button>
    </div>
  )
}

export function Empty({ children }: { children: ReactNode }) {
  return <div className="empty muted">{children}</div>
}

export function ErrorNote({ error }: { error: Error | null }) {
  if (!error) return null
  return <div className="error-note">{error.message}</div>
}
