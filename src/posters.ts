import type { Show } from './types'

// Posters come from IMDb's search suggestions (the list IMDb's own search box shows), which need
// no account or key. A series IMDb doesn't have falls back to TVmaze, but only on an exact name.
// What's found is saved with the show, so each title is looked up once for both phones.

export const POSTER_SOURCE = 'imdb3' // bumped so every poster that wasn't picked by hand is looked up again with the better matching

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

interface ImdbHit { id: string; l?: string; y?: number; q?: string; i?: [string, number, number] }

// IMDb's suggestion server doesn't allow other sites to read its answers with fetch, so the phone's
// browser blocked every lookup. Its JSONP version works, and it runs inside a sandboxed frame that
// can't see this site's storage (where the passcode is), so IMDb's script can only hand back the list.
let jsonpSeq = 0
function imdbSuggest(query: string): Promise<ImdbHit[]> {
  return new Promise((resolve, reject) => {
    const key = `imdb${++jsonpSeq}`
    const frame = document.createElement('iframe')
    frame.setAttribute('sandbox', 'allow-scripts')
    frame.style.display = 'none'
    const done = (fn: () => void) => {
      clearTimeout(timer)
      window.removeEventListener('message', onMessage)
      frame.remove()
      fn()
    }
    const onMessage = (e: MessageEvent) => {
      if (e.source !== frame.contentWindow || e.data?.key !== key) return
      done(() => (e.data.error ? reject(new Error('imdb')) : resolve(e.data.hits ?? [])))
    }
    const timer = setTimeout(() => done(() => reject(new Error('timeout'))), 12000)
    window.addEventListener('message', onMessage)
    const url = `https://v3.sg.media-imdb.com/suggests/${query.charAt(0)}/${query}.json`
    frame.srcdoc = `<script>
      window['imdb$${query}'] = function (r) { parent.postMessage({ key: '${key}', hits: (r && r.d) || [] }, '*') }
    </script><script src="${url}" onerror="parent.postMessage({ key: '${key}', error: true }, '*')"></script>`
    document.body.appendChild(frame)
  })
}

export interface Candidate {
  imdb: string
  title: string
  year: string
  kind: 'movie' | 'series'
  type: string // IMDb's label: feature, TV series...
  poster: string
}

const MOVIE_TYPES = ['feature', 'TV movie']
const SERIES_TYPES = ['TV series', 'TV mini-series']

const smaller = (url: string) => url.replace(/\._V1_.*\.jpg$/, '._V1_SX500.jpg')

// films and series IMDb suggests for a title, in IMDb's own order (most popular first)
export async function imdbCandidates(title: string): Promise<Candidate[]> {
  // IMDb names its answer after the query, so keep the query to plain letters and digits
  const q = title.normalize('NFD').toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 60)
  if (!q) return []
  const hits = await imdbSuggest(q)
  return hits
    .filter((h) => h.id?.startsWith('tt') && h.i?.[0] && [...MOVIE_TYPES, ...SERIES_TYPES].includes(h.q ?? ''))
    .map((h) => ({
      imdb: h.id, title: h.l ?? '', year: h.y ? String(h.y) : '', type: h.q ?? '',
      kind: SERIES_TYPES.includes(h.q ?? '') ? 'series' as const : 'movie' as const, poster: smaller(h.i![0]),
    }))
}

async function fromImdb(show: Show): Promise<Found | null> {
  const list = await imdbCandidates(show.title)
  if (!list.length) return null
  const t = norm(show.title)
  // the exact title counts most, then the right kind (movie or series), then the year; ties keep IMDb's order
  const score = (c: Candidate, i: number) =>
    (norm(c.title) === t ? 4 : 0) + (c.kind === show.kind ? 2 : 0) + (show.year && c.year === show.year ? 0.5 : 0) - i * 0.01
  const best = list.map((c, i) => ({ c, s: score(c, i) })).sort((a, b) => b.s - a.s)[0].c
  return { poster: best.poster, year: best.year || undefined, imdb: best.imdb }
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
