import { useState } from 'react'
import { api, getUser, type AdminUser } from '../lib/api'
import { date } from '../lib/format'
import { useAsync } from '../lib/useAsync'
import { Badge, Empty, ErrorNote, PageHeader, Pager, StatusBadge } from '../components/ui'

export function Users() {
  const [page, setPage] = useState(1)
  const [search, setSearch] = useState('')
  const [actionError, setActionError] = useState<Error | null>(null)
  const { data, error, setData } = useAsync(() => api.users({ page, search }), [page, search])
  const me = getUser()

  async function update(user: AdminUser, body: Partial<Pick<AdminUser, 'role' | 'disabled'>>) {
    setActionError(null)
    try {
      const updated = await api.updateUser(user.id, body)
      setData((current) =>
        current
          ? { ...current, items: current.items.map((item) => (item.id === updated.id ? updated : item)) }
          : current,
      )
    } catch (err) {
      setActionError(err as Error)
    }
  }

  return (
    <>
      <PageHeader title="Users">
        <input
          className="search"
          placeholder="Search email or name"
          value={search}
          onChange={(e) => {
            setSearch(e.target.value)
            setPage(1)
          }}
        />
      </PageHeader>
      <ErrorNote error={error ?? actionError} />
      <div className="card table-card">
        <table>
          <thead>
            <tr>
              <th>User</th>
              <th>Plan</th>
              <th>Devices</th>
              <th>Joined</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {data?.items.map((user) => (
              <tr key={user.id} className={user.disabled ? 'dimmed' : undefined}>
                <td>
                  <div className="strong">{user.name ?? user.email.split('@')[0]}</div>
                  <div className="muted small">{user.email}</div>
                </td>
                <td>
                  {user.subscription ? (
                    <>
                      {user.subscription.plan.name} <StatusBadge status={user.subscription.status} />
                    </>
                  ) : (
                    <span className="muted">Free</span>
                  )}
                  {user.role === 'ADMIN' && <Badge tone="purple">admin</Badge>}
                  {user.disabled && <Badge tone="red">disabled</Badge>}
                </td>
                <td>{user.devices}</td>
                <td>{date(user.createdAt)}</td>
                <td className="row-actions">
                  {user.id !== me?.id && (
                    <>
                      <button onClick={() => update(user, { role: user.role === 'ADMIN' ? 'USER' : 'ADMIN' })}>
                        {user.role === 'ADMIN' ? 'Make user' : 'Make admin'}
                      </button>
                      <button
                        className={user.disabled ? undefined : 'danger'}
                        onClick={() => update(user, { disabled: !user.disabled })}
                      >
                        {user.disabled ? 'Enable' : 'Disable'}
                      </button>
                    </>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {data && data.items.length === 0 && <Empty>No users found</Empty>}
      </div>
      {data && <Pager page={data.page} pageSize={data.pageSize} total={data.total} onChange={setPage} />}
    </>
  )
}
