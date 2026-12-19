import { useState, type FormEvent } from 'react'
import { backend } from '../store'
import { Icon } from '../ui'

const PEOPLE = ['Mhmd', 'Rimo']

export default function SignIn() {
  const [name, setName] = useState('')
  const [passcode, setPasscode] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function submit(e: FormEvent) {
    e.preventDefault()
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
      <label className="field wide">Who are you?
        <select className="input" required value={name} onChange={(e) => setName(e.target.value)}>
          <option value="" disabled>Choose your name</option>
          {PEOPLE.map((person) => <option key={person} value={person}>{person}</option>)}
        </select>
      </label>
      <label className="field wide">Passcode
        <input className="input" required type="password" value={passcode} autoComplete="current-password" placeholder="The word you two share" onChange={(e) => setPasscode(e.target.value)} />
      </label>
      <button className="btn big yellow wide" type="submit" disabled={busy}>{busy ? 'Checking...' : 'Open our places'}</button>
      {error && <p role="alert" className="strong">{error}</p>}
      <p className="small">You only do this once per phone.</p>
    </form>
  )
}
