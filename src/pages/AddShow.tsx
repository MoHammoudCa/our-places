import { useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { today } from '../lib'
import { backend, useStore } from '../store'
import { BackButton } from '../ui'
import { blankShow, findShow } from '../watchlib'

const WHERE = ['Cinema', 'Netflix', 'At home', 'Shahid', 'Disney+', 'Prime Video', 'Apple TV+', 'OSN+']

export default function AddShow() {
  const { id } = useParams()
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const { shows, user } = useStore()
  const existing = shows.find((s) => s.id === id)

  const [form, setForm] = useState(() => {
    if (existing) {
      const { id: _id, ...data } = existing
      return data
    }
    const towatch = params.has('towatch')
    return { ...blankShow(user.uid), status: towatch ? 'towatch' as const : 'watched' as const, watchedOn: towatch ? '' : today() }
  })
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [saving, setSaving] = useState(false)

  if (id && !existing) return <div className="page"><h1>Not found</h1><Link className="btn" to="/watch">Back to movies</Link></div>

  const set = <K extends keyof typeof form>(key: K, value: (typeof form)[K]) => setForm((f) => ({ ...f, [key]: value }))
  const title = form.title.trim()
  const twin = findShow(shows.filter((s) => s.id !== id), title)

  async function save(e: FormEvent) {
    e.preventDefault()
    if (!title || saving) return
    setSaving(true)
    // a new title, or one that changed, gets its poster looked up again (unless a link was pasted)
    const same = existing && existing.title === title && existing.kind === form.kind && existing.year === form.year.trim()
    const pasted = form.poster && form.poster !== existing?.poster
    const poster = pasted
      ? { poster: form.poster ?? '', posterChecked: Date.now(), posterFrom: 'manual' }
      : same ? {} : { poster: '', posterChecked: undefined, posterFrom: undefined }
    const savedId = await backend.saveShow(id ?? null, {
      ...form, ...poster, title, year: form.year.trim(), genre: form.genre.trim(), where: form.where.trim(), note: form.note.trim(),
      watchedOn: form.status === 'watched' ? form.watchedOn : '',
    })
    navigate(`/watch/${savedId}`, { replace: true })
  }

  async function remove() {
    if (!existing) return
    await backend.deleteShow(existing.id)
    navigate(existing.status === 'towatch' ? '/watch?tab=towatch' : '/watch', { replace: true })
  }

  const seg = (on: boolean) => (on ? 'on' : '')

  return (
    <form className="page" onSubmit={save}>
      <div className="row">
        <BackButton />
        <h1>{existing ? 'Edit' : 'Add a movie or series'}</h1>
      </div>

      <div className="segmented">
        <button type="button" aria-pressed={form.kind === 'movie'} className={seg(form.kind === 'movie')} onClick={() => set('kind', 'movie')}>Movie</button>
        <button type="button" aria-pressed={form.kind === 'series'} className={seg(form.kind === 'series')} onClick={() => set('kind', 'series')}>Series</button>
      </div>
      <div className="segmented">
        <button type="button" aria-pressed={form.status === 'watched'} className={seg(form.status === 'watched')}
          onClick={() => setForm((f) => ({ ...f, status: 'watched', watchedOn: f.watchedOn || today() }))}>We watched it</button>
        <button type="button" aria-pressed={form.status === 'towatch'} className={seg(form.status === 'towatch')} onClick={() => set('status', 'towatch')}>Want to watch</button>
      </div>

      <label className="field">Title
        <input className="input" required value={form.title} placeholder="What is it called?" onChange={(e) => set('title', e.target.value)} />
      </label>
      {twin && <p className="small strong">You already have <Link className="link" to={`/watch/${twin.id}`}>{twin.title}</Link> saved.</p>}

      <div className="row">
        <label className="field grow">Year
          <input className="input" inputMode="numeric" value={form.year} placeholder="2024" onChange={(e) => set('year', e.target.value)} />
        </label>
        <label className="field grow">Genre
          <input className="input" value={form.genre} placeholder="Comedy, horror..." onChange={(e) => set('genre', e.target.value)} />
        </label>
      </div>

      {form.status === 'watched' && (
        <label className="field">When did you watch it?
          <input className="input" type="date" max={today()} value={form.watchedOn} onChange={(e) => set('watchedOn', e.target.value)} />
        </label>
      )}

      <div className="field">{form.status === 'watched' ? 'Where did you watch it?' : 'Where can you watch it?'}
        <div className="chips wrap">
          {WHERE.map((w) => (
            <button key={w} type="button" className={'chip tight' + (form.where === w ? ' on' : '')} aria-pressed={form.where === w}
              onClick={() => set('where', form.where === w ? '' : w)}>{w}</button>
          ))}
        </div>
        <input className="input" value={form.where} placeholder="Or type it" onChange={(e) => set('where', e.target.value)} />
      </div>

      {existing && (
        <label className="field">Poster
          <input className="input" inputMode="url" value={form.poster ?? ''} placeholder="Found by itself, or paste an image link" onChange={(e) => set('poster', e.target.value.trim())} />
        </label>
      )}

      <label className="field">Notes
        <textarea className="input" rows={2} value={form.note}
          placeholder={form.kind === 'series' ? 'Which season are you on?' : 'Who recommended it, anything to remember'}
          onChange={(e) => set('note', e.target.value)} />
      </label>

      <button className="btn big yellow" type="submit" disabled={!title || saving}>{existing ? 'Save changes' : 'Add it'}</button>

      {existing && (confirmDelete ? (
        <div className="card dashed col gap">
          <span className="strong">Delete {existing.title} and its ratings?</span>
          <div className="row">
            <button className="btn grow" type="button" style={{ background: '#FF9EBB' }} onClick={remove}>Delete</button>
            <button className="btn grow" type="button" onClick={() => setConfirmDelete(false)}>Keep it</button>
          </div>
        </div>
      ) : (
        <button className="btn" type="button" onClick={() => setConfirmDelete(true)}>Delete</button>
      ))}
    </form>
  )
}
