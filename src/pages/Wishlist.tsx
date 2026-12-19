import { Link } from 'react-router-dom'
import { categoryOf, today } from '../lib'
import { backend, useStore } from '../store'
import type { Place } from '../types'
import { Badge, Icon } from '../ui'

export default function Wishlist() {
  const { places, config, nameOf, user } = useStore()
  const list = places.filter((p) => p.status === 'wishlist').sort((a, b) => b.createdAt - a.createdAt)

  async function weWent(place: Place) {
    await backend.addVisit({ placeId: place.id, date: today(), withWho: 'together', note: '', createdBy: user.uid })
    await backend.patchPlace(place.id, { status: 'visited' })
  }

  return (
    <div className="page">
      <div className="col">
        <h1>Want to go</h1>
        <p>{list.length === 1 ? '1 place waiting' : `${list.length} places waiting`} for a free evening</p>
      </div>

      {list.map((place) => {
        const cat = categoryOf(config, place.category)
        return (
          <div key={place.id} className="card shadow row">
            <Badge category={cat} size={46} filled />
            <Link to={`/place/${place.id}`} className="col grow">
              <span className="display tile-name">{place.name}</span>
              <span className="small strong">Added by {place.addedBy === user.uid ? 'you' : nameOf(place.addedBy)}</span>
              {place.wishSource && <span className="small">{place.wishSource}</span>}
            </Link>
            <button className="chip yellow" onClick={() => weWent(place)}>We went</button>
          </div>
        )
      })}

      <Link className="btn dashed" to="/add?wish=1"><Icon name="plus" size={20} />Add a place to try</Link>
      {list.length > 0 && (
        <Link className="btn big" style={{ background: '#A9BDFF' }} to="/pick?mode=new"><Icon name="dice" />Pick from this list</Link>
      )}
    </div>
  )
}
