import { SHEET_API } from './config'
import type { AppUser, Backend, Config, Place, PlaceData, Rating, Snapshot, Visit } from './types'

// The Google Sheet is the database. apps-script/Code.gs answers these requests.
// Changes show up here straight away and are sent to the sheet in the background;
// the other phone picks them up on its next refresh (every 30 seconds, or when the site is reopened).

type Row = Record<string, string>
type Op =
  | { type: 'put'; sheet: string; id: string; row: Record<string, unknown> }
  | { type: 'patch'; sheet: string; id: string; row: Record<string, unknown> }
  | { type: 'delete'; sheet: string; id: string }
  | { type: 'append'; sheet: string; rows: Record<string, unknown>[] }
  | { type: 'rate'; sheet: 'places'; id: string; who: string; rating: Rating }

const ME = 'ourplaces.me'
const KEY = 'ourplaces.key'

let authListener: ((user: AppUser | null) => void) | null = null
let dataListener: ((snap: Snapshot) => void) | null = null
let errorListener: ((err: Error) => void) | null = null
let state: Snapshot = { places: [], visits: [], config: {} }
let queue: Promise<unknown> = Promise.resolve()
let pending = 0

const newId = () => Math.random().toString(36).slice(2, 10)

function storedUser(): AppUser | null {
  const name = localStorage.getItem(ME)
  return name && localStorage.getItem(KEY) ? { uid: name, name } : null
}

async function call(body: object, key = localStorage.getItem(KEY)) {
  // text/plain on purpose: Apps Script can't answer the preflight a JSON content type would trigger
  const res = await fetch(SHEET_API, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify({ ...body, key }),
  })
  if (!res.ok) throw new Error("Couldn't reach the sheet.")
  const data = await res.json()
  if (data.error) throw new Error(data.error === 'wrong passcode' ? 'Wrong passcode.' : data.error)
  return data
}

function parse<T>(text: string, fallback: T): T {
  try {
    return text ? JSON.parse(text) : fallback
  } catch {
    return fallback
  }
}

function toPlace(r: Row): Place {
  return {
    id: r.id, name: r.name, category: r.category,
    status: r.status === 'wishlist' ? 'wishlist' : 'visited',
    area: r.area, phone: r.phone, menuUrl: r.menuUrl, mapsUrl: r.mapsUrl,
    priceLevel: Number(r.priceLevel) || 0,
    tags: r.tags ? r.tags.split(',').map((t) => t.trim()).filter(Boolean) : [],
    orderNote: r.orderNote, neverAgain: r.neverAgain === 'true',
    ratings: parse(r.ratings, {}),
    wishSource: r.wishSource, addedBy: r.addedBy, createdAt: Number(r.createdAt) || 0,
  }
}

function placeRow(id: string, p: Partial<PlaceData>) {
  const row: Record<string, unknown> = { id, ...p }
  if (p.tags) row.tags = p.tags.join(', ')
  if (p.ratings) row.ratings = JSON.stringify(p.ratings)
  return row
}

function toSnapshot(data: { places: Row[]; visits: Row[]; config: Row[] }): Snapshot {
  const config: Partial<Config> = {}
  for (const row of data.config) {
    if (row.id === 'categories') config.categories = parse(row.value, [])
    if (row.id === 'togetherOnly') config.togetherOnly = row.value === 'true'
  }
  return {
    places: data.places.map(toPlace),
    visits: data.visits.map((v) => ({ ...v, withWho: v.withWho || 'together' }) as Visit),
    config,
  }
}

const emit = () => dataListener?.({ ...state })

async function refresh() {
  if (pending) return // don't overwrite changes that haven't reached the sheet yet
  const data = await call({ action: 'load' })
  if (!pending) {
    state = toSnapshot(data)
    emit()
  }
}

function send(ops: Op[]) {
  pending++
  queue = queue
    .then(() => call({ ops }))
    .catch(() => errorListener?.(new Error("Your last change didn't save. Check your connection and try again.")))
    .finally(() => { pending-- })
  return queue.then(() => {})
}

