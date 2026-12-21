import type { Show } from './types'

// Posters come from IMDb's search suggestions (the list IMDb's own search box shows), which need
// no account or key. A series IMDb doesn't have falls back to TVmaze, but only on an exact name.
// What's found is saved with the show, so each title is looked up once for both phones.

export const POSTER_SOURCE = 'imdb2' // bumped so titles the blocked lookup marked as 'no poster' get looked up again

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

async function fromImdb(show: Show): Promise<Found | null> {
  // IMDb names its answer after the query, so keep the query to plain letters and digits
  const q = show.title.normalize('NFD').toLowerCase().replace(/[^a-z0-9]/g, '')
  if (!q) return null
  const hits = (await imdbSuggest(q)).filter((h) => h.id?.startsWith('tt') && h.i?.[0])
  const wanted = show.kind === 'series' ? ['TV series', 'TV mini-series'] : ['feature', 'TV movie']
  const t = norm(show.title)
  const kindOk = (h: ImdbHit) => wanted.includes(h.q ?? '')
  const yearOk = (h: ImdbHit) => !show.year || String(h.y) === show.year
  const best =
    hits.find((h) => norm(h.l ?? '') === t && kindOk(h) && yearOk(h)) ||
    hits.find((h) => norm(h.l ?? '') === t && kindOk(h)) ||
    hits.find((h) => norm(h.l ?? '') === t) ||
    // IMDb ranks by popularity, so the first film or series of the right kind is usually the one
    hits.find((h) => kindOk(h) && yearOk(h))
  const image = best?.i?.[0]
  if (!best || !image) return null
  // the full-size picture is huge; this asks IMDb's image server for one 500 pixels wide
  return { poster: image.replace(/\._V1_.*\.jpg$/, '._V1_SX500.jpg'), year: best.y ? String(best.y) : undefined, imdb: best.id }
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
