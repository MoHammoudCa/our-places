import { useState } from 'react'
import { Link } from 'react-router-dom'
import { avgRating } from '../lib'
import { useStore } from '../store'
import { Chips, Icon, PlaceTile, RefreshButton } from '../ui'

type Sort = 'visits' | 'recent' | 'rating' | 'name'

export default function Home() {
  const { places, stats, config } = useStore()
  const [category, setCategory] = useState('All')
  const [query, setQuery] = useState('')
  const [sort, setSort] = useState<Sort>('visits')

  const visited = places.filter((p) => p.status === 'visited')
  const used = config.categories.map((c) => c.name).filter((name) => visited.some((p) => p.category === name))

  const q = query.trim().toLowerCase()
  const list = visited.filter((p) => (category === 'All' || p.category === category) && p.name.toLowerCase().includes(q))
  list.sort((a, b) => {
    if (sort === 'name') return a.name.localeCompare(b.name)
    if (sort === 'rating') return (avgRating(b) ?? 0) - (avgRating(a) ?? 0)
    if (sort === 'recent') return (stats.get(b.id)?.last ?? '').localeCompare(stats.get(a.id)?.last ?? '')
    return (stats.get(b.id)?.count ?? 0) - (stats.get(a.id)?.count ?? 0)
  })

  return (
    <div className="page">
      <div className="row between">
        <h1>Where to tonight?</h1>
        <div className="row"><RefreshButton /><Link className="round" to="/settings" aria-label="Settings"><Icon name="gear" /></Link></div>
      </div>

      <Link className="btn big yellow" to="/pick"><Icon name="dice" size={24} />Pick for us</Link>

      {visited.length === 0 ? (
        <div className="card dashed col gap">
          <h2>No places yet</h2>
          <p>Add the first one, or load your history from the expense file in Settings.</p>
          <div className="row wrap">
            <Link className="btn" to="/add">Add a place</Link>
            <Link className="btn" to="/settings">Open Settings</Link>
          </div>
        </div>
      ) : (
        <>
          <Chips options={['All', ...used]} value={category} onChange={setCategory} />
          {category === 'Cinema' && (
            <Link className="btn" to="/watch"><Icon name="film" size={20} />Movies &amp; series we watched</Link>
          )}
          <div className="row">
            <input
              className="input grow" type="search" aria-label="Search places"
              placeholder={`Search ${visited.length} places`} value={query} onChange={(e) => setQuery(e.target.value)}
            />
            <select className="input" aria-label="Sort by" value={sort} onChange={(e) => setSort(e.target.value as Sort)}>
              <option value="visits">Most visited</option>
              <option value="recent">Most recent</option>
              <option value="rating">Top rated</option>
              <option value="name">A to Z</option>
            </select>
          </div>
          {list.length ? (
            <div className="tiles">{list.map((p) => <PlaceTile key={p.id} place={p} />)}</div>
          ) : (
            <p>Nothing matches. Clear the search or pick another category.</p>
          )}
        </>
      )}
    </div>
  )
}
