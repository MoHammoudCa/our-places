import { PALETTE, tilt } from './lib'
import type { Show, ShowData, Visit } from './types'

export const KIND_LABEL = { movie: 'Movie', series: 'Series' } as const

export function blankShow(uid: string): ShowData {
  return {
    title: '', kind: 'movie', status: 'watched', year: '', genre: '', where: '', note: '', watchedOn: '',
    ratings: {}, addedBy: uid, createdAt: Date.now(),
  }
}

export const posterColor = (show: Pick<Show, 'id'>) => PALETTE[(tilt(show.id) + 6) % PALETTE.length]

export function avgShow(show: Show) {
  const scores = Object.values(show.ratings).map((r) => r.score)
  return scores.length ? scores.reduce((a, b) => a + b, 0) / scores.length : null
}

const norm = (s: string) => s.trim().toLowerCase()

export function findShow(shows: Show[], title: string) {
  const t = norm(title)
  return shows.find((s) => norm(s.title) === t)
}

// films named in the notes of cinema visits that aren't on the list yet, oldest trip first
export function filmsFromVisits(visits: Visit[], cinemaIds: Set<string>, shows: Show[]) {
  const seen = new Set(shows.map((s) => norm(s.title)))
  const found: { title: string; date: string }[] = []
  for (const v of [...visits].sort((a, b) => a.date.localeCompare(b.date))) {
    const title = v.note.trim()
    if (!cinemaIds.has(v.placeId) || !title || seen.has(norm(title))) continue
    seen.add(norm(title))
    found.push({ title, date: v.date })
  }
  return found
}

// random pick that doesn't repeat until everything has come up once
export function pickShow(pool: Show[], skip: string[]) {
  let list = pool.filter((s) => !skip.includes(s.id))
  if (!list.length) list = pool
  return list.length ? list[Math.floor(Math.random() * list.length)] : null
}
