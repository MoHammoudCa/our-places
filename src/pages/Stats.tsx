import { Link } from 'react-router-dom'
import { avgRating, categoryOf, fmtScore, isoDate, plural } from '../lib'
import { useStore } from '../store'

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

export default function Stats() {
  const { places, visits, stats, config } = useStore()
  const visited = places.filter((p) => p.status === 'visited')
  const total = visited.reduce((sum, p) => sum + (stats.get(p.id)?.count ?? 0), 0)

  const byCategory = config.categories
    .map((c) => ({
      ...c,
      n: visited.filter((p) => p.category === c.name).reduce((sum, p) => sum + (stats.get(p.id)?.count ?? 0), 0),
    }))
    .filter((c) => c.n > 0)
    .sort((a, b) => b.n - a.n)
  const maxCat = Math.max(1, ...byCategory.map((c) => c.n))

  // last seven months, oldest first
  const now = new Date()
  const months = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(now.getFullYear(), now.getMonth() - (6 - i), 1)
    const key = isoDate(d).slice(0, 7)
    const counted = config.togetherOnly ? visits.filter((v) => v.withWho === 'together' || v.withWho === 'friends' || v.withWho === 'family') : visits
    return { label: MONTHS[d.getMonth()], n: counted.filter((v) => v.date.startsWith(key)).length }
  })
  const maxMonth = Math.max(1, ...months.map((m) => m.n))

  const mostVisited = [...visited].sort((a, b) => (stats.get(b.id)?.count ?? 0) - (stats.get(a.id)?.count ?? 0)).slice(0, 3)
  const topRated = visited.filter((p) => avgRating(p) != null).sort((a, b) => avgRating(b)! - avgRating(a)!).slice(0, 3)

  return (
    <div className="page">
      <div className="col">
        <h1>Our stats</h1>
        {config.togetherOnly && <p>Counting only the visits you made together</p>}
      </div>

      <div className="grid2">
        <div className="card shadow col" style={{ background: '#FFE14D' }}>
          <span className="display huge">{visited.length}</span><span className="strong">{visited.length === 1 ? 'place' : 'places'}</span>
        </div>
        <div className="card shadow col" style={{ background: '#FF9EBB' }}>
          <span className="display huge">{total}</span><span className="strong">{total === 1 ? 'visit' : 'visits'}</span>
        </div>
      </div>

      {byCategory.length > 0 && (
        <div className="card col gap">
          <h2>By category</h2>
          <div className="col">
            {byCategory.map((c) => (
              <div key={c.name} className="bar-row">
                <span className="small strong bar-label">{c.name}</span>
                <span className="bar" style={{ width: `${Math.max((c.n / maxCat) * 62, 4)}%`, background: categoryOf(config, c.name).color }} />
                <span className="small strong">{c.n}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="card col gap">
        <h2>Visits per month</h2>
        <div className="columns">
          {months.map((m) => (
            <div key={m.label} className="column">
              <span className="small strong">{m.n}</span>
              <span className="column-bar" style={{ height: Math.round((m.n / maxMonth) * 84) + 4, background: m.n === maxMonth ? '#FFE14D' : '#A9BDFF' }} />
              <span className="small">{m.label}</span>
            </div>
          ))}
        </div>
      </div>

      {mostVisited.length > 0 && (
        <div className="card col gap">
          <h2>Most visited</h2>
          {mostVisited.map((p) => (
            <Link key={p.id} to={`/place/${p.id}`} className="row between">
              <span className="strong">{p.name}</span><span className="small">{plural(stats.get(p.id)?.count ?? 0, 'visit')}</span>
            </Link>
          ))}
        </div>
      )}

      {topRated.length > 0 && (
        <div className="card col gap">
          <h2>Top rated</h2>
          {topRated.map((p) => (
            <Link key={p.id} to={`/place/${p.id}`} className="row between">
              <span className="strong">{p.name}</span><span className="small">{fmtScore(Math.round(avgRating(p)! * 10) / 10)} out of 5</span>
            </Link>
          ))}
        </div>
      )}
    </div>
  )
}
