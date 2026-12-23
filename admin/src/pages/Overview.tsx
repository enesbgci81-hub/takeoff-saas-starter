import { api } from '../lib/api'
import { money } from '../lib/format'
import { useAsync } from '../lib/useAsync'
import { ErrorNote, PageHeader, Stat } from '../components/ui'
import { SignupChart } from '../components/SignupChart'

export function Overview() {
  const { data, error } = useAsync(api.stats, [])

  return (
    <>
      <PageHeader title="Overview" />
      <ErrorNote error={error} />
      {data && (
        <>
          <div className="stats">
            <Stat label="Users" value={data.users} hint={`+${data.newUsersThisWeek} this week`} />
            <Stat label="Active subscriptions" value={data.activeSubscriptions} />
            <Stat label="MRR" value={money(data.mrrCents)} hint="yearly plans counted monthly" />
            <Stat label="Push devices" value={data.devices} />
          </div>
          <section className="card">
            <h2>Signups, last 30 days</h2>
            <SignupChart data={data.signups} />
          </section>
        </>
      )}
    </>
  )
}
