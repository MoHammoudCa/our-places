import { useState, type ChangeEvent, type FormEvent } from 'react'
import { PALETTE } from '../lib'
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

  async function onFile(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    setBusy(true)
    setMessage('')
    try {
      const result = await importHistory(JSON.parse(await file.text()))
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
        <h2>Your history</h2>
        <p className="small">Load the history.json file made from your expense report. Places you already have are skipped, so loading it twice is safe.</p>
        <label className={'btn' + (busy ? ' disabled' : '')} style={{ background: '#fff' }}>
          {busy ? 'Importing...' : 'Import history'}
          <input type="file" accept="application/json,.json" hidden disabled={busy} onChange={onFile} />
        </label>
        {message && <p className="small strong" role="status">{message}</p>}
      </div>

      <p className="small">This phone is set up as {user.name}.</p>
      <button className="btn" onClick={() => backend.signOut()}>Switch person</button>
    </div>
  )
}
