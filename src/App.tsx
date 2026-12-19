import { useEffect, useState } from 'react'
import { HashRouter, Route, Routes } from 'react-router-dom'
import AddPlace from './pages/AddPlace'
import Home from './pages/Home'
import Pick from './pages/Pick'
import PlacePage from './pages/PlacePage'
import Settings from './pages/Settings'
import SignIn from './pages/SignIn'
import Stats from './pages/Stats'
import Wishlist from './pages/Wishlist'
import { backend, StoreProvider } from './store'
import type { AppUser } from './types'
import { Nav } from './ui'

export default function App() {
  // undefined until we've checked whether this phone has signed in before
  const [user, setUser] = useState<AppUser | null | undefined>(undefined)

  useEffect(() => backend.watchAuth(setUser), [])

  if (user === undefined) return <div className="app"><div className="page center"><p>Loading...</p></div></div>
  if (!user) return <div className="app"><SignIn /></div>

  return (
    <div className="app">
      <StoreProvider user={user}>
        <HashRouter>
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/pick" element={<Pick />} />
            <Route path="/place/:id" element={<PlacePage />} />
            <Route path="/place/:id/edit" element={<AddPlace />} />
            <Route path="/wish" element={<Wishlist />} />
            <Route path="/add" element={<AddPlace />} />
            <Route path="/stats" element={<Stats />} />
            <Route path="/settings" element={<Settings />} />
          </Routes>
          <Nav />
        </HashRouter>
      </StoreProvider>
    </div>
  )
}
