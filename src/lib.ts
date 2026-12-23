import type { Category, Config, Place, Visit, WithWho } from './types'

export const PALETTE = ['#FFE14D', '#FF9EBB', '#7CE0C3', '#D5B8FF', '#A9BDFF', '#FFB36B', '#B9F18C', '#8FE3F5']

export const DEFAULT_CATEGORIES: Category[] = [
  { name: 'Coffee', color: '#FFE14D', icon: 'coffee' },
  { name: 'Food', color: '#FF9EBB', icon: 'food' },
  { name: 'Dessert', color: '#7CE0C3', icon: 'dessert' },
  { name: 'Bakery', color: '#D5B8FF', icon: 'bakery' },
  { name: 'Cinema', color: '#A9BDFF', icon: 'cinema' },
  { name: 'Activity', color: '#FFB36B', icon: 'star' },
  { name: 'Sports', color: '#B9F18C', icon: 'ball' },
  { name: 'Outdoors', color: '#8FE3F5', icon: 'tree' },
]

export const WITH_WHO: Record<WithWho, string> = {
  together: 'Together',
  solo: 'Solo',
  work: 'Work',
  friends: 'Friends',
  family: 'Family',
}

export function categoryOf(config: Config, name: string): Category {
  return config.categories.find((c) => c.name === name) ?? { name, color: '#FFFFFF', icon: 'star' }
}

export function blankPlace(uid: string): Omit<Place, 'id'> {
  return {
    name: '', category: 'Coffee', status: 'visited', area: '', phone: '', menuUrl: '', mapsUrl: '',
    priceLevel: 0, tags: [], orderNote: '', neverAgain: false, ratings: {}, wishSource: '',
    addedBy: uid, createdAt: Date.now(), instagram: '', branches: [],
  }
}

const pad = (n: number) => String(n).padStart(2, '0')

