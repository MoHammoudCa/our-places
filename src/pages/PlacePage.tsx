import { useState, type FormEvent } from 'react'
import { Link, useParams } from 'react-router-dom'
import { categoryOf, cleanUrl, igUrl, igSearchUrl, mapsSearchUrl, fmtDate, fmtScore, shareText, telHref, today, whatsappHref, WITH_WHO } from '../lib'
import { backend, useStore } from '../store'
import type { Place, Visit, WithWho } from '../types'
import { blankShow, findShow } from '../watchlib'
import { PhotoField, PhotoStrip } from '../Photo'
import { BackButton, Badge, Icon, StarInput, Stars } from '../ui'

function MyRating({ place }: { place: Place }) {
  const { user } = useStore()
  const mine = place.ratings[user.uid]
  const [editing, setEditing] = useState(false)
  const [score, setScore] = useState(mine?.score ?? 4)
  const [comment, setComment] = useState(mine?.comment ?? '')

  async function save(e: FormEvent) {
    e.preventDefault()
    await backend.setRating(place.id, user.uid, { score, comment: comment.trim(), updatedAt: Date.now() })
    setEditing(false)
  }

  if (editing) {
    return (
      <form className="card col gap rating-edit" onSubmit={save}>
        <div className="field">Your rating: {fmtScore(score)} out of 5
          <StarInput value={score} onChange={setScore} />
        </div>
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
          <span className="row"><Stars value={mine.score} /><span className="strong">{fmtScore(mine.score)}</span></span>
          {mine.comment && <span className="small">{mine.comment}</span>}
          <span className="small link">Change</span>
        </>
      ) : (
        <span className="strong link">Rate it</span>
      )}
    </button>
  )
}

