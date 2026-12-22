import { ArrowRight, Check, ChevronRight, Heart, Leaf, MapPin, Search, ShieldCheck, Sparkles, Truck, X } from 'lucide-react'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useApp } from '../context/AppContext'

const money = value => value == null ? 'Price not set' : `₹${Number(value).toFixed(2)}`
const categoryCards = [
  { name: 'Fruits & Vegetables', emoji: '🥬', tone: 'mint', detail: 'Fresh picks for every meal' },
  { name: 'Dairy & Breakfast', emoji: '🥛', tone: 'cream', detail: 'Good mornings, made easy' },
  { name: 'Snacks & Beverages', emoji: '🥨', tone: 'peach', detail: 'Little joys for the day' },
  { name: 'Bakery', emoji: '🥐', tone: 'lavender', detail: 'Warm, comforting favourites' },
  { name: 'Personal Care', emoji: '🧴', tone: 'sky', detail: 'Feel-good essentials' },
  { name: 'Household Essentials', emoji: '🫧', tone: 'sand', detail: 'A smoother home, daily' },
]

export default function DashboardStudio({ name }) {
  const { inventory, shoppingList, addListItem, notify, syncStatus } = useApp()
  const reduce = useReducedMotion()
  const [query, setQuery] = useState('')
  const [wishlist, setWishlist] = useState([])
  const [cartNotice, setCartNotice] = useState('')
  const [showSearch, setShowSearch] = useState(false)
  const products = useMemo(() => inventory.slice(0, 8), [inventory])
  const filteredProducts = products.filter(item => item.name.toLowerCase().includes(query.toLowerCase()))
  const firstName = name?.split(' ')[0] || 'there'
  const addProduct = async item => {
    const existing = shoppingList.find(row => row.name.toLowerCase() === item.name.toLowerCase())
    if (existing) { setCartNotice(`${item.name} is already in your basket`); notify(`${item.name} is already in your basket`); return }
    await addListItem(item.name, item.category, { quantity: 1, unit: item.raw?.unit || 'pcs', estimatedPrice: item.raw?.estimated_price, source: 'Featured product' })
    setCartNotice(`${item.name} added to basket`)
  }
  const toggleWish = item => setWishlist(current => current.includes(item.id) ? current.filter(id => id !== item.id) : [...current, item.id])
  return <div className="storefront">
    <section className="store-hero" aria-labelledby="store-title">
      <div className="store-hero-copy">
        <motion.div initial={reduce ? false : { opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: .35 }} className="store-kicker"><span className="live-dot" /> {syncStatus === 'synced' ? 'HOUSEHOLD SYNC · LIVE' : 'SMARTBASKET · READY'}</motion.div>
        <motion.p initial={reduce ? false : { opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: .08 }} className="store-greeting">Good day, {firstName}.</motion.p>
        <motion.h1 id="store-title" initial={reduce ? false : { opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: .12, duration: .45 }}>Freshness delivered<br />to <em>your doorstep.</em></motion.h1>
        <motion.p className="store-hero-description" initial={reduce ? false : { opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: .2 }}>A calmer way to shop for your home. Discover what you need, keep what matters close, and make every basket count.</motion.p>
        <div className="store-hero-actions"><Link to="/inventory" className="store-primary-button">Shop your pantry <ArrowRight size={16} /></Link><a href="#categories" className="store-secondary-link">Explore categories <ChevronRight size={15} /></a></div>
        <div className="store-hero-meta"><span><MapPin size={14} /> Delivering to your household</span><span><ShieldCheck size={14} /> Secure & considered</span></div>
      </div>
      <div className="hero-product-scene" aria-label="Fresh grocery selection"><div className="scene-orb scene-orb-one" /><div className="scene-orb scene-orb-two" /><div className="scene-card scene-card-left"><span>FRESH PICK</span><b>{products[0]?.name || 'Seasonal greens'}</b><small>Picked for your pantry</small></div><motion.div className="hero-basket" animate={reduce ? undefined : { y: [0, -8, 0], rotate: [-2, 0, -2] }} transition={{ duration: 5, repeat: Infinity, ease: 'easeInOut' }}><div className="hero-basket-handle" /><div className="hero-basket-rim" /><div className="hero-basket-body"><span>{products[0]?.emoji || '🥬'}</span><span>{products[1]?.emoji || '🍎'}</span><span>{products[2]?.emoji || '🥖'}</span></div></motion.div><div className="scene-card scene-card-right"><Sparkles size={15} /><b>Smart restock</b><small>{shoppingList.length} items in your basket</small></div><span className="scene-caption">GOOD FOOD, GOOD RHYTHM.</span></div>
    </section>
    <section className="store-section categories-section" id="categories" aria-labelledby="categories-title"><div className="store-section-heading"><div><p className="store-eyebrow">SHOP BY AISLE</p><h2 id="categories-title">Your everyday,<br /><em>beautifully sorted.</em></h2></div><Link to="/inventory" className="store-inline-link">View all aisles <ArrowRight size={15} /></Link></div><div className="category-grid">{categoryCards.map(card => <motion.div key={card.name} className={`category-card category-${card.tone}`} whileHover={reduce ? undefined : { y: -6 }} transition={{ type: 'spring', stiffness: 260, damping: 20 }}><div className="category-visual"><span>{card.emoji}</span></div><div><h3>{card.name}</h3><p>{card.detail}</p></div><Link to="/inventory" aria-label={`Browse ${card.name}`}><ArrowRight size={16} /></Link></motion.div>)}</div></section>
    <section className="store-section featured-section" aria-labelledby="featured-title"><div className="store-section-heading"><div><p className="store-eyebrow">FROM YOUR PANTRY</p><h2 id="featured-title">Favourites,<br /><em>ready when you are.</em></h2></div><div className="product-tools"><button className={`store-search-toggle ${showSearch ? 'is-open' : ''}`} onClick={() => setShowSearch(value => !value)} aria-label="Search pantry"><Search size={16} /> <span>Search pantry</span></button><Link to="/inventory" className="store-inline-link">Browse inventory <ArrowRight size={15} /></Link></div></div>{showSearch && <div className="store-search-panel"><Search size={17} /><input autoFocus value={query} onChange={event => setQuery(event.target.value)} placeholder="Search items in your pantry" aria-label="Search items in your pantry" /><button onClick={() => { setQuery(''); setShowSearch(false) }} aria-label="Close search"><X size={16} /></button></div>}<div className="product-grid">{filteredProducts.map((item, index) => <ProductCard key={item.id} item={item} index={index} wished={wishlist.includes(item.id)} onWish={() => toggleWish(item)} onAdd={() => addProduct(item)} reduce={reduce} />)}{!filteredProducts.length && <div className="product-empty"><Leaf size={22} /><b>{inventory.length ? 'No pantry item matches that search.' : 'Your pantry is ready for its first pick.'}</b><Link to="/inventory">Open inventory <ArrowRight size={14} /></Link></div>}</div>{cartNotice && <AnimatePresence><motion.div className="basket-toast" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}><Check size={15} /> {cartNotice}<button onClick={() => setCartNotice('')} aria-label="Dismiss notification"><X size={14} /></button></motion.div></AnimatePresence>}</section>
    <section className="offer-banner" aria-label="SmartBasket offer"><div className="offer-copy"><p className="store-eyebrow">THE SMARTBASKET PROMISE</p><h2>More thought in<br /><em>every basket.</em></h2><p>Keep your household moving with thoughtful restocks, real inventory signals, and simple ideas for using what you already have.</p><Link to="/recipes" className="store-light-button">Find a recipe <ArrowRight size={15} /></Link></div><div className="offer-art"><div className="offer-ring" /><span>01</span><b>LESS<br />WASTE</b><small>MORE GOOD<br />DAYS</small></div></section>
    <section className="store-section benefits-section" aria-labelledby="benefits-title"><div className="store-section-heading"><div><p className="store-eyebrow">WHY SMARTBASKET</p><h2 id="benefits-title">Good systems<br /><em>feel effortless.</em></h2></div></div><div className="benefit-grid">{[[Leaf, 'Fresh by default', 'A clear view of what is home, so nothing good gets forgotten.'], [Truck, 'Fast when it matters', 'A household rhythm designed around the moments you actually need.'], [ShieldCheck, 'Safe and secure', 'Your pantry data stays connected to your household, never to clutter.'], [Sparkles, 'Ideas with purpose', 'Recipes and restocks grounded in what you already own.']].map(([Icon, title, copy]) => <div className="benefit-item" key={title}><span className="benefit-icon"><Icon size={19} /></span><h3>{title}</h3><p>{copy}</p></div>)}</div></section>
  </div>
}

