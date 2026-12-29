import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { demoBackend } from './demo'
import { buildStats, DEFAULT_CATEGORIES, PALETTE, type PlaceStats } from './lib'
import { sheetsBackend } from './sheets'
import type { AppUser, Backend, Config, ImportEntry, Place, Show, Snapshot, Visit } from './types'

export const isDemo = new URLSearchParams(location.search).has('demo')
export const backend: Backend = isDemo ? demoBackend : sheetsBackend

interface Store {
  user: AppUser
  places: Place[]
  visits: Visit[]
  shows: Show[]
  config: Config
  photos: Record<string, string>
  canPhoto: boolean
  stats: Map<string, PlaceStats>
  nameOf(uid: string): string
  importHistory(raw: unknown): Promise<{ added: number; skipped: number }>
}

const Ctx = createContext<Store | null>(null)

export function useStore() {
  const store = useContext(Ctx)
  if (!store) throw new Error('useStore outside StoreProvider')
  return store
}

interface RawPlace {
  name: string
  category: string
  priceLevel?: number
  visits?: { date: string; withWho?: Visit['withWho']; note?: string }[]
}

export function StoreProvider({ user, children }: { user: AppUser; children: ReactNode }) {
  const [snap, setSnap] = useState<Snapshot | null>(null)
  const [error, setError] = useState('')

  useEffect(() => backend.watch(setSnap, (err) => setError(err.message)), [])

  const config: Config = useMemo(() => ({
    categories: snap?.config.categories?.length ? snap.config.categories : DEFAULT_CATEGORIES,
    togetherOnly: snap?.config.togetherOnly ?? false,
  }), [snap])

  const stats = useMemo(
    () => buildStats(snap?.places ?? [], snap?.visits ?? [], config.togetherOnly),
    [snap, config.togetherOnly],
  )

  if (error && !snap) {
    return (
      <div className="page center">
        <h1>Something went wrong</h1>
        <p>{error}</p>
        <button className="btn yellow" onClick={() => location.reload()}>Try again</button>
        <button className="btn" onClick={() => backend.signOut()}>Use a different passcode</button>
      </div>
    )
  }
  if (!snap) return <div className="page center"><p>Loading your places...</p></div>

  const store: Store = {
    user,
    places: snap.places,
    visits: snap.visits,
    shows: snap.shows ?? [],
    config,
    photos: snap.photos,
    canPhoto: snap.canPhoto,
    stats,
    nameOf: (uid) => (uid === user.uid ? 'You' : uid),

    async importHistory(raw) {
      const list = (raw as { places?: RawPlace[] }).places
      if (!Array.isArray(list)) throw new Error('This file has no "places" list in it.')
      const have = new Set(snap.places.map((p) => p.name.trim().toLowerCase()))
      const entries: ImportEntry[] = []
      const categories = [...config.categories]
      for (const item of list) {
        if (!item.name || have.has(item.name.trim().toLowerCase())) continue
        have.add(item.name.trim().toLowerCase())
        if (!categories.some((c) => c.name === item.category)) {
          categories.push({ name: item.category, color: PALETTE[categories.length % PALETTE.length], icon: 'star' })
        }
        entries.push({
          place: {
            name: item.name, category: item.category, status: 'visited', area: '', phone: '', menuUrl: '', mapsUrl: '', instagram: '', branches: [],
            priceLevel: item.priceLevel ?? 0, tags: [], orderNote: '', neverAgain: false, ratings: {}, wishSource: '',
            addedBy: user.uid, createdAt: Date.now(),
          },
          visits: (item.visits ?? []).map((v) => ({
            date: v.date, withWho: v.withWho ?? 'together', note: v.note ?? '', createdBy: user.uid,
          })),
        })
      }
      if (categories.length > config.categories.length) await backend.saveConfig({ categories })
      if (entries.length) await backend.importAll(entries)
      return { added: entries.length, skipped: list.length - entries.length }
    },
  }

  return (
    <Ctx.Provider value={store}>
      {error && (
        <button className="toast" onClick={() => setError('')}>
          {error} <span className="link">OK</span>
        </button>
      )}
      {children}
    </Ctx.Provider>
  )
}
