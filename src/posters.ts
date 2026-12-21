import type { Show } from './types'

// Posters come from IMDb's search suggestions (the list IMDb's own search box shows), which need
// no account or key. A series IMDb doesn't have falls back to TVmaze, but only on an exact name.
// What's found is saved with the show, so each title is looked up once for both phones.

export const POSTER_SOURCE = 'imdb'

export interface Found {
  poster: string
  year?: string
  genre?: string
  imdb?: string
}

const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9\u0600-\u06FF]/g, '')

async function getJson(url: string) {
  const res = await fetch(url)
  if (!res.ok) throw new Error(String(res.status))
  return res.json()
}

interface ImdbHit { id: string; l?: string; y?: number; qid?: string; i?: { imageUrl?: string } }

async function fromImdb(show: Show): Promise<Found | null> {
  const q = show.title.trim().toLowerCase()
  const data = await getJson(`https://v3.sg.media-imdb.com/suggestion/x/${encodeURIComponent(q)}.json?includeVideos=0`)
  const wanted = show.kind === 'series' ? ['tvSeries', 'tvMiniSeries'] : ['movie', 'tvMovie']
  const hits: ImdbHit[] = (data.d ?? []).filter((h: ImdbHit) => h.id?.startsWith('tt') && h.i?.imageUrl)
  const t = norm(show.title)
  const kindOk = (h: ImdbHit) => wanted.includes(h.qid ?? '')
  const yearOk = (h: ImdbHit) => !show.year || String(h.y) === show.year
  const best =
    hits.find((h) => norm(h.l ?? '') === t && kindOk(h) && yearOk(h)) ||
    hits.find((h) => norm(h.l ?? '') === t && kindOk(h)) ||
    hits.find((h) => norm(h.l ?? '') === t) ||
    // IMDb ranks by popularity, so the first film or series of the right kind is usually the one
    hits.find((h) => kindOk(h) && yearOk(h))
  if (!best?.i?.imageUrl) return null
  // the full-size picture is huge; this asks IMDb's image server for one 500 pixels wide
  return { poster: best.i.imageUrl.replace(/\._V1_.*\.jpg$/, '._V1_SX500.jpg'), year: best.y ? String(best.y) : undefined, imdb: best.id }
}

async function fromTvmaze(show: Show): Promise<Found | null> {
  const data = await getJson(`https://api.tvmaze.com/search/shows?q=${encodeURIComponent(show.title)}`)
  const t = norm(show.title)
  const list: { show: { name: string; premiered?: string; genres?: string[]; image?: { medium?: string; original?: string } } }[] = data ?? []
  const hit = list.find((r) => norm(r.show.name) === t && r.show.image)
  if (!hit?.show.image) return null
  return { poster: hit.show.image.original || hit.show.image.medium || '', year: hit.show.premiered?.slice(0, 4), genre: hit.show.genres?.[0] }
}

// null: looked, nothing there. 'offline': no source answered, so try again another time
export async function findPoster(show: Show): Promise<Found | null | 'offline'> {
  const order = show.kind === 'series' ? [fromImdb, fromTvmaze] : [fromImdb]
  let answered = false
  for (const look of order) {
    try {
      const found = await look(show)
      answered = true
      if (found?.poster) return found
    } catch { /* that source is down or blocked; try the next */ }
  }
  return answered ? null : 'offline'
}
