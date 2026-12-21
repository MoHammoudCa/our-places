import type { Show } from './types'

// Posters come from free databases that need no account or key:
// films from the iTunes store, series from TVmaze, and Wikipedia when neither has it.
// What's found is saved with the show, so each title is looked up once for both phones.

export interface Found {
  poster: string
  year?: string
  genre?: string
}

const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9\u0600-\u06FF]/g, '')

async function getJson(url: string) {
  const res = await fetch(url)
  if (!res.ok) throw new Error(String(res.status))
  return res.json()
}

async function fromItunes(show: Show): Promise<Found | null> {
  const entity = show.kind === 'series' ? 'tvSeason' : 'movie'
  const data = await getJson(`https://itunes.apple.com/search?media=${show.kind === 'series' ? 'tvShow' : 'movie'}&entity=${entity}&limit=10&term=${encodeURIComponent(show.title)}`)
  const list: Record<string, string>[] = data.results ?? []
  const name = (r: Record<string, string>) => r.trackName || r.artistName || r.collectionName || ''
  const t = norm(show.title)
  const yearOf = (r: Record<string, string>) => (r.releaseDate || '').slice(0, 4)
  const best =
    list.find((r) => norm(name(r)) === t && (!show.year || yearOf(r) === show.year)) ||
    list.find((r) => norm(name(r)) === t) ||
    list.find((r) => norm(name(r)).startsWith(t))
  if (!best?.artworkUrl100) return null
  // the link asks for a small square; the same link serves a large poster-shaped one
  return { poster: best.artworkUrl100.replace(/\/\d+x\d+bb\./, '/600x900bb.'), year: yearOf(best), genre: best.primaryGenreName }
}

async function fromTvmaze(show: Show): Promise<Found | null> {
  const data = await getJson(`https://api.tvmaze.com/search/shows?q=${encodeURIComponent(show.title)}`)
  const t = norm(show.title)
  const list: { show: { name: string; premiered?: string; genres?: string[]; image?: { medium?: string; original?: string } } }[] = data ?? []
  const hit = list.find((r) => norm(r.show.name) === t && r.show.image) || list.find((r) => r.show.image)
  if (!hit?.show.image) return null
  return { poster: hit.show.image.original || hit.show.image.medium || '', year: hit.show.premiered?.slice(0, 4), genre: hit.show.genres?.[0] }
}

async function fromWikipedia(show: Show): Promise<Found | null> {
  const guesses = show.kind === 'series'
    ? [`${show.title} (TV series)`, show.title]
    : [show.year ? `${show.title} (${show.year} film)` : '', `${show.title} (film)`, show.title].filter(Boolean)
  for (const g of guesses) {
    try {
      const data = await getJson(`https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(g.replace(/ /g, '_'))}`)
      const img = data.originalimage?.source || data.thumbnail?.source
      if (img && data.type !== 'disambiguation') return { poster: img }
    } catch { /* try the next spelling */ }
  }
  return null
}

export async function findPoster(show: Show): Promise<Found | null> {
  const order = show.kind === 'series' ? [fromTvmaze, fromItunes, fromWikipedia] : [fromItunes, fromWikipedia]
  for (const look of order) {
    try {
      const found = await look(show)
      if (found?.poster) return found
    } catch { /* that source is down or blocked; try the next */ }
  }
  return null
}
