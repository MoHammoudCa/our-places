import { useEffect, useRef, useState, type ChangeEvent } from 'react'
import { fmtDate } from './lib'
import { loadPhoto, shrinkPhoto } from './photos'
import { useStore } from './store'
import type { Visit } from './types'
import { Icon } from './ui'

// a visit's photo; it's only fetched once it scrolls into view
export function Photo({ visitId, version, alt }: { visitId: string; version: string; alt: string }) {
  const box = useRef<HTMLSpanElement>(null)
  const [data, setData] = useState('')
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    let gone = false
    setData('')
    setFailed(false)
    const seen = new IntersectionObserver((entries) => {
      if (!entries.some((e) => e.isIntersecting)) return
      seen.disconnect()
      loadPhoto(visitId, version).then((d) => { if (!gone) setData(d) }, () => { if (!gone) setFailed(true) })
    }, { rootMargin: '120px' })
    if (box.current) seen.observe(box.current)
    return () => { gone = true; seen.disconnect() }
  }, [visitId, version])

  return (
    <span className="photo" ref={box}>
      {data ? <img src={data} alt={alt} /> : <span className="small">{failed ? "Couldn't load it" : 'Loading...'}</span>}
    </span>
  )
}

// the photos of a place in a row, newest first; tap one to see it large
export function PhotoStrip({ visits }: { visits: Visit[] }) {
  const { photos } = useStore()
  const [open, setOpen] = useState<Visit | null>(null)
  const dialog = useRef<HTMLDialogElement>(null)
  const withPhoto = visits.filter((v) => photos[v.id])

  useEffect(() => { if (open) dialog.current?.showModal() }, [open])
  if (!withPhoto.length) return null

  return (
    <div className="col gap">
      <h2>Photos</h2>
      <div className="photo-strip">
        {withPhoto.map((v, i) => (
          <button key={v.id} type="button" className="polaroid" style={{ transform: `rotate(${i % 2 ? 1.5 : -1.5}deg)` }}
            aria-label={`Open the photo from ${fmtDate(v.date)}`} onClick={() => setOpen(v)}>
            <Photo visitId={v.id} version={photos[v.id]} alt="" />
            <span className="small strong">{fmtDate(v.date)}</span>
          </button>
        ))}
      </div>
      {open && photos[open.id] && (
        <dialog ref={dialog} className="photo-large" onClose={() => setOpen(null)} onClick={() => dialog.current?.close()}>
          <Photo visitId={open.id} version={photos[open.id]} alt={`Photo from ${fmtDate(open.date)}`} />
          <div className="row between">
            <span><span className="strong">{fmtDate(open.date)}</span> {open.note}</span>
            <button className="btn small-btn" type="button">Close</button>
          </div>
        </dialog>
      )}
    </div>
  )
}

// picks, shrinks and previews a photo. value: undefined = leave as it is, '' = remove, otherwise the new photo
export function PhotoField({ visitId, value, onChange }: { visitId?: string; value?: string; onChange(v?: string): void }) {
  const { photos } = useStore()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const saved = visitId ? photos[visitId] : undefined
  const has = value || (value === undefined && saved)

  async function pick(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    e.target.value = '' // so the same photo can be picked again
    if (!file) return
    setBusy(true)
    setError('')
    try {
      onChange(await shrinkPhoto(file))
    } catch (err) {
      setError((err as Error).message)
    }
    setBusy(false)
  }

  return (
    <div className="field">Photo
      {value ? <span className="photo"><img src={value} alt="The photo you picked" /></span>
        : has && visitId && saved ? <Photo visitId={visitId} version={saved} alt="This visit's photo" /> : null}
      <div className="row">
        <label className={'btn grow' + (busy ? ' disabled' : '')} style={{ background: '#fff' }}>
          <Icon name="picture" size={20} />{busy ? 'Getting it ready...' : has ? 'Change photo' : 'Add a photo'}
          <input className="hidden-file" type="file" accept="image/*" disabled={busy} onChange={pick} />
        </label>
        {has && <button className="btn" type="button" style={{ background: '#fff' }} onClick={() => onChange(saved ? '' : undefined)}>Remove</button>}
      </div>
      {error && <span role="alert">{error}</span>}
    </div>
  )
}
