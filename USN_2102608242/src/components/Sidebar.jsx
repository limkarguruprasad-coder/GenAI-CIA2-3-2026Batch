import { BarChart3, Bell, ChefHat, ChevronDown, Clock3, LayoutDashboard, ListChecks, MessageCircle, Package } from 'lucide-react'
import { motion } from 'motion/react'
import { NavLink } from 'react-router-dom'

const nav = [{ to: '/', label: 'Overview', icon: LayoutDashboard }, { to: '/inventory', label: 'Inventory', icon: Package }, { to: '/shopping-list', label: 'Shopping list', icon: ListChecks }, { to: '/expiry', label: 'Expiry', icon: Clock3 }, { to: '/recipes', label: 'Recipes', icon: ChefHat }, { to: '/assistant', label: 'AI assistant', icon: MessageCircle }, { to: '/analytics', label: 'Analytics', icon: BarChart3 }, { to: '/notifications', label: 'Alerts', icon: Bell }]

export default function Sidebar() {
  return <nav aria-label="Main navigation" className="main-nav">{nav.map(({ to, label, icon: Icon }) => <NavLink key={to} to={to} end={to === '/'} className={({ isActive }) => `main-nav-link ${isActive ? 'active' : ''}`}><span>{label}</span><ChevronDown size={12} className="nav-chevron" /><motion.span className="nav-link-icon" whileHover={{ y: -2 }}><Icon size={14} /></motion.span></NavLink>)}</nav>
}
