import { useEffect, useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { fmtDate, fmtScore, today } from '../lib'
import { backend, useStore } from '../store'
import type { Show } from '../types'
import { BackButton, Icon } from '../ui'
import { KIND_LABEL, posterColor } from '../watchlib'
import { Poster, usePosterFill } from '../Poster'
import { imdbCandidates, type Candidate } from '../posters'

function MyShowRating({ show }: { show: Show }) {
  const { user } = useStore()
  const mine = show.ratings[user.uid]
  const [editing, setEditing] = useState(false)
  const [score, setScore] = useState(mine?.score ?? 4)
  const [comment, setComment] = useState(mine?.comment ?? '')

  async function save(e: FormEvent) {
    e.preventDefault()
    const { id, ...data } = show
    await backend.saveShow(id, { ...data, ratings: { ...show.ratings, [user.uid]: { score, comment: comment.trim(), updatedAt: Date.now() } } })
    setEditing(false)
  }

  if (editing) {
    return (
      <form className="card col gap rating-edit" onSubmit={save}>
        <label className="field">Your rating: {fmtScore(score)} out of 5
          <input type="range" min="1" max="5" step="0.5" value={score} onChange={(e) => setScore(Number(e.target.value))} />
        </label>
        <label className="field">Comment
          <textarea className="input" rows={2} value={comment} placeholder="What did you think?" onChange={(e) => setComment(e.target.value)} />
        </label>
        <div className="row">
          <button className="btn yellow grow" type="submit">Save rating</button>
          <button className="btn grow" type="button" onClick={() => setEditing(false)}>Cancel</button>
        </div>
      </form>
    )
  }

  return (
    <button className="card col rating" onClick={() => setEditing(true)}>
      <span className="small strong">You</span>
      {mine ? (
        <>
          <span><span className="display score">{fmtScore(mine.score)}</span> <span className="small">out of 5</span></span>
          {mine.comment && <span className="small">{mine.comment}</span>}
          <span className="small link">Change</span>
        </>
      ) : (
        <span className="strong link">Rate it</span>
      )}
    </button>
  )
}

// when the poster found by itself is the wrong film, pick the right one from IMDb's list
function PosterChooser({ show, onDone }: { show: Show; onDone(): void }) {
  const [query, setQuery] = useState(show.title)
  const [list, setList] = useState<Candidate[] | null>(null)
  const [failed, setFailed] = useState(false)

  async function search(q: string) {
    setList(null)
    setFailed(false)
    try { setList(await imdbCandidates(q)) } catch { setFailed(true) }
  }
  useEffect(() => { search(show.title) }, [show.title])

  async function choose(c: Candidate | null) {
    const { id, ...data } = show
    await backend.saveShow(id, c
      ? { ...data, poster: c.poster, imdb: c.imdb, year: c.year || data.year, kind: c.kind, posterFrom: 'manual', posterChecked: Date.now() }
      : { ...data, poster: '', posterFrom: 'manual', posterChecked: Date.now() })
    onDone()
  }

  return (
    <div className="card col gap">
      <div className="row between"><h2>Pick the right one</h2><button className="plain" aria-label="Close" onClick={onDone}><Icon name="x" /></button></div>
      <form className="row" onSubmit={(e) => { e.preventDefault(); search(query) }}>
        <input className="input grow" value={query} aria-label="Search IMDb" onChange={(e) => setQuery(e.target.value)} />
        <button className="btn" type="submit">Search</button>
      </form>
      {failed && <p className="small strong">Couldn't reach IMDb. Check your connection and try again.</p>}
      {!list && !failed && <p className="small">Looking on IMDb...</p>}
      {list && !list.length && <p className="small">IMDb has nothing by that name. Try fewer words.</p>}
      {list && list.length > 0 && (
        <div className="choices">
          {list.map((c) => (
            <button key={c.imdb} className={'choice' + (c.poster === show.poster ? ' on' : '')} onClick={() => choose(c)}>
              <img src={c.poster} alt="" loading="lazy" referrerPolicy="no-referrer" />
              <span className="strong small">{c.title}</span>
              <span className="small">{[c.year, c.type].filter(Boolean).join(' · ')}</span>
            </button>
          ))}
        </div>
      )}
      <button className="btn" onClick={() => choose(null)}>No poster</button>
    </div>
  )
}

export default function ShowPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { shows, user, nameOf } = useStore()
  const [choosing, setChoosing] = useState(false)
  const show = shows.find((s) => s.id === id)
  // a title opened straight from a link gets its poster looked up here too
  usePosterFill(show ? [show] : [])
  if (!show) return <div className="page"><h1>Not found</h1><Link className="btn" to="/watch">Back to movies</Link></div>

  const others = Object.entries(show.ratings).filter(([uid]) => uid !== user.uid)
  const facts = [show.year, show.genre, show.where].filter(Boolean)

  async function watchedIt() {
    const { id: showId, ...data } = show!
    await backend.saveShow(showId, { ...data, status: 'watched', watchedOn: today() })
  }

  async function backToList() {
    const { id: showId, ...data } = show!
    await backend.saveShow(showId, { ...data, status: 'towatch' })
    navigate('/watch?tab=towatch', { replace: true })
  }

  return (
    <>
      <div className="place-head" style={{ background: posterColor(show) }}>
        <div className="row between">
          <BackButton />
          <Link className="chip" to={`/watch/${show.id}/edit`}>Edit</Link>
        </div>
        <div className="row" style={{ alignItems: 'flex-end', gap: 14 }}>
          {show.poster && <Poster show={show} className="poster big" />}
          <div className="col">
          <span><span className="kind">{KIND_LABEL[show.kind]}</span></span>
          <h1>{show.title}</h1>
          {facts.length > 0 && <span className="strong">{facts.join(' · ')}</span>}
          </div>
        </div>
      </div>

      <div className="page tight-top">
        {choosing ? (
          <PosterChooser show={show} onDone={() => setChoosing(false)} />
        ) : (
          <button className="link small strong plain" style={{ alignSelf: 'flex-start' }} onClick={() => setChoosing(true)}>
            {show.poster ? 'Wrong poster? Pick the right one' : 'Find a poster'}
          </button>
        )}
        {show.status === 'towatch' ? (
          <>
            <div className="card dashed col">
              <span className="small strong">On the to-watch list</span>
              <span>Added by {show.addedBy === user.uid ? 'you' : nameOf(show.addedBy)}</span>
            </div>
            <button className="btn big yellow" onClick={watchedIt}>We watched it</button>
          </>
        ) : (
          <>
            {show.watchedOn && <p className="strong">Watched on {fmtDate(show.watchedOn)}</p>}
            <div className="grid2 ratings">
              <MyShowRating show={show} />
              {others.map(([uid, r]) => (
                <div key={uid} className="card col">
                  <span className="small strong">{nameOf(uid)}</span>
                  <span><span className="display score">{fmtScore(r.score)}</span> <span className="small">out of 5</span></span>
                  {r.comment && <span className="small">{r.comment}</span>}
                </div>
              ))}
            </div>
          </>
        )}

        {show.note && (
          <div className="card dashed col">
            <span className="small strong">Notes</span>
            <span>{show.note}</span>
          </div>
        )}

        {show.status === 'watched' && (
          <button className="btn" onClick={backToList}>Want to watch it again</button>
        )}
      </div>
    </>
  )
}
