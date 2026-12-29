import type { ReactNode } from 'react'
import { Link, NavLink, useNavigate } from 'react-router-dom'
import { avgRating, categoryOf, fmtDate, fmtScore, tilt } from './lib'
import { useStore } from './store'
import { hardRefresh } from './update'
import type { Category, Place } from './types'

const PATHS: Record<string, ReactNode> = {
  coffee: <><path d="M5 9h11v5a5 5 0 0 1-5 5h-1a5 5 0 0 1-5-5z" /><path d="M16 10h1.5a2.5 2.5 0 0 1 0 5H16" /><path d="M8 4v2M12 4v2" /></>,
  food: <path d="M7 3v8M5 3v4a2 2 0 0 0 4 0V3M7 11v10M17 3c-2 2-2.5 5-2.5 8H17v10" />,
  dessert: <><path d="M8 11a4 4 0 1 1 8 0z" /><path d="M8 11l4 10 4-10" /></>,
  bakery: <><path d="M4 14a4 4 0 0 1 2-7.5 6 6 0 0 1 12 0A4 4 0 0 1 20 14v5H4z" /><path d="M9 14v5M15 14v5" /></>,
  cinema: <><rect x="3" y="7" width="18" height="12" rx="2" /><path d="M3 11h18M8 7l2 4M13 7l2 4" /></>,
  star: <path d="M12 3l2.7 5.6 6.1.8-4.5 4.2 1.1 6-5.4-3-5.4 3 1.1-6L3.2 9.4l6.1-.8z" />,
  ball: <><circle cx="12" cy="12" r="9" /><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18" /></>,
  tree: <><path d="M12 3l6 8h-3l4 6H5l4-6H6z" /><path d="M12 17v4" /></>,
  pin: <><path d="M12 21s-7-6.2-7-11a7 7 0 0 1 14 0c0 4.8-7 11-7 11z" /><circle cx="12" cy="10" r="2.5" /></>,
  heart: <path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.5A4 4 0 0 1 19 10c0 5.6-7 10-7 10z" />,
  plus: <path d="M12 5v14M5 12h14" />,
  chart: <path d="M5 20V10M12 20V4M19 20v-7" />,
  back: <path d="M15 5l-7 7 7 7" />,
  down: <path d="M6 9l6 6 6-6" />,
  gear: <><circle cx="12" cy="12" r="3" /><path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M5.6 18.4l2.1-2.1M16.3 7.7l2.1-2.1" /></>,
  dice: <><rect x="3" y="3" width="18" height="18" rx="4" /><circle cx="8.5" cy="8.5" r="1" /><circle cx="12" cy="12" r="1" /><circle cx="15.5" cy="15.5" r="1" /></>,
  phone: <path d="M6 3h3l2 5-2.5 1.5a11 11 0 0 0 6 6L16 13l5 2v3a3 3 0 0 1-3 3A15 15 0 0 1 3 6a3 3 0 0 1 3-3z" />,
  menu: <><path d="M6 3h12v18H6z" /><path d="M9 8h6M9 12h6M9 16h3" /></>,
  x: <path d="M6 6l12 12M18 6L6 18" />,
  camera: <><rect x="3" y="3" width="18" height="18" rx="5" /><circle cx="12" cy="12" r="4" /><circle cx="17.5" cy="6.5" r="0.8" /></>,
  picture: <><rect x="3" y="5" width="18" height="14" rx="3" /><circle cx="8.5" cy="10" r="1.5" /><path d="M4 17l5-4 3 2.5 4-4.5 5 5" /></>,
  refresh: <><path d="M20 11a8 8 0 1 0-2.3 5.7" /><path d="M20 4v7h-7" /></>,
  share: <><circle cx="18" cy="5" r="2.5" /><circle cx="6" cy="12" r="2.5" /><circle cx="18" cy="19" r="2.5" /><path d="M8.2 10.8l7.6-4.4M8.2 13.2l7.6 4.4" /></>,
  pencil: <path d="M4 20h4L19 9l-4-4L4 16z" />,
  film: <><rect x="4" y="3" width="16" height="18" rx="2" /><path d="M8 3v18M16 3v18M4 8h4M4 12h4M4 16h4M16 8h4M16 12h4M16 16h4" /></>,
}

export function Icon({ name, size = 22, label }: { name: string; size?: number; label?: string }) {
  return (
    <svg
      width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2"
      strokeLinecap="round" strokeLinejoin="round"
      {...(label ? { role: 'img', 'aria-label': label } : { 'aria-hidden': true })}
    >
      {PATHS[name] ?? PATHS.star}
    </svg>
  )
}

export function Badge({ category, size = 38, rotate = -6, filled }: { category: Category; size?: number; rotate?: number; filled?: boolean }) {
  return (
    <span
      className="badge"
      style={{ width: size, height: size, transform: `rotate(${rotate}deg)`, background: filled ? category.color : '#fff' }}
    >
      <Icon name={category.icon} size={Math.round(size * 0.53)} label={category.name} />
    </span>
  )
}

