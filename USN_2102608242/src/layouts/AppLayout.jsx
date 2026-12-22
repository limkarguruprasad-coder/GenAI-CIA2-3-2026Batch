import { CircleUserRound, Heart, MapPin, Moon, Search, ShoppingBasket, Sun } from 'lucide-react'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { useEffect, useState } from 'react'
import { Link, Outlet, useLocation } from 'react-router-dom'
import Sidebar from '../components/Sidebar'
import { useApp } from '../context/AppContext'
import { useAuth } from '../context/AuthContext'

export default function AppLayout() {
  const [dark, setDark] = useState(() => localStorage.getItem('smartbasket-theme') === 'dark')
  const location = useLocation()
  const reduce = useReducedMotion()
  const { profile, user } = useAuth()
  const { shoppingList } = useApp()
  useEffect(() => {
    document.documentElement.dataset.theme = dark ? 'dark' : 'light'
    localStorage.setItem('smartbasket-theme', dark ? 'dark' : 'light')
  }, [dark])
  const name = profile?.full_name || user?.user_metadata?.full_name || user?.email?.split('@')[0] || 'Account'
  const initials = name.split(/\s+/).slice(0, 2).map(part => part[0]).join('').toUpperCase()
  return <div className="app-shell min-h-screen"><div className="ambient-glow" aria-hidden="true" /><header className="app-header sticky top-0 z-40"><div className="topbar-inner"><Link to="/" className="wordmark" aria-label="SmartBasket home"><span className="wordmark-mark">S</span><span>SmartBasket</span><span className="wordmark-ai">AI</span></Link><div className="location-chip"><MapPin size={13} /><span>Delivering to <b>your household</b></span></div><Sidebar /><div className="topbar-actions"><Link className="utility-search" to="/inventory" aria-label="Search your pantry"><Search size={15} /><span>Search basket</span><kbd>⌘ K</kbd></Link><Link className="wishlist-trigger" to="/#featured-title" aria-label="Open wishlist"><Heart size={16} /></Link><button className="mode-button" onClick={() => setDark(value => !value)} aria-label={`Switch to ${dark ? 'light' : 'dark'} mode`} title={`Switch to ${dark ? 'light' : 'dark'} mode`}>{dark ? <Sun size={16} /> : <Moon size={16} />}<span className="sr-only">{dark ? 'Light mode' : 'Dark mode'}</span></button><Link className="basket-trigger" to="/shopping-list" aria-label={`Open basket, ${shoppingList.length} items`}><ShoppingBasket size={17} /><span className="basket-trigger-label">Basket</span><span className="basket-count">{shoppingList.length}</span></Link><Link className="account-trigger" to="/profile" aria-label={`Account: ${name}`} title={name}><span>{initials || <CircleUserRound size={16} />}</span></Link></div></div></header><main className="app-main mx-auto max-w-[1500px] px-4 py-6 sm:px-6 sm:py-8 lg:px-9"><AnimatePresence mode="wait" initial={false}><motion.div key={location.pathname} initial={reduce ? false : { opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={reduce ? undefined : { opacity: 0, y: -4 }} transition={{ duration: reduce ? 0 : .2 }}><Outlet /></motion.div></AnimatePresence></main><footer className="store-footer"><div className="store-footer-brand"><span className="wordmark-mark">S</span><div><b>SmartBasket</b><small>Good food, good rhythm.</small></div></div><div className="store-footer-links"><div><b>Shop</b><Link to="/inventory">Pantry</Link><Link to="/recipes">Recipes</Link></div><div><b>Household</b><Link to="/shopping-list">Shopping list</Link><Link to="/analytics">Analytics</Link></div><div><b>Support</b><Link to="/assistant">AI assistant</Link><Link to="/profile">Account</Link></div></div><div className="store-footer-bottom"><span>© {new Date().getFullYear()} SmartBasket</span><a href="#top" onClick={event => { event.preventDefault(); window.scrollTo({ top: 0, behavior: 'smooth' }) }}>Back to top ↑</a><span className="footer-status"><i /> All systems operational</span></div></footer></div>
}
