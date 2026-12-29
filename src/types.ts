export type WithWho = 'together' | 'solo' | 'work' | 'friends' | 'family'

export interface Rating {
  score: number
  comment: string
  updatedAt: number
}

export interface Place {
  id: string
  name: string
  category: string
  status: 'visited' | 'wishlist'
  area: string
  phone: string
  menuUrl: string
  mapsUrl: string
  priceLevel: number // 0 when we don't know
  tags: string[]
  orderNote: string
  neverAgain: boolean
  ratings: Record<string, Rating>
  wishSource: string
  addedBy: string
  createdAt: number
  instagram: string // handle, without the @
  branches: Branch[] // when the place has more than one location
}

export interface Branch {
  name: string // area of the branch, e.g. "Hamra"
  phone: string
  mapsUrl: string
}

export type PlaceData = Omit<Place, 'id'>

export interface Visit {
  id: string
  placeId: string
  date: string // YYYY-MM-DD
  withWho: WithWho
  note: string
  createdBy: string
}

export type VisitData = Omit<Visit, 'id'>

export interface Category {
  name: string
  color: string
  icon: string
}

export interface Config {
  categories: Category[]
  togetherOnly: boolean
}

export interface AppUser {
  uid: string
  name: string
}

export interface ImportEntry {
  place: PlaceData
  visits: Omit<VisitData, 'placeId'>[]
}

export type ShowKind = 'movie' | 'series'

// a movie or series, watched or on the to-watch list
export interface Show {
  id: string
  title: string
  kind: ShowKind
  status: 'watched' | 'towatch'
  year: string
  genre: string
  where: string // cinema, Netflix, at home...
  note: string
  watchedOn: string // YYYY-MM-DD, empty when we don't know
  ratings: Record<string, Rating>
  addedBy: string
  createdAt: number
  poster?: string // image link, empty when none was found
  posterChecked?: number // when we last looked one up
  posterFrom?: string // 'imdb', or 'manual' for a pasted link
  imdb?: string // IMDb id, tt...
}

export type ShowData = Omit<Show, 'id'>

export interface Snapshot {
  places: Place[]
  visits: Visit[]
  shows: Show[]
  config: Partial<Config>
  photos: Record<string, string> // visit id -> when its photo was saved
  canPhoto: boolean // the sheet's script is new enough to keep photos, and has been set up for it
}

// both the Google Sheet layer and the demo layer implement this
export interface Backend {
  watchAuth(cb: (user: AppUser | null) => void): () => void
  signIn(name?: string, passcode?: string): Promise<void>
  signOut(): Promise<void>
  watch(cb: (snap: Snapshot) => void, onError: (err: Error) => void): () => void
  savePlace(id: string | null, data: PlaceData): Promise<string>
  patchPlace(id: string, patch: Partial<PlaceData>): Promise<void>
  deletePlace(id: string, visitIds: string[]): Promise<void>
  setRating(placeId: string, uid: string, rating: Rating): Promise<void>
  addVisit(visit: VisitData): Promise<string>
  updateVisit(id: string, patch: Partial<VisitData>): Promise<void>
  deleteVisit(id: string): Promise<void>
  savePhoto(visitId: string, data: string): Promise<void> // data: a JPEG as a data: address, '' removes it
  getPhotos(visitIds: string[]): Promise<Record<string, string>>
  saveConfig(patch: Partial<Config>): Promise<void>
  importAll(entries: ImportEntry[]): Promise<void>
  saveShow(id: string | null, data: ShowData): Promise<string>
  deleteShow(id: string): Promise<void>
}
