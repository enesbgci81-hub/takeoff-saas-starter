export function SignupChart({ data }: { data: { date: string; count: number }[] }) {
  const max = Math.max(1, ...data.map((day) => day.count))
  const width = 100 / data.length

  return (
    <svg className="chart" viewBox="0 0 100 40" preserveAspectRatio="none" role="img" aria-label="Signups per day">
      {data.map((day, index) => {
        const height = (day.count / max) * 36
        return (
          <rect
            key={day.date}
            x={index * width + width * 0.15}
            y={40 - height}
            width={width * 0.7}
            height={height}
            rx={0.6}
          >
            <title>{`${day.date}: ${day.count}`}</title>
          </rect>
        )
      })}
    </svg>
  )
}