function ProductCard({ item, index, wished, onWish, onAdd, reduce }) {
  const price = item.raw?.estimated_price ?? item.raw?.actual_price
  return <motion.article className="product-card" initial={reduce ? false : { opacity: 0, y: 16 }} whileInView={reduce ? undefined : { opacity: 1, y: 0 }} viewport={{ once: true, amount: .2 }} transition={{ delay: index * .05 }} whileHover={reduce ? undefined : { y: -5 }}><div className={`product-image product-image-${index % 4}`}><span>{item.emoji || ['🥑', '🥛', '🍌', '🫙'][index % 4]}</span><button className={`wishlist-button ${wished ? 'is-wished' : ''}`} onClick={onWish} aria-label={`${wished ? 'Remove' : 'Add'} ${item.name} ${wished ? 'from' : 'to'} wishlist`}><Heart size={16} fill={wished ? 'currentColor' : 'none'} /></button>{item.status && item.status !== 'fresh' && <span className="product-status">USE SOON</span>}</div><div className="product-details"><div><h3>{item.name}</h3><p>{item.category || 'Pantry'} · {item.qty || item.raw?.unit || '1 item'}</p></div><span className="product-rating">★ {item.status === 'fresh' ? 'Fresh' : 'Prioritise'}</span></div><div className="product-footer"><b>{money(price)}</b><button onClick={onAdd} aria-label={`Add ${item.name} to basket`}><span>+</span> Add</button></div></motion.article>
}
