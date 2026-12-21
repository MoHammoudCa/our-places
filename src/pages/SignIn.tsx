import { useState, type FormEvent } from 'react'
import { backend } from '../store'
import { Icon } from '../ui'

export const PEOPLE = [
  { name: 'Mhmd', color: '#FFE14D', tilt: -8 },
  { name: 'Rimo', color: '#FF9EBB', tilt: 7 },
]

function NamePicker({ value, onChange }: { value: string; onChange(name: string): void }) {
  const [open, setOpen] = useState(false)
  const picked = PEOPLE.find((p) => p.name === value)

  return (
    <div
      className="picker"
      onKeyDown={(e) => e.key === 'Escape' && setOpen(false)}
      onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false) }}
    >
      <button type="button" className="picker-btn" aria-haspopup="listbox" aria-expanded={open} onClick={() => setOpen(!open)}>
        <span className="initial" style={{ background: picked?.color ?? '#fff', transform: `rotate(${picked?.tilt ?? -8}deg)` }}>
          {picked ? picked.name[0] : '?'}
        </span>
        {picked ? picked.name : <span className="picker-hint">Who are you?</span>}
        <span className="chev"><Icon name="down" size={24} /></span>
      </button>
      {open && (
        <div className="picker-menu" role="listbox" aria-label="Who are you?">
          {PEOPLE.map((p) => (
            <button
              key={p.name} type="button" role="option" aria-selected={p.name === value} className="picker-option"
              style={p.name === value ? { background: p.color } : undefined}
              onClick={() => { onChange(p.name); setOpen(false) }}
            >
              <span className="initial" style={{ background: p.color, transform: `rotate(${p.tilt}deg)` }}>{p.name[0]}</span>
              {p.name}
              {p.name === value && <span className="chev"><Icon name="heart" size={22} /></span>}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

export default function SignIn() {
  const [name, setName] = useState('')
  const [passcode, setPasscode] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (!name) {
      setError('Pick your name first.')
      return
    }
    setError('')
    setBusy(true)
    try {
      await backend.signIn(name, passcode)
    } catch (err) {
      setError(err instanceof TypeError ? "Couldn't reach the sheet. Check your connection." : (err as Error).message)
      setBusy(false)
    }
  }

  return (
    <form className="page center" onSubmit={submit}>
      <span className="badge" style={{ width: 84, height: 84, background: '#FFE14D', transform: 'rotate(-8deg)' }}>
        <Icon name="pin" size={44} />
      </span>
      <h1>Our places</h1>
      <p>Everywhere we've been, and where to go next.</p>
      <NamePicker value={name} onChange={(picked) => { setName(picked); setError('') }} />
      <label className="field wide">Passcode
        <input className="input" required type="password" value={passcode} autoComplete="current-password" placeholder="The word you two share" onChange={(e) => setPasscode(e.target.value)} />
      </label>
      <button className="btn big yellow wide" type="submit" disabled={busy}>{busy ? 'Checking...' : 'Open our places'}</button>
      {error && <p role="alert" className="strong">{error}</p>}
      <p className="small">You only do this once per phone.</p>
    </form>
  )
}
