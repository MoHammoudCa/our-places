import { useEffect, useState } from 'react'
import { findPoster, POSTER_SOURCE } from './posters'
import { backend } from './store'
import type { Show } from './types'
import { posterColor } from './watchlib'

// the poster, or the first letter on a colour while there's none (or the image won't load)
export function Poster({ show, className = 'poster' }: { show: Show; className?: string }) {
  const [broken, setBroken] = useState(false)
  useEffect(() => setBroken(false), [show.poster])
  if (show.poster && !broken) {
    return <img className={className + ' img'} src={show.poster} alt="" loading="lazy" referrerPolicy="no-referrer" onError={() => setBroken(true)} />
  }
  return <span className={className} style={{ background: posterColor(show) }} aria-hidden="true">{show.title.trim().charAt(0).toUpperCase()}</span>
}

// looks up posters for titles that haven't been looked up yet, one at a time
const busy = new Set<string>()
let running = false
export function usePosterFill(shows: Show[]) {
  useEffect(() => {
    // titles never looked up, and ones looked up before posters came from IMDb
    const todo = shows.filter((s) => (s.posterChecked == null || (s.posterFrom !== POSTER_SOURCE && s.posterFrom !== 'manual')) && !busy.has(s.id))
    if (!todo.length || running) return
    running = true
    ;(async () => {
      try {
      for (const show of todo) {
        busy.add(show.id)
        const found = await findPoster(show)
        const { id, ...data } = show
        if (found === 'offline') {
          // can't check right now; at least take down a poster from the old lookup, it may be wrong
          if (data.poster) await backend.saveShow(id, { ...data, poster: '' })
          continue
        }
        await backend.saveShow(id, {
          ...data,
          poster: found?.poster ?? '',
          posterChecked: Date.now(),
          posterFrom: POSTER_SOURCE,
          imdb: found?.imdb ?? data.imdb,
          // older lookups sometimes filled in a wrong year, so IMDb's year wins when it found the title
          year: found?.year || data.year || '',
          genre: data.genre || found?.genre || '',
        })
      }
      } catch { /* a failed save shouldn't stop lookups for good */ } finally {
        running = false
      }
    })()
  }, [shows])
}
