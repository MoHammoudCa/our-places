import { useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { fmtDate, fmtScore, today } from '../lib'
import { backend, useStore } from '../store'
import type { Show } from '../types'
import { BackButton } from '../ui'
import { KIND_LABEL, posterColor } from '../watchlib'
import { Poster, usePosterFill } from '../Poster'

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

export default function ShowPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { shows, user, nameOf } = useStore()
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
