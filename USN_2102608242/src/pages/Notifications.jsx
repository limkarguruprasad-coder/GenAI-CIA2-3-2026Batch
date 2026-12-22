import { AlertTriangle, Bell, Check, Clock3, ShoppingCart, Wallet, XCircle } from 'lucide-react'
import { useEffect, useState } from 'react'
import PageHeader from '../components/PageHeader'
import Badge from '../components/Badge'
import { useApp } from '../context/AppContext'
import { fetchNotifications, generateNotifications, markNotificationRead } from '../services/notificationService'

const iconByType = { low_stock: ShoppingCart, expiry_soon: Clock3, expired: XCircle, budget_alert: Wallet, ai_tip: Bell }
const toneByType = { low_stock: 'indigo', expiry_soon: 'amber', expired: 'rose', budget_alert: 'amber', ai_tip: 'green' }

export default function Notifications() {
  const { householdId, syncStatus } = useApp()
  const [items, setItems] = useState([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const refresh = async () => { if (!householdId || syncStatus !== 'synced') return; setLoading(true); setError(''); try { setItems(await generateNotifications(householdId)) } catch (e) { setError(e.message || 'Could not load notifications.') } finally { setLoading(false) } }
  useEffect(() => { refresh() }, [householdId, syncStatus])
  const unread = items.filter(item => !item.is_read).length
  const read = async item => { if (item.is_read) return; try { await markNotificationRead(item.id); setItems(current => current.map(entry => entry.id === item.id ? { ...entry, is_read: true } : entry)) } catch (e) { setError(e.message || 'Could not update notification.') } }
  return <><PageHeader eyebrow="Stay ahead" title="Notifications" description="Alerts are derived from your current inventory, active shopping list, and household budget." action={<button className="btn-secondary" onClick={refresh} disabled={loading}><Bell size={17} /> {loading ? 'Refreshing...' : 'Refresh alerts'}</button>} />
    {syncStatus !== 'synced' && <div className="card p-8 text-center"><Bell className="mx-auto text-emerald-600" size={32} /><h2 className="mt-4 text-xl font-extrabold">Connect your household to see alerts</h2><p className="mx-auto mt-2 max-w-md text-sm leading-6 text-slate-500">Notifications appear after Supabase is connected and inventory or shopping records exist.</p></div>}
    {error && <div className="mb-5 rounded-2xl border border-rose-100 bg-rose-50 p-4 text-sm text-rose-700">{error}</div>}
    {syncStatus === 'synced' && <><div className="mb-5 grid gap-4 sm:grid-cols-3"><div className="card p-5"><p className="text-sm text-slate-500">Unread alerts</p><p className="mt-2 text-2xl font-extrabold">{unread}</p></div><div className="card p-5"><p className="text-sm text-slate-500">Total alerts</p><p className="mt-2 text-2xl font-extrabold">{items.length}</p></div><div className="card p-5"><p className="text-sm text-slate-500">Alert scope</p><p className="mt-2 text-2xl font-extrabold">Today</p></div></div><div className="card divide-y divide-slate-100 p-2">{items.map(item => { const Icon = iconByType[item.type] || AlertTriangle; return <button key={item.id} onClick={() => read(item)} className={`flex w-full items-start gap-4 rounded-2xl p-4 text-left transition hover:bg-emerald-50 ${item.is_read ? 'opacity-65' : ''}`}><span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-emerald-50 text-emerald-700"><Icon size={19} /></span><span className="min-w-0 flex-1"><span className="flex flex-wrap items-center gap-2"><strong className="text-sm">{item.title}</strong>{!item.is_read && <Badge tone={toneByType[item.type] || 'green'}>New</Badge>}</span><span className="mt-1 block text-sm leading-6 text-slate-500">{item.message}</span><span className="mt-2 block text-xs text-slate-400">{new Date(item.created_at).toLocaleString()}</span></span>{!item.is_read && <Check size={17} className="mt-1 text-emerald-600" />}</button> })}{!items.length && <div className="p-10 text-center"><Check className="mx-auto text-emerald-600" size={30} /><h2 className="mt-4 text-lg font-extrabold">You’re all caught up</h2><p className="mt-2 text-sm text-slate-500">No low-stock, expiry, shopping-list, or budget alerts were generated from your records today.</p></div>}</div></>}
  </>
}
