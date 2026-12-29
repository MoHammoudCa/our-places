import { useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { blankPlace, igHandle, plural } from '../lib'
import type { Branch } from '../types'
import { backend, useStore } from '../store'
import { BackButton, Icon } from '../ui'
import { PEOPLE } from '../config'

// a want-to-go place only asks for a menu when it's somewhere to eat
const HAS_MENU = ['Food', 'Dessert', 'Coffee', 'Bakery']

export default function AddPlace() {
  const { id } = useParams()
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const { places, stats, config, user } = useStore()
  const existing = places.find((p) => p.id === id)

  const [form, setForm] = useState(() => {
    if (existing) {
      const { id: _id, ...data } = existing
      return { ...data, instagram: data.instagram ?? '', branches: data.branches ?? [] }
    }
    return { ...blankPlace(user.uid), status: params.has('wish') ? 'wishlist' as const : 'visited' as const }
  })
  const [tags, setTags] = useState(form.tags.join(', '))
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [saving, setSaving] = useState(false)

  if (id && !existing) return <div className="page"><h1>Place not found</h1><Link className="btn" to="/">Back to places</Link></div>

  const setBranch = (i: number, patch: Partial<Branch>) =>
    setForm((f) => ({ ...f, branches: f.branches.map((b, j) => (j === i ? { ...b, ...patch } : b)) }))
  const set = <K extends keyof typeof form>(key: K, value: (typeof form)[K]) => setForm((f) => ({ ...f, [key]: value }))
  const name = form.name.trim()
  const twin = places.find((p) => p.id !== id && p.name.trim().toLowerCase() === name.toLowerCase())

  async function save(e: FormEvent) {
    e.preventDefault()
    if (!name || saving) return
    setSaving(true)
    const data = { ...form, name, instagram: igHandle(form.instagram), branches: form.branches.filter((b) => b.name.trim() || b.phone.trim() || b.mapsUrl.trim()), tags: tags.split(',').map((t) => t.trim()).filter(Boolean) }
    const savedId = await backend.savePlace(id ?? null, data)
    navigate(`/place/${savedId}`, { replace: true })
  }

  async function remove() {
    if (!existing) return
    await backend.deletePlace(existing.id, (stats.get(existing.id)?.visits ?? []).map((v) => v.id))
    navigate('/', { replace: true })
  }

  const visitCount = existing ? stats.get(existing.id)?.visits.length ?? 0 : 0

  return (
    <form className="page" onSubmit={save}>
      <div className="row">
        {existing && <BackButton />}
        <h1>{existing ? 'Edit place' : 'Add a place'}</h1>
      </div>

      <div className="segmented">
        <button type="button" aria-pressed={form.status === 'visited'} className={form.status === 'visited' ? 'on' : ''} onClick={() => set('status', 'visited')}>Been there</button>
        <button type="button" aria-pressed={form.status === 'wishlist'} className={form.status === 'wishlist' ? 'on' : ''} onClick={() => set('status', 'wishlist')}>Want to go</button>
      </div>

      <label className="field">Name
        <input className="input" required value={form.name} placeholder="What is it called?" onChange={(e) => set('name', e.target.value)} />
      </label>
      {twin && <p className="small strong">You already have <Link className="link" to={`/place/${twin.id}`}>{twin.name}</Link> saved.</p>}

      <div className="field">Category
        <div className="cat-grid">
          {config.categories.map((c) => (
            <button
              key={c.name} type="button" aria-pressed={form.category === c.name}
              className={'cat' + (form.category === c.name ? ' on' : '')} style={{ background: form.category === c.name ? c.color : '#fff' }}
              onClick={() => set('category', c.name)}
            >
              <Icon name={c.icon} />{c.name}
            </button>
          ))}
        </div>
      </div>

      <label className="field">Area
        <input className="input" value={form.area} placeholder="Neighbourhood or town" onChange={(e) => set('area', e.target.value)} />
      </label>
      <label className="field">Phone number
        <input className="input" type="tel" inputMode="tel" value={form.phone} placeholder="So you can call to book" onChange={(e) => set('phone', e.target.value)} />
      </label>
      {(form.status === 'visited' || HAS_MENU.includes(form.category) || form.menuUrl) && (
        <label className="field">Menu link
          <input className="input" inputMode="url" value={form.menuUrl} placeholder="Paste a link to the menu" onChange={(e) => set('menuUrl', e.target.value)} />
        </label>
      )}
      <label className="field">Google Maps link
        <input className="input" inputMode="url" value={form.mapsUrl} placeholder="Paste the link" onChange={(e) => set('mapsUrl', e.target.value)} />
      </label>
      <label className="field">Instagram
        <input className="input" value={form.instagram} placeholder="@name or link" autoCapitalize="none" onChange={(e) => set('instagram', e.target.value)} />
      </label>

      <div className="field">Branches
        {form.branches.map((b, i) => (
          <div key={i} className="card col gap">
            <div className="row">
              <input className="input grow" value={b.name} placeholder="Branch, e.g. Hamra" aria-label="Branch name"
                onChange={(e) => setBranch(i, { name: e.target.value })} />
              <button type="button" className="plain" aria-label="Remove branch" onClick={() => set('branches', form.branches.filter((_, j) => j !== i))}><Icon name="x" /></button>
            </div>
            <input className="input" type="tel" inputMode="tel" value={b.phone} placeholder="Phone" aria-label="Branch phone" onChange={(e) => setBranch(i, { phone: e.target.value })} />
            <input className="input" inputMode="url" value={b.mapsUrl} placeholder="Google Maps link" aria-label="Branch Maps link" onChange={(e) => setBranch(i, { mapsUrl: e.target.value })} />
          </div>
        ))}
        <button type="button" className="btn dashed" onClick={() => set('branches', [...form.branches, { name: '', phone: '', mapsUrl: '' }])}>
          <Icon name="plus" size={20} />Add a branch
        </button>
      </div>

      <div className="field">Price
        <div className="chips">
          {[1, 2, 3].map((n) => (
            <button key={n} type="button" aria-pressed={form.priceLevel === n} className={'chip' + (form.priceLevel === n ? ' on' : '')} onClick={() => set('priceLevel', form.priceLevel === n ? 0 : n)}>
              {'$'.repeat(n)}
            </button>
          ))}
        </div>
      </div>

      {form.status === 'wishlist' ? (
        <label className="field">Where did you hear about it?
          <input className="input" value={form.wishSource} placeholder="Instagram, a friend, drove past it" onChange={(e) => set('wishSource', e.target.value)} />
        </label>
      ) : (
        <label className="field">What to order
          <input className="input" value={form.orderNote} placeholder="The thing you always get" onChange={(e) => set('orderNote', e.target.value)} />
        </label>
      )}

      <label className="field">Tags
        <input className="input" value={tags} placeholder="date night, outdoor seating" onChange={(e) => setTags(e.target.value)} />
      </label>

      {existing && (
        <div className="field">Added by
          <div className="chips">
            {PEOPLE.map((p) => (
              <button key={p.name} type="button" aria-pressed={form.addedBy === p.name} className={'chip' + (form.addedBy === p.name ? ' on' : '')} onClick={() => set('addedBy', p.name)}>
                {p.name}
              </button>
            ))}
          </div>
        </div>
      )}

      <button className="btn big yellow" type="submit" disabled={!name || saving}>{existing ? 'Save changes' : 'Save place'}</button>

      {existing && (confirmDelete ? (
        <div className="card dashed col gap">
          <p className="strong">Delete {existing.name}{visitCount > 0 && ` and its ${plural(visitCount, 'visit')}`}? This can't be undone.</p>
          <div className="row">
            <button type="button" className="btn grow" style={{ background: '#FF9EBB' }} onClick={remove}>Delete</button>
            <button type="button" className="btn grow" onClick={() => setConfirmDelete(false)}>Keep it</button>
          </div>
        </div>
      ) : (
        <button type="button" className="btn" onClick={() => setConfirmDelete(true)}>Delete this place</button>
      ))}
    </form>
  )
}
