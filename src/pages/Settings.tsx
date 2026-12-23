import { useState, type ChangeEvent, type FormEvent } from 'react'
import { igHandle, PALETTE } from '../lib'
import type { Branch, PlaceData } from '../types'

interface DetailEntry { name?: string; phone?: string; mapsUrl?: string; menuUrl?: string; area?: string; instagram?: string; branches?: Partial<Branch>[] }
import { backend, useStore } from '../store'
import { BackButton, Icon } from '../ui'

export default function Settings() {
  const { user, config, places, importHistory } = useStore()
  const [newCategory, setNewCategory] = useState('')
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)

  function addCategory(e: FormEvent) {
    e.preventDefault()
    const clean = newCategory.trim()
    if (!clean || config.categories.some((c) => c.name.toLowerCase() === clean.toLowerCase())) return
    const color = PALETTE[config.categories.length % PALETTE.length]
    backend.saveConfig({ categories: [...config.categories, { name: clean, color, icon: 'star' }] })
    setNewCategory('')
  }

  function removeCategory(target: string) {
    backend.saveConfig({ categories: config.categories.filter((c) => c.name !== target) })
  }

  // phone, Maps, menu, Instagram and branches for places we already have; only empty fields are filled
  async function fillDetails(list: DetailEntry[]) {
    const norm = (t: string) => t.toLowerCase().replace(/[^a-z0-9\u0600-\u06ff]/g, '')
    let updated = 0
    for (const d of list) {
      const place = places.find((p) => norm(p.name) === norm(d.name ?? ''))
      if (!place) continue
      const patch: Partial<PlaceData> = {}
      if (!place.phone && d.phone) patch.phone = d.phone
      if (!place.mapsUrl && d.mapsUrl) patch.mapsUrl = d.mapsUrl
      if (!place.menuUrl && d.menuUrl) patch.menuUrl = d.menuUrl
      if (!place.area && d.area) patch.area = d.area
      if (!place.instagram && d.instagram) patch.instagram = igHandle(d.instagram)
      if (!place.branches?.length && d.branches?.length) {
        patch.branches = d.branches.map((b) => ({ name: b.name ?? '', phone: b.phone ?? '', mapsUrl: b.mapsUrl ?? '' }))
      }
      if (!Object.keys(patch).length) continue
      if (patch.branches && !('instagram' in patch)) patch.instagram = place.instagram ?? ''
      await backend.patchPlace(place.id, patch)
      updated++
    }
    return `Filled in details for ${updated} ${updated === 1 ? 'place' : 'places'}. Anything you had already typed was kept.`
  }

  async function onFile(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    setBusy(true)
    setMessage('')
    try {
      const raw = JSON.parse(await file.text())
      if (Array.isArray(raw?.details)) {
        setMessage(await fillDetails(raw.details))
        setBusy(false)
        return
      }
      const result = await importHistory(raw)
      setMessage(`Added ${result.added} places.` + (result.skipped ? ` Skipped ${result.skipped} you already had.` : ''))
    } catch (err) {
      setMessage(err instanceof SyntaxError ? "That file isn't valid JSON." : (err as Error).message)
    }
    setBusy(false)
  }

  return (
    <div className="page">
      <div className="row"><BackButton to="/" /><h1>Settings</h1></div>

      <div className="col gap">
        <h2>Categories</h2>
        <div className="row wrap">
          {config.categories.map((c) => {
            const inUse = places.some((p) => p.category === c.name)
            return (
              <span key={c.name} className="fact" style={{ background: c.color }}>
                {c.name}
                {!inUse && (
                  <button className="plain" aria-label={`Remove ${c.name}`} onClick={() => removeCategory(c.name)}><Icon name="x" size={14} /></button>
                )}
              </span>
            )
          })}
        </div>
        <form className="row" onSubmit={addCategory}>
          <input className="input grow" aria-label="New category" value={newCategory} placeholder="New category" onChange={(e) => setNewCategory(e.target.value)} />
          <button className="btn" type="submit">Add</button>
        </form>
        <p className="small">A category can be removed once no place uses it.</p>
      </div>

      <div className="card row">
        <div className="col grow">
          <span className="strong">Count only visits together</span>
          <span className="small">Work lunches and solo coffees stay in the history but leave the counts.</span>
        </div>
        <button
          className={'switch' + (config.togetherOnly ? ' on' : '')} role="switch" aria-checked={config.togetherOnly}
          aria-label="Count only visits together" onClick={() => backend.saveConfig({ togetherOnly: !config.togetherOnly })}
        >
          <span />
        </button>
      </div>

      <div className="card shadow col gap" style={{ background: '#A9BDFF' }}>
        <h2>Import a file</h2>
        <p className="small">Load history.json (your expense history) or place-details.json (phones, maps, menus and Instagram). Nothing you already have is overwritten, so loading a file twice is safe.</p>
        <label className={'btn' + (busy ? ' disabled' : '')} style={{ background: '#fff' }}>
          {busy ? 'Importing...' : 'Choose a file'}
          <input type="file" accept="application/json,.json" hidden disabled={busy} onChange={onFile} />
        </label>
        {message && <p className="small strong" role="status">{message}</p>}
      </div>

      <p className="small">This phone is set up as {user.name}.</p>
      <button className="btn" onClick={() => backend.signOut()}>Switch person</button>
    </div>
  )
}