export function RefreshButton() {
  return (
    <button className="round" aria-label="Refresh" onClick={hardRefresh}>
      <Icon name="refresh" />
    </button>
  )
}

export function BackButton({ to }: { to?: string }) {
  const navigate = useNavigate()
  return (
    <button className="round" aria-label="Back" onClick={() => (to ? navigate(to) : navigate(-1))}>
      <Icon name="back" />
    </button>
  )
}

export function Nav() {
  const items = [
    { to: '/', label: 'Places', icon: 'pin' },
    { to: '/wish', label: 'Want to go', icon: 'heart' },
    { to: '/watch', label: 'Movies', icon: 'film' },
    { to: '/add', label: 'Add', icon: 'plus' },
    { to: '/stats', label: 'Stats', icon: 'chart' },
  ]
  return (
    <nav className="nav five">
      {items.map((item) => (
        <NavLink key={item.to} to={item.to} end={item.to === '/' || item.to === '/add'}>
          <span className="nav-pill"><Icon name={item.icon} /></span>
          {item.label}
        </NavLink>
      ))}
    </nav>
  )
}

export function ratingLine(place: Place, nameOf: (uid: string) => string, myUid: string) {
  const entries = Object.entries(place.ratings)
  if (!entries.length) return 'Not rated yet'
  // show mine first
  entries.sort(([a], [b]) => Number(b === myUid) - Number(a === myUid))
  return entries.map(([uid, r]) => `${nameOf(uid)} ★${fmtScore(r.score)}`).join('  ')
}

export function PlaceTile({ place }: { place: Place }) {
  const { config, stats, nameOf, user } = useStore()
  const cat = categoryOf(config, place.category)
  const s = stats.get(place.id)
  return (
    <Link to={`/place/${place.id}`} className="tile" style={{ background: cat.color }}>
      <span className="row between top">
        <Badge category={cat} rotate={tilt(place.id)} />
        <span className="display count">{s?.count ?? 0}</span>
      </span>
      <span className="col">
        <span className="display tile-name">{place.name}</span>
        <span className="small">{s?.last ? `Last on ${fmtDate(s.last)}` : 'No visits counted'}</span>
        <span className="small strong">{ratingLine(place, nameOf, user.uid)}</span>
      </span>
    </Link>
  )
}

export function Chips({ options, value, onChange }: { options: string[]; value: string; onChange(v: string): void }) {
  return (
    <div className="chips">
      {options.map((opt) => (
        <button key={opt} className={'chip' + (opt === value ? ' on' : '')} aria-pressed={opt === value} onClick={() => onChange(opt)}>
          {opt}
        </button>
      ))}
    </div>
  )
}

export const averageText = (place: Place) => {
  const avg = avgRating(place)
  return avg == null ? '' : `Rated ${fmtScore(Math.round(avg * 10) / 10)} on average`
}

const STAR = 'M12 2.5l2.9 6 6.6.8-4.9 4.5 1.3 6.5L12 17.1l-5.9 3.2 1.3-6.5-4.9-4.5 6.6-.8z'

function Star({ fill, size }: { fill: number; size: number }) {
  return (
    <span className="star" style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true"><path d={STAR} fill="#fff" stroke="#000" strokeWidth="2" strokeLinejoin="round" /></svg>
      <span className="star-fill" style={{ width: `${fill * 100}%` }}>
        <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true"><path d={STAR} fill="#FFC21A" stroke="#000" strokeWidth="2" strokeLinejoin="round" /></svg>
      </span>
    </span>
  )
}

// five stars, half stars included
export function Stars({ value, size = 22 }: { value: number; size?: number }) {
  return (
    <span className="stars" role="img" aria-label={`${fmtScore(value)} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map((n) => <Star key={n} size={size} fill={Math.max(0, Math.min(1, value - n + 1))} />)}
    </span>
  )
}

// tap a star to rate; tap the left half of a star for a half star
export function StarInput({ value, onChange }: { value: number; onChange(v: number): void }) {
  return (
    <span className="stars input-stars" role="radiogroup" aria-label="Your rating">
      {[1, 2, 3, 4, 5].map((n) => (
        <span key={n} className="star-hit">
          <Star size={40} fill={Math.max(0, Math.min(1, value - n + 1))} />
          <button type="button" className="half left" role="radio" aria-checked={value === n - 0.5} aria-label={`${n - 0.5} stars`} onClick={() => onChange(Math.max(0.5, n - 0.5))} />
          <button type="button" className="half right" role="radio" aria-checked={value === n} aria-label={`${n} star${n > 1 ? 's' : ''}`} onClick={() => onChange(n)} />
        </span>
      ))}
    </span>
  )
}