export function isoDate(d: Date) {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

export const today = () => isoDate(new Date())

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

export function fmtDate(iso: string) {
  const [y, m, d] = iso.split('-').map(Number)
  const short = `${MONTHS[m - 1]} ${d}`
  return y === new Date().getFullYear() ? short : `${short}, ${y}`
}

export function daysSince(iso: string) {
  const [y, m, d] = iso.split('-').map(Number)
  const then = new Date(y, m - 1, d).getTime()
  const now = new Date()
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime()
  return Math.round((start - then) / 86400000)
}

export function avgRating(place: Place) {
  const scores = Object.values(place.ratings).map((r) => r.score)
  if (!scores.length) return null
  return scores.reduce((a, b) => a + b, 0) / scores.length
}

export const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`

export const fmtScore = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(1))

export function telHref(phone: string) {
  return 'tel:' + phone.replace(/[^\d+]/g, '')
}

// people paste links without the https part all the time
export function cleanUrl(raw: string) {
  const url = raw.trim()
  if (!url) return ''
  if (/^https?:\/\//i.test(url)) return url
  return /^[\w-]+(\.[\w-]+)+/.test(url) ? 'https://' + url : ''
}

export interface PlaceStats {
  visits: Visit[] // newest first, every visit
  count: number // respects the "together only" setting
  last: string | null
}

export function buildStats(places: Place[], visits: Visit[], togetherOnly: boolean) {
  const map = new Map<string, PlaceStats>()
  for (const p of places) map.set(p.id, { visits: [], count: 0, last: null })
  for (const v of visits) map.get(v.placeId)?.visits.push(v)
  for (const s of map.values()) {
    s.visits.sort((a, b) => b.date.localeCompare(a.date))
    const counted = togetherOnly ? s.visits.filter((v) => v.withWho === 'together' || v.withWho === 'friends' || v.withWho === 'family') : s.visits
    s.count = counted.length
    s.last = counted[0]?.date ?? null
  }
  return map
}

export type PickMode = 'favourite' | 'while' | 'new'

export function pickCandidates(places: Place[], stats: Map<string, PlaceStats>, mode: PickMode, category: string) {
  const pool = places.filter((p) => !p.neverAgain && (category === 'All' || p.category === category))
  if (mode === 'new') return pool.filter((p) => p.status === 'wishlist')
  const visited = pool.filter((p) => p.status === 'visited')
  if (mode === 'favourite') return visited.filter((p) => (avgRating(p) ?? 0) >= 4)
  return visited.filter((p) => {
    const last = stats.get(p.id)?.last
    return last != null && daysSince(last) >= 60
  })
}

// random, but a place we haven't been to for a while is more likely to come up
export function pickOne(candidates: Place[], stats: Map<string, PlaceStats>, skip: string[]) {
  let pool = candidates.filter((p) => !skip.includes(p.id))
  if (!pool.length) pool = candidates
  if (!pool.length) return null
  const weights = pool.map((p) => {
    const last = stats.get(p.id)?.last
    return last ? Math.min(Math.max(daysSince(last), 1), 120) : 30
  })
  let roll = Math.random() * weights.reduce((a, b) => a + b, 0)
  for (let i = 0; i < pool.length; i++) {
    roll -= weights[i]
    if (roll <= 0) return pool[i]
  }
  return pool[pool.length - 1]
}

// small stable tilt per place so the stickers don't all sit straight
export function tilt(id: string) {
  let h = 0
  for (const ch of id) h = (h * 31 + ch.charCodeAt(0)) % 997
  const deg = (h % 13) - 6
  return deg === 0 ? 4 : deg
}

// the message for sharing a place on WhatsApp: our ratings, comments and how to find it
export function shareText(place: Place, visitCount: number) {
  const lines = [`📍 *${place.name}*`]
  const sub = [place.category, place.priceLevel > 0 && '$'.repeat(place.priceLevel), place.area].filter(Boolean).join(' · ')
  if (sub) lines.push(sub)
  const ratings = Object.entries(place.ratings)
  if (ratings.length) {
    lines.push('')
    for (const [who, r] of ratings) {
      lines.push(`⭐ ${who}: ${fmtScore(r.score)}/5${r.comment ? ` - "${r.comment}"` : ''}`)
    }
  }
  if (place.orderNote) lines.push('', `🍽️ What to order: ${place.orderNote}`)
  if (visitCount > 1) lines.push(`We've been ${visitCount} times`)
  const links: string[] = []
  const branches = place.branches ?? []
  if (branches.length > 1) {
    for (const b of branches.slice(0, 4)) {
      const bits = [b.phone && `📞 ${b.phone}`, cleanUrl(b.mapsUrl) && `🗺️ ${cleanUrl(b.mapsUrl)}`].filter(Boolean).join('\n   ')
      if (bits) links.push(`*${b.name || 'Branch'}*\n   ${bits}`)
    }
  } else {
    const phone = branches[0]?.phone || place.phone
    if (phone) links.push(`📞 ${phone}`)
    const maps = cleanUrl(branches[0]?.mapsUrl || place.mapsUrl)
    if (maps) links.push(`🗺️ ${maps}`)
  }
  const menu = cleanUrl(place.menuUrl)
  if (menu) links.push(`📋 Menu: ${menu}`)
  if (place.instagram) links.push(`📸 ${igUrl(place.instagram)}`)
  if (links.length) lines.push('', ...links)
  return lines.join('\n')
}

export const whatsappHref = (text: string) => `https://wa.me/?text=${encodeURIComponent(text)}`

// accepts "@name", "name" or a full instagram.com link
export function igHandle(raw: string) {
  const s = raw.trim()
  const m = s.match(/instagram\.com\/([\w.]+)/i)
  return (m ? m[1] : s.replace(/^@/, '')).replace(/[^\w.]/g, '')
}
export const igUrl = (raw: string) => (igHandle(raw) ? `https://www.instagram.com/${igHandle(raw)}/` : '')

export const mapsSearchUrl = (query: string) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`
export const igSearchUrl = (name: string) => `https://www.google.com/search?q=${encodeURIComponent(name + ' Lebanon instagram')}`
