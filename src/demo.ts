import { blankPlace, isoDate } from './lib'
import type { Backend, Config, Place, Show, Snapshot, Visit } from './types'

// In-memory copy of the app for trying the UI without signing in: open the site with ?demo
// Nothing here is saved anywhere.

const me = { uid: 'Demo', name: 'Demo' }
let places: Place[] = []
let visits: Visit[] = []
let shows: Show[] = []
let config: Partial<Config> = {}
let photos: Record<string, string> = {}
const photoData: Record<string, string> = {}
let listener: ((snap: Snapshot) => void) | null = null
let seq = 0
const nextId = () => `d${++seq}`
const emit = () => listener?.({ places: [...places], visits: [...visits], shows: [...shows], config: { ...config }, photos, canPhoto: true })

function daysAgo(n: number) {
  const d = new Date()
  d.setDate(d.getDate() - n)
  return isoDate(d)
}

function seed() {
  const add = (name: string, category: string, extra: Partial<Place>, ago: number[]) => {
    const id = nextId()
    places.push({ ...blankPlace('Demo'), name, category, ...extra, id })
    ago.forEach((n, i) => visits.push({
      id: nextId(), placeId: id, date: daysAgo(n), withWho: i % 4 === 3 ? 'solo' : 'together', note: '', createdBy: 'Demo',
    }))
  }
  const now = Date.now()
  add('Stories', 'Coffee', {
    priceLevel: 2, phone: '+961 1 234 567', menuUrl: 'https://example.com/menu', orderNote: 'Iced coffee and the yogurt bowl',
    ratings: { Demo: { score: 4.5, comment: 'Yogurt bowl every time.', updatedAt: now }, Rimo: { score: 4, comment: 'Good iced coffee.', updatedAt: now } },
  }, [13, 19, 34, 41, 42, 43, 62, 70])
  add('Hayat Doner', 'Food', { priceLevel: 2, ratings: { Demo: { score: 4, comment: '', updatedAt: now }, Rimo: { score: 5, comment: '', updatedAt: now } } }, [8, 45, 94])
  add('Cremino', 'Dessert', { priceLevel: 2 }, [4, 30, 61, 80])
  add('Cinema', 'Cinema', { priceLevel: 3 }, [8, 13, 14, 23])
  add('Malek l Tawouk', 'Food', { priceLevel: 2 }, [86, 120, 150])
  add('Escape room', 'Activity', { priceLevel: 3 }, [126])
  places.push({ ...blankPlace('Rimo'), id: nextId(), name: 'Rooftop cafe', category: 'Coffee', status: 'wishlist', wishSource: 'Seen on Instagram' })
  const show = (title: string, kind: Show['kind'], status: Show['status'], extra: Partial<Show> = {}) =>
    shows.push({
      id: nextId(), title, kind, status, year: '', genre: '', where: '', note: '', watchedOn: '', ratings: {},
      addedBy: 'Demo', createdAt: now - shows.length * 1000, ...extra,
    })
  show('Dune: Part Two', 'movie', 'watched', {
    year: '2024', genre: 'Sci-fi', where: 'Cinema', watchedOn: daysAgo(40),
    ratings: { Demo: { score: 5, comment: 'Huge on the big screen.', updatedAt: now }, Rimo: { score: 4, comment: '', updatedAt: now } },
  })
  show('The Bear', 'series', 'watched', { genre: 'Drama', where: 'Disney+', note: 'Up to season 3', ratings: { Rimo: { score: 4.5, comment: 'Yes chef', updatedAt: now } } })
  show('Past Lives', 'movie', 'towatch', { year: '2023', genre: 'Romance', where: 'Netflix', addedBy: 'Rimo', note: 'Rimo wants this one' })
  show('Severance', 'series', 'towatch', { genre: 'Thriller', where: 'Apple TV+' })
  places.push({ ...blankPlace('Demo'), id: nextId(), name: 'Bowling night', category: 'Activity', status: 'wishlist', wishSource: 'Drove past it' })
}

export const demoBackend: Backend = {
  watchAuth(cb) {
    cb(me)
    return () => {}
  },
  async signIn() {},
  async signOut() {},

  watch(cb) {
    if (!places.length) seed()
    listener = cb
    emit()
    return () => { listener = null }
  },

  async savePlace(id, data) {
    const newId = id ?? nextId()
    places = [...places.filter((p) => p.id !== newId), { ...data, id: newId }]
    emit()
    return newId
  },

  async patchPlace(id, patch) {
    places = places.map((p) => (p.id === id ? { ...p, ...patch } : p))
    emit()
  },

  async deletePlace(id) {
    places = places.filter((p) => p.id !== id)
    visits = visits.filter((v) => v.placeId !== id)
    emit()
  },

  async setRating(placeId, uid, rating) {
    places = places.map((p) => (p.id === placeId ? { ...p, ratings: { ...p.ratings, [uid]: rating } } : p))
    emit()
  },

  async addVisit(visit) {
    const id = nextId()
    visits = [...visits, { ...visit, id }]
    emit()
    return id
  },

  async updateVisit(id, patch) {
    visits = visits.map((v) => (v.id === id ? { ...v, ...patch } : v))
    emit()
  },

  async deleteVisit(id) {
    visits = visits.filter((v) => v.id !== id)
    emit()
  },

  async savePhoto(id, data) {
    const { [id]: _old, ...others } = photos
    photoData[id] = data
    photos = data ? { ...others, [id]: String(Date.now()) } : others
    emit()
  },

  async getPhotos(ids) {
    return Object.fromEntries(ids.map((id) => [id, photoData[id]]))
  },

  async saveConfig(patch) {
    config = { ...config, ...patch }
    emit()
  },

  async importAll(entries) {
    for (const entry of entries) {
      const id = nextId()
      places.push({ ...entry.place, id })
      entry.visits.forEach((v) => visits.push({ ...v, placeId: id, id: nextId() }))
    }
    emit()
  },

  async saveShow(id, data) {
    const showId = id ?? nextId()
    shows = [...shows.filter((x) => x.id !== showId), { ...data, id: showId }]
    emit()
    return showId
  },

  async deleteShow(id) {
    shows = shows.filter((x) => x.id !== id)
    emit()
  },
}
