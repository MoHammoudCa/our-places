import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { categoryOf, cleanUrl, daysSince, pickCandidates, pickOne, plural, telHref, type PickMode } from '../lib'
import { useStore } from '../store'
import { averageText, BackButton, Badge, Chips, Icon } from '../ui'

const MODES: { id: PickMode; label: string }[] = [
  { id: 'favourite', label: 'A favourite' },
  { id: 'while', label: 'Been a while' },
  { id: 'new', label: 'Something new' },
]

export default function Pick() {
  const { places, stats, config, nameOf, user } = useStore()
  const [params] = useSearchParams()
  const [mode, setMode] = useState<PickMode>(params.get('mode') === 'new' ? 'new' : 'while')
  const [category, setCategory] = useState('All')
  const [pickId, setPickId] = useState<string | null>(null)
  const [skipped, setSkipped] = useState<string[]>([])

  const candidates = pickCandidates(places, stats, mode, category)

  // new filters mean a fresh pick
  useEffect(() => {
    setSkipped([])
    setPickId(pickOne(candidates, stats, [])?.id ?? null)
  }, [mode, category])

  function another() {
    if (!pickId) return
    const skip = [...skipped, pickId]
    // once we've been through everything, start over
    const next = pickOne(candidates, stats, skip.length >= candidates.length ? [pickId] : skip)
    setSkipped(skip.length >= candidates.length ? [] : skip)
    setPickId(next?.id ?? null)
  }

  const place = places.find((p) => p.id === pickId)
  const used = config.categories.map((c) => c.name).filter((name) => places.some((p) => p.category === name))
  const cat = place && categoryOf(config, place.category)
  const s = place && stats.get(place.id)

  let reason = ''
  if (place) {
    if (mode === 'new') reason = `On the list, added by ${place.addedBy === user.uid ? 'you' : nameOf(place.addedBy)}`
    else if (mode === 'favourite') reason = averageText(place)
    else if (s?.last) reason = `${plural(daysSince(s.last), 'day')} since your last visit`
  }

  return (
    <div className="page">
      <div className="row"><BackButton to="/" /><h1>Tonight's pick</h1></div>
      <Chips options={['All', ...used]} value={category} onChange={setCategory} />
      <div className="chips">
        {MODES.map((m) => (
          <button key={m.id} className={'chip tight' + (m.id === mode ? ' on' : '')} aria-pressed={m.id === mode} onClick={() => setMode(m.id)}>
            {m.label}
          </button>
        ))}
      </div>

      {place && cat ? (
        <>
          <div className="pick-card" style={{ background: cat.color }}>
            <Badge category={cat} size={68} />
            <span className="display pick-name">{place.name}</span>
            {reason && <span className="strong">{reason}</span>}
            <div className="row wrap centered">
              <span className="fact">{place.category}</span>
              {place.status === 'visited' && <span className="fact">{plural(s?.count ?? 0, 'visit')}</span>}
              {place.priceLevel > 0 && <span className="fact">{'$'.repeat(place.priceLevel)}</span>}
              {place.area && <span className="fact">{place.area}</span>}
            </div>
            {(place.phone || cleanUrl(place.menuUrl)) && (
              <div className="row wrap centered">
                {place.phone && <a className="btn small-btn" href={telHref(place.phone)}><Icon name="phone" size={18} />Call</a>}
                {cleanUrl(place.menuUrl) && (
                  <a className="btn small-btn" href={cleanUrl(place.menuUrl)} target="_blank" rel="noreferrer"><Icon name="menu" size={18} />Menu</a>
                )}
              </div>
            )}
          </div>
          <Link className="btn big yellow" to={`/place/${place.id}`}>We're going</Link>
          <button className="btn" onClick={another} disabled={candidates.length < 2}>Not this one</button>
          <p className="small centered-text">Places marked never again are skipped.</p>
        </>
      ) : (
        <div className="card dashed col gap">
          <h2>Nothing fits</h2>
          <p>
            {mode === 'new' && 'Your want-to-go list has nothing in this category yet.'}
            {mode === 'favourite' && 'No place here is rated 4 or higher yet. Rate a few places first.'}
            {mode === 'while' && "You've been everywhere here in the last two months."}
          </p>
        </div>
      )}
    </div>
  )
}
