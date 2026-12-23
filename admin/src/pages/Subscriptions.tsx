import { useState } from 'react'
import { api } from '../lib/api'
import { date, money } from '../lib/format'
import { useAsync } from '../lib/useAsync'
import { Empty, ErrorNote, PageHeader, Pager, StatusBadge } from '../components/ui'

const statuses = ['', 'ACTIVE', 'TRIALING', 'PAST_DUE', 'INCOMPLETE', 'CANCELED']

export function Subscriptions() {
  const [page, setPage] = useState(1)
  const [status, setStatus] = useState('')
  const [search, setSearch] = useState('')
  const { data, error } = useAsync(() => api.subscriptions({ page, status, search }), [page, status, search])

  return (
    <>
      <PageHeader title="Subscriptions">
        <input
          className="search"
          placeholder="Search email"
          value={search}
          onChange={(e) => {
            setSearch(e.target.value)
            setPage(1)
          }}
        />
        <select
          value={status}
          onChange={(e) => {
            setStatus(e.target.value)
            setPage(1)
          }}
        >
          {statuses.map((value) => (
            <option key={value} value={value}>
              {value ? value.replace('_', ' ').toLowerCase() : 'All statuses'}
            </option>
          ))}
        </select>
      </PageHeader>
      <ErrorNote error={error} />
      <div className="card table-card">
        <table>
          <thead>
            <tr>
              <th>Customer</th>
              <th>Plan</th>
              <th>Status</th>
              <th>Period end</th>
              <th>Provider</th>
            </tr>
          </thead>
          <tbody>
            {data?.items.map((item) => (
              <tr key={item.id}>
                <td>{item.user.email}</td>
                <td>
                  {item.plan.name}
                  <div className="muted small">
                    {money(item.plan.priceCents, item.plan.currency)} / {item.plan.interval}
                  </div>
                </td>
                <td>
                  <StatusBadge status={item.status} />
                  {item.cancelAtPeriodEnd && <div className="muted small">cancels at period end</div>}
                </td>
                <td>{date(item.currentPeriodEnd)}</td>
                <td className="muted">{item.provider}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {data && data.items.length === 0 && <Empty>No subscriptions yet</Empty>}
      </div>
      {data && <Pager page={data.page} pageSize={data.pageSize} total={data.total} onChange={setPage} />}
    </>
  )
}
