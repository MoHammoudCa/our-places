import { useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { fmtDate, fmtScore, plural } from '../lib'
import { backend, useStore } from '../store'
import type { Show } from '../types'
import { BackButton, Chips, Icon, RefreshButton } from '../ui'
import { avgShow, blankShow, filmsFromVisits, KIND_LABEL, pickShow, posterColor } from '../watchlib'
import { Poster, usePosterFill } from '../Poster'

const KINDS = ['All', 'Movies', 'Series']
type Sort = 'recent' | 'rating' | 'name'

export function ShowCard({ show }: { show: Show }) {
  const { user, nameOf } = useStore()
  const entries = Object.entries(show.ratings).sort(([a], [b]) => Number(b === user.uid) - Number(a === user.uid))
  const sub = [show.year, show.genre, show.where].filter(Boolean).join(' · ')
  return (
    <Link to={`/watch/${show.id}`} className="card shadow show-card">
      <Poster show={show} />
      <span className="col grow">
        <span className="row"><span className="kind">{KIND_LABEL[show.kind]}</span>{show.watchedOn && <span className="small">{fmtDate(show.watchedOn)}</span>}</span>
        <span className="display tile-name">{show.title}</span>
        {sub && <span className="small">{sub}</span>}
        {show.status === 'watched' ? (
          <span className="small strong">
            {entries.length ? entries.map(([uid, r]) => `${uid === user.uid ? 'You' : nameOf(uid)} ★${fmtScore(r.score)}`).join('  ') : 'Not rated yet'}
          </span>
        ) : (
          <span className="small strong">Added by {show.addedBy === user.uid ? 'you' : nameOf(show.addedBy)}</span>
        )}
      </span>
    </Link>
  )
}

function Picker({ pool, onClose }: { pool: Show[]; onClose(): void }) {
  const [skipped, setSkipped] = useState<string[]>([])
  const [pickId, setPickId] = useState(() => pickShow(pool, [])?.id ?? null)
  const show = pool.find((s) => s.id === pickId)

  function another() {
    if (!pickId) return
    const skip = [...skipped, pickId]
    // once we've been through everything, start over
    const done = skip.length >= pool.length
    setSkipped(done ? [] : skip)
    setPickId(pickShow(pool, done ? [pickId] : skip)?.id ?? null)
  }

  if (!show) return null
  return (
    <div className="col gap">
      <div className="pick-card" style={{ background: posterColor(show) }}>
        {show.poster && <Poster show={show} className="pick-poster" />}
        <span className="kind">{KIND_LABEL[show.kind]}</span>
        <span className="display pick-name">{show.title}</span>
        <div className="row wrap centered">
          {show.year && <span className="fact">{show.year}</span>}
          {show.genre && <span className="fact">{show.genre}</span>}
          {show.where && <span className="fact">{show.where}</span>}
        </div>
        {show.note && <span className="strong">{show.note}</span>}
      </div>
      <Link className="btn big yellow" to={`/watch/${show.id}`}>Let's watch this</Link>
      <div className="row">
        <button className="btn grow" onClick={another} disabled={pool.length < 2}>Not this one</button>
        <button className="btn grow" onClick={onClose}>Close</button>
      </div>
    </div>
  )
}

export default function Watch() {
  const { shows, visits, places, user } = useStore()
  const [params, setParams] = useSearchParams()
  const tab = params.get('tab') === 'towatch' ? 'towatch' : 'watched'
  const [kind, setKind] = useState('All')
  const [query, setQuery] = useState('')
  const [sort, setSort] = useState<Sort>('recent')
  const [picking, setPicking] = useState(false)
  const [adding, setAdding] = useState(false)
  usePosterFill(shows)

  const cinemaIds = useMemo(() => new Set(places.filter((p) => p.category === 'Cinema').map((p) => p.id)), [places])
  const fromTrips = useMemo(() => filmsFromVisits(visits, cinemaIds, shows), [visits, cinemaIds, shows])

  const q = query.trim().toLowerCase()
  const inTab = shows.filter((s) => s.status === tab)
  const list = inTab.filter((s) =>
    (kind === 'All' || (kind === 'Movies') === (s.kind === 'movie')) &&
    (s.title.toLowerCase().includes(q) || s.genre.toLowerCase().includes(q)))
  list.sort((a, b) => {
    if (sort === 'name') return a.title.localeCompare(b.title)
    if (sort === 'rating') return (avgShow(b) ?? 0) - (avgShow(a) ?? 0)
    return (b.watchedOn || '').localeCompare(a.watchedOn || '') || b.createdAt - a.createdAt
  })

  const switchTab = (t: string) => {
    setPicking(false)
    setParams(t === 'towatch' ? { tab: 'towatch' } : {}, { replace: true })
  }

  async function addFromTrips() {
    setAdding(true)
    for (const f of fromTrips) {
      await backend.saveShow(null, { ...blankShow(user.uid), title: f.title, where: 'Cinema', watchedOn: f.date })
    }
    setAdding(false)
  }

  const watchedCount = shows.filter((s) => s.status === 'watched').length
  const toWatchCount = shows.length - watchedCount

  return (
    <div className="page">
      <div className="row">
        <BackButton to="/" />
        <h1 className="grow">Movies &amp; series</h1>
        <RefreshButton />
      </div>

      <div className="segmented">
        <button aria-pressed={tab === 'watched'} className={tab === 'watched' ? 'on' : ''} onClick={() => switchTab('watched')}>
          Watched ({watchedCount})
        </button>
        <button aria-pressed={tab === 'towatch'} className={tab === 'towatch' ? 'on' : ''} onClick={() => switchTab('towatch')}>
          To watch ({toWatchCount})
        </button>
      </div>

      {tab === 'towatch' && inTab.length > 0 && !picking && (
        <button className="btn big yellow" onClick={() => setPicking(true)}><Icon name="dice" size={24} />What do we watch?</button>
      )}
      {picking && <Picker pool={list.length ? list : inTab} onClose={() => setPicking(false)} />}

      <Link className="btn dashed" to={`/watch/add${tab === 'towatch' ? '?towatch=1' : ''}`}>
        <Icon name="plus" size={20} />{tab === 'towatch' ? 'Add something to watch' : 'Add a movie or series we watched'}
      </Link>

      {tab === 'watched' && fromTrips.length > 0 && (
        <div className="card dashed col gap">
          <span className="strong">Your cinema trips name {plural(fromTrips.length, 'film')} that aren't on this list yet.</span>
          <span className="small">{fromTrips.slice(0, 6).map((f) => f.title).join(', ')}{fromTrips.length > 6 ? '...' : ''}</span>
          <button className="btn yellow" disabled={adding} onClick={addFromTrips}>{adding ? 'Adding...' : `Add ${fromTrips.length === 1 ? 'it' : 'them all'}`}</button>
        </div>
      )}

      {inTab.length > 0 && (
        <>
          <Chips options={KINDS} value={kind} onChange={setKind} />
          <div className="row">
            <input className="input grow" type="search" aria-label="Search" placeholder="Search title or genre" value={query} onChange={(e) => setQuery(e.target.value)} />
            {tab === 'watched' && (
              <select className="input" aria-label="Sort by" value={sort} onChange={(e) => setSort(e.target.value as Sort)}>
                <option value="recent">Most recent</option>
                <option value="rating">Top rated</option>
                <option value="name">A to Z</option>
              </select>
            )}
          </div>
        </>
      )}

      {list.map((s) => <ShowCard key={s.id} show={s} />)}
      {inTab.length === 0 && (
        <p>{tab === 'watched' ? 'Nothing here yet. Add the last thing you watched together.' : 'Your to-watch list is empty. Add the next thing you want to see.'}</p>
      )}
      {inTab.length > 0 && list.length === 0 && <p>Nothing matches. Clear the search or pick another filter.</p>}
    </div>
  )
}
