import { useState, type FormEvent } from 'react'
import { api } from '../lib/api'
import { dateTime } from '../lib/format'
import { useAsync } from '../lib/useAsync'
import { Empty, ErrorNote, PageHeader, Pager } from '../components/ui'

const audiences = [
  { value: 'all', label: 'Everyone' },
  { value: 'subscribers', label: 'Paying subscribers' },
  { value: 'user', label: 'One user' },
]

export function Push() {
  const [page, setPage] = useState(1)
  const history = useAsync(() => api.campaigns({ page }), [page])

  const [title, setTitle] = useState('')
  const [body, setBody] = useState('')
  const [audience, setAudience] = useState('all')
  const [userId, setUserId] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<Error | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

  async function submit(event: FormEvent) {
    event.preventDefault()
    setBusy(true)
    setError(null)
    setNotice(null)
    try {
      const campaign = await api.sendPush({
        title,
        body,
        audience,
        userId: audience === 'user' ? userId.trim() : undefined,
      })
      setNotice(`Sent to ${campaign.sentCount} device${campaign.sentCount === 1 ? '' : 's'}`)
      setTitle('')
      setBody('')
      setPage(1)
      history.reload()
    } catch (err) {
      setError(err as Error)
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <PageHeader title="Push notifications" />
      <div className="split">
        <form className="card form" onSubmit={submit}>
          <h2>New notification</h2>
          <label>
            Title
            <input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={100} required />
          </label>
          <label>
            Message
            <textarea value={body} onChange={(e) => setBody(e.target.value)} maxLength={500} rows={4} required />
          </label>
          <label>
            Send to
            <select value={audience} onChange={(e) => setAudience(e.target.value)}>
              {audiences.map((item) => (
                <option key={item.value} value={item.value}>
                  {item.label}
                </option>
              ))}
            </select>
          </label>
          {audience === 'user' && (
            <label>
              User id
              <input value={userId} onChange={(e) => setUserId(e.target.value)} required />
            </label>
          )}
          <ErrorNote error={error} />
          {notice && <div className="success-note">{notice}</div>}
          <button className="primary" disabled={busy}>
            {busy ? 'Sending...' : 'Send'}
          </button>
        </form>

        <section className="card table-card">
          <h2>History</h2>
          <ErrorNote error={history.error} />
          <table>
            <thead>
              <tr>
                <th>Notification</th>
                <th>Audience</th>
                <th>Delivered</th>
                <th>Sent</th>
              </tr>
            </thead>
            <tbody>
              {history.data?.items.map((item) => (
                <tr key={item.id}>
                  <td>
                    <div className="strong">{item.title}</div>
                    <div className="muted small clamp">{item.body}</div>
                  </td>
                  <td>{item.audience}</td>
                  <td>
                    {item.sentCount}
                    {item.failedCount > 0 && <span className="muted small"> ({item.failedCount} failed)</span>}
                  </td>
                  <td className="muted small">{dateTime(item.createdAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {history.data && history.data.items.length === 0 && <Empty>Nothing sent yet</Empty>}
          {history.data && (
            <Pager
              page={history.data.page}
              pageSize={history.data.pageSize}
              total={history.data.total}
              onChange={setPage}
            />
          )}
        </section>
      </div>
    </>
  )
}