function VisitForm({ place, visit, onDone }: { place: Place; visit?: Visit; onDone(): void }) {
  const { user, shows, canPhoto } = useStore()
  const [date, setDate] = useState(visit?.date ?? today())
  const [withWho, setWithWho] = useState<WithWho>(visit?.withWho ?? 'together')
  const [note, setNote] = useState(visit?.note ?? '')
  const [photo, setPhoto] = useState<string>() // see PhotoField
  const [confirmDelete, setConfirmDelete] = useState(false)

  async function save(e: FormEvent) {
    e.preventDefault()
    if (visit) {
      await backend.updateVisit(visit.id, { date, withWho, note: note.trim() })
      if (photo !== undefined) await backend.savePhoto(visit.id, photo)
      onDone()
      return
    }
    const visitId = await backend.addVisit({ placeId: place.id, date, withWho, note: note.trim(), createdBy: user.uid })
    if (photo) await backend.savePhoto(visitId, photo)
    // a film named on a cinema trip goes on the watched list too, ready to rate
    const film = note.trim()
    if (place.category === 'Cinema' && film) {
      const known = findShow(shows, film)
      if (!known) await backend.saveShow(null, { ...blankShow(user.uid), title: film, where: place.name, watchedOn: date })
      else if (known.status === 'towatch') {
        const { id, ...data } = known
        await backend.saveShow(id, { ...data, status: 'watched', watchedOn: date })
      }
    }
    if (place.status === 'wishlist') await backend.patchPlace(place.id, { status: 'visited' })
    onDone()
  }

  return (
    <form className="card col gap" style={{ background: '#FFE14D' }} onSubmit={save}>
      <h2>{visit ? 'Edit visit' : 'Log a visit'}</h2>
      <div className="row">
        <label className="field grow">Date
          <input className="input" type="date" required max={today()} value={date} onChange={(e) => setDate(e.target.value)} />
        </label>
        <label className="field grow">Who went
          <select className="input" value={withWho} onChange={(e) => setWithWho(e.target.value as WithWho)}>
            {Object.entries(WITH_WHO).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
          </select>
        </label>
      </div>
      <label className="field">Note
        <input className="input" value={note} placeholder={place.category === 'Cinema' ? 'Which film?' : 'Anything to remember?'} onChange={(e) => setNote(e.target.value)} />
      </label>
      {canPhoto && <PhotoField visitId={visit?.id} value={photo} onChange={setPhoto} />}
      <div className="row">
        <button className="btn grow" type="submit" style={{ background: '#fff' }}>{visit ? 'Save changes' : 'Save visit'}</button>
        <button className="btn grow" type="button" onClick={onDone}>Cancel</button>
      </div>
      {visit && (
        <button className="btn" type="button" style={{ background: confirmDelete ? '#FF9EBB' : '#fff' }}
          onClick={async () => { if (!confirmDelete) return setConfirmDelete(true); await backend.deleteVisit(visit.id); onDone() }}>
          {confirmDelete ? 'Tap again to delete this visit' : 'Delete this visit'}
        </button>
      )}
    </form>
  )
}

// Call, Map, Menu and Instagram; when the place has branches, pick which one first
function PlaceLinks({ place }: { place: Place }) {
  const key = `ourplaces.branch.${place.id}`
  const [picked, setPicked] = useState(() => Number(localStorage.getItem(key)) || 0)
  const branch = place.branches[Math.min(picked, place.branches.length - 1)]
  const phone = branch?.phone || place.phone
  const maps = cleanUrl(branch?.mapsUrl || place.mapsUrl)
  const menu = cleanUrl(place.menuUrl)
  const ig = igUrl(place.instagram)
  // a dashed button is a link we don't have yet: it searches for the place, or opens the edit page
  const edit = `/place/${place.id}/edit`
  const where = [place.name, branch?.name || place.area, 'Lebanon'].filter(Boolean).join(' ')
  const hasMenu = ['Food', 'Dessert', 'Coffee', 'Bakery'].includes(place.category)
  const pick = (i: number) => { setPicked(i); localStorage.setItem(key, String(i)) }

  return (
    <>
      {place.branches.length > 1 && (
        <label className="field">Branch
          <select className="input" value={Math.min(picked, place.branches.length - 1)} onChange={(e) => pick(Number(e.target.value))}>
            {place.branches.map((b, i) => <option key={i} value={i}>{b.name || `Branch ${i + 1}`}</option>)}
          </select>
        </label>
      )}
      <div className="grid2">
        {phone
          ? <a className="btn grow" href={telHref(phone)}><Icon name="phone" size={20} />Call</a>
          : <Link className="btn grow dashed" to={edit}><Icon name="phone" size={20} />Add phone</Link>}
        <a className={'btn grow' + (maps ? '' : ' dashed')} href={maps || mapsSearchUrl(where)} target="_blank" rel="noreferrer">
          <Icon name="pin" size={20} />Map
        </a>
        {menu
          ? <a className="btn grow" href={menu} target="_blank" rel="noreferrer"><Icon name="menu" size={20} />Menu</a>
          : hasMenu && <Link className="btn grow dashed" to={edit}><Icon name="menu" size={20} />Add menu</Link>}
        <a className={'btn grow' + (ig ? '' : ' dashed')} href={ig || igSearchUrl(place.name)} target="_blank" rel="noreferrer">
          <Icon name="camera" size={20} />Instagram
        </a>
      </div>
      {phone && <p className="small">Phone: {phone}{branch?.name && place.branches.length > 1 ? ` (${branch.name})` : ''}</p>}
    </>
  )
}

export default function PlacePage() {
  const { id } = useParams()
  const { places, stats, config, user, nameOf, photos } = useStore()
  const [logging, setLogging] = useState(false)
  const [showAll, setShowAll] = useState(false)
  const [editing, setEditing] = useState<string | null>(null)

  const place = places.find((p) => p.id === id)
  if (!place) return <div className="page"><h1>Place not found</h1><Link className="btn" to="/">Back to places</Link></div>

  const cat = categoryOf(config, place.category)
  const s = stats.get(place.id)
  const visits = s?.visits ?? []
  const shown = showAll ? visits : visits.slice(0, 5)
  const others = Object.entries(place.ratings).filter(([uid]) => uid !== user.uid)
  const sub = [place.category, place.priceLevel > 0 && '$'.repeat(place.priceLevel), place.area].filter(Boolean).join(', ')

  return (
    <>
      <div className="place-head" style={{ background: cat.color }}>
        <div className="row between">
          <BackButton />
          <Link className="chip" to={`/place/${place.id}/edit`}>Edit</Link>
        </div>
        <div className="row">
          <Badge category={cat} size={52} rotate={-8} />
          <div className="col">
            <h1>{place.name}</h1>
            <span className="strong">{sub}</span>
          </div>
        </div>
      </div>

      <div className="page tight-top">
        <PlaceLinks place={place} />
        <a className="btn" style={{ background: '#7CE0C3' }} href={whatsappHref(shareText(place, visits.length))} target="_blank" rel="noreferrer">
          <Icon name="share" size={20} />Share on WhatsApp
        </a>

        {place.status === 'wishlist' ? (
          <div className="card dashed col">
            <span className="small strong">On the want-to-go list</span>
            <span>Added by {place.addedBy === user.uid ? 'you' : nameOf(place.addedBy)}{place.wishSource && `. ${place.wishSource}`}</span>
          </div>
        ) : (
          <div className="grid3">
            <div className="card col"><span className="display stat">{s?.count ?? 0}</span><span className="small">{s?.count === 1 ? 'visit' : 'visits'}</span></div>
            <div className="card col"><span className="display stat">{s?.last ? fmtDate(s.last) : 'None'}</span><span className="small">last visit</span></div>
            <div className="card col"><span className="display stat">{visits.length ? fmtDate(visits[visits.length - 1].date) : 'None'}</span><span className="small">first visit</span></div>
          </div>
        )}

        {place.category === 'Cinema' && (
          <Link className="btn big" style={{ background: '#fff' }} to="/watch"><Icon name="film" size={24} />Our movies &amp; series</Link>
        )}

        {logging ? (
          <VisitForm place={place} onDone={() => setLogging(false)} />
        ) : (
          <button className="btn big yellow" onClick={() => setLogging(true)}>We went</button>
        )}

        <div className="grid2 ratings">
          <MyRating place={place} />
          {others.map(([uid, r]) => (
            <div key={uid} className="card col">
              <span className="small strong">{nameOf(uid)}</span>
              <span className="row"><Stars value={r.score} /><span className="strong">{fmtScore(r.score)}</span></span>
              {r.comment && <span className="small">{r.comment}</span>}
            </div>
          ))}
        </div>

        {place.orderNote && (
          <div className="card dashed col">
            <span className="small strong">What to order</span>
            <span>{place.orderNote}</span>
          </div>
        )}

        {place.tags.length > 0 && (
          <div className="row wrap">{place.tags.map((t) => <span key={t} className="fact">{t}</span>)}</div>
        )}

        <PhotoStrip visits={visits} />

        {visits.length > 0 && (
          <div className="col">
            <div className="row between">
              <h2>Visits</h2>
              {visits.length > 5 && (
                <button className="link small strong plain" onClick={() => setShowAll(!showAll)}>{showAll ? 'Show fewer' : `See all ${visits.length}`}</button>
              )}
            </div>
            {shown.map((v) => editing === v.id ? (
              <VisitForm key={v.id} place={place} visit={v} onDone={() => setEditing(null)} />
            ) : (
              <button key={v.id} type="button" className="visit plain" style={{ width: '100%', textAlign: 'left' }}
                aria-label={`Edit the visit on ${fmtDate(v.date)}`} onClick={() => setEditing(v.id)}>
                <span className="strong">{fmtDate(v.date)}</span>
                <span className="small grow">{v.note}</span>
                {photos[v.id] && <Icon name="picture" size={18} label="Has a photo" />}
                <span className="tag" style={{ background: v.withWho === 'together' ? '#7CE0C3' : '#fff' }}>{WITH_WHO[v.withWho] ?? v.withWho}</span>
                <Icon name="pencil" size={16} />
              </button>
            ))}
          </div>
        )}

        <button className="btn" aria-pressed={place.neverAgain} onClick={() => backend.patchPlace(place.id, { neverAgain: !place.neverAgain })}>
          {place.neverAgain ? 'Marked never again. Tap to undo' : 'Never again'}
        </button>
      </div>
    </>
  )
}