export const sheetsBackend: Backend = {
  watchAuth(cb) {
    authListener = cb
    cb(storedUser())
    return () => { authListener = null }
  },

  async signIn(name = '', passcode = '') {
    if (!SHEET_API) throw new Error("The site isn't connected to a sheet yet. Paste the Apps Script address into src/config.ts.")
    await call({ action: 'load' }, passcode) // throws when the passcode is wrong
    localStorage.setItem(ME, name.trim())
    localStorage.setItem(KEY, passcode)
    authListener?.(storedUser())
  },

  async signOut() {
    localStorage.removeItem(ME)
    localStorage.removeItem(KEY)
    authListener?.(null)
  },

  watch(cb, onError) {
    dataListener = cb
    errorListener = onError
    refresh().catch(onError)
    const quiet = () => refresh().catch(() => {}) // a missed background refresh isn't worth an error screen
    const timer = setInterval(() => { if (!document.hidden) quiet() }, 30000)
    const onVisible = () => { if (!document.hidden) quiet() }
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      clearInterval(timer)
      document.removeEventListener('visibilitychange', onVisible)
      dataListener = null
      errorListener = null
    }
  },

  async savePlace(id, data) {
    if (id) {
      // editing: leave the ratings column alone, the other person may have rated while the form was open
      const { ratings: _ratings, ...rest } = data
      await this.patchPlace(id, rest)
      return id
    }
    const placeId = newId()
    state.places = [...state.places, { ...data, id: placeId }]
    emit()
    send([{ type: 'put', sheet: 'places', id: placeId, row: placeRow(placeId, data) }])
    return placeId
  },

  async patchPlace(id, patch) {
    state.places = state.places.map((p) => (p.id === id ? { ...p, ...patch } : p))
    emit()
    const { id: _id, ...row } = placeRow(id, patch)
    send([{ type: 'patch', sheet: 'places', id, row }])
  },

  async deletePlace(id, visitIds) {
    state.places = state.places.filter((p) => p.id !== id)
    state.visits = state.visits.filter((v) => v.placeId !== id)
    emit()
    send([
      ...visitIds.map((v): Op => ({ type: 'delete', sheet: 'visits', id: v })),
      { type: 'delete', sheet: 'places', id },
    ])
  },

  async setRating(placeId, uid, rating) {
    state.places = state.places.map((p) => (p.id === placeId ? { ...p, ratings: { ...p.ratings, [uid]: rating } } : p))
    emit()
    send([{ type: 'rate', sheet: 'places', id: placeId, who: uid, rating }])
  },

  async addVisit(visit) {
    const id = newId()
    state.visits = [...state.visits, { ...visit, id }]
    emit()
    send([{ type: 'put', sheet: 'visits', id, row: { ...visit, id } }])
  },

  async deleteVisit(id) {
    state.visits = state.visits.filter((v) => v.id !== id)
    emit()
    send([{ type: 'delete', sheet: 'visits', id }])
  },

  async saveConfig(patch) {
    state.config = { ...state.config, ...patch }
    emit()
    const ops: Op[] = []
    if (patch.categories) ops.push({ type: 'put', sheet: 'config', id: 'categories', row: { id: 'categories', value: JSON.stringify(patch.categories) } })
    if (patch.togetherOnly != null) ops.push({ type: 'put', sheet: 'config', id: 'togetherOnly', row: { id: 'togetherOnly', value: String(patch.togetherOnly) } })
    if (ops.length) send(ops)
  },

  async importAll(entries) {
    const places: Record<string, unknown>[] = []
    const visits: Record<string, unknown>[] = []
    for (const entry of entries) {
      const id = newId()
      state.places.push({ ...entry.place, id })
      places.push(placeRow(id, entry.place))
      for (const v of entry.visits) {
        const visit = { ...v, placeId: id, id: newId() }
        state.visits.push(visit)
        visits.push(visit)
      }
    }
    state = { ...state, places: [...state.places], visits: [...state.visits] }
    emit()
    // wait for this one, so "Added 61 places" really means they're in the sheet
    await send([{ type: 'append', sheet: 'places', rows: places }, { type: 'append', sheet: 'visits', rows: visits }])
  },
}
