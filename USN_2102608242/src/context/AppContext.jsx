import { createContext, useContext, useEffect, useMemo, useState } from 'react'
import { useAuth } from './AuthContext'
import { fetchInventory, createInventoryItem, updateInventoryItem, deleteInventoryItem } from '../services/inventoryService'
import { fetchActiveShoppingList, fetchShoppingBudget, updateShoppingListItem, updateShoppingListQuantity, addShoppingListItem, removeShoppingListItem, updateShoppingBudget } from '../services/shoppingListService'
import { ensureHouseholdId } from '../services/householdService'
import { isSupabaseConfigured } from '../services/supabaseClient'

const AppContext = createContext(null)
const initialInventory = []
const initialShoppingList = [
  { id: 1, name: 'Greek Yogurt', category: 'Dairy', checked: false, source: 'Smart suggestion' },
  { id: 2, name: 'Bananas', category: 'Produce', checked: false, source: 'Weekly staple' },
  { id: 3, name: 'Rolled Oats', category: 'Pantry', checked: true, source: 'Recipe match' },
]

export function AppProvider({ children }) {
  const { user } = useAuth()
  const [inventory, setInventory] = useState(initialInventory)
  const [shoppingList, setShoppingList] = useState(initialShoppingList.map(item => ({ ...item, quantity: 1, unit: 'pcs', estimatedPrice: null, actualPrice: null })))
  const [shoppingBudget, setShoppingBudget] = useState(0)
  const [householdId, setHouseholdId] = useState('')
  const [inventoryLoading, setInventoryLoading] = useState(false)
  const [inventoryError, setInventoryError] = useState('')
  const [toast, setToast] = useState('')
  const [syncStatus, setSyncStatus] = useState(isSupabaseConfigured ? 'connecting' : 'mock')

  const notify = message => { setToast(message); window.setTimeout(() => setToast(''), 2400) }

  const refreshInventory = async (nextHouseholdId = householdId) => {
    if (!isSupabaseConfigured || !user) { setSyncStatus('mock'); return }
    setInventoryLoading(true); setInventoryError('')
    try {
      let resolvedHouseholdId = nextHouseholdId
      if (!resolvedHouseholdId) {
        resolvedHouseholdId = await ensureHouseholdId(null, `${user.user_metadata?.full_name || 'My'}'s SmartBasket`)
        setHouseholdId(resolvedHouseholdId || '')
      }
      if (!resolvedHouseholdId) {
        setInventory([])
        setInventoryError('No household is linked to this account yet.')
        setSyncStatus('offline')
        return
      }
      const nextInventory = await fetchInventory(resolvedHouseholdId)
      setInventory(nextInventory)
      setSyncStatus('synced')
    }
    catch (error) { setInventoryError(error.message || 'Could not load inventory.'); setSyncStatus('offline') }
    finally { setInventoryLoading(false) }
  }

  useEffect(() => {
    if (!user || !isSupabaseConfigured) { setSyncStatus(isSupabaseConfigured ? 'connecting' : 'mock'); return }
    let active = true
    const load = async () => {
      try {
        const resolvedId = await ensureHouseholdId(null, `${user.user_metadata?.full_name || 'My'}'s SmartBasket`)
        if (!active) return
        setHouseholdId(resolvedId || '')
        if (!resolvedId) { setInventory([]); setInventoryError('No household is linked to this account yet.'); setSyncStatus('offline'); return }
        const [nextInventory, remoteList, budget] = await Promise.all([fetchInventory(resolvedId), fetchActiveShoppingList(resolvedId), fetchShoppingBudget(resolvedId)])
        if (!active) return
        setInventory(nextInventory); if (remoteList?.items) setShoppingList(remoteList.items); setShoppingBudget(budget); setSyncStatus('synced'); setInventoryError('')
      } catch (error) { if (active) { setSyncStatus('offline'); setInventoryError(error.message || 'Could not connect to Supabase.') } }
    }
    load(); return () => { active = false }
  }, [user?.id])

  const addInventory = async values => { const created = await createInventoryItem(householdId, values); setInventory(items => [created, ...items]); notify(`${created.name} added to inventory`); return created }
  const editInventory = async (itemId, values) => { const updated = await updateInventoryItem(householdId, itemId, values); setInventory(items => items.map(item => item.id === itemId ? updated : item)); notify(`${updated.name} updated`); return updated }
  const removeInventory = async itemId => { await deleteInventoryItem(householdId, itemId); setInventory(items => items.filter(item => item.id !== itemId)); notify('Item removed from inventory') }
  const toggleListItem = async (id, actualPrice = null) => { const item = shoppingList.find(entry => entry.id === id); if (!item) return; const next = !item.checked; setShoppingList(items => items.map(entry => entry.id === id ? { ...entry, checked: next, actualPrice } : entry)); if (syncStatus === 'synced') { try { await updateShoppingListItem(id, next, actualPrice) } catch (error) { setShoppingList(items => items.map(entry => entry.id === id ? { ...entry, checked: !next } : entry)); notify(error.message || 'Could not sync that change') } } }
  const changeListQuantity = async (id, delta) => { const item = shoppingList.find(entry => entry.id === id); if (!item) return; const previous = Number(item.quantity || 1); const next = Math.max(1, previous + delta); if (next === previous) return; setShoppingList(items => items.map(entry => entry.id === id ? { ...entry, quantity: next } : entry)); if (syncStatus === 'synced') { try { await updateShoppingListQuantity(id, next) } catch (error) { setShoppingList(items => items.map(entry => entry.id === id ? { ...entry, quantity: previous } : entry)); notify(error.message || 'Could not update item quantity') } } }
  const addListItem = async (name, category = 'Other', details = {}) => { if (!name.trim()) return; const local = { id: `local-${Date.now()}`, name: name.trim(), category, quantity: details.quantity || 1, unit: details.unit || 'pcs', estimatedPrice: details.estimatedPrice ?? null, actualPrice: null, checked: false, source: details.source || 'Added manually' }; if (shoppingList.some(item => item.name.toLowerCase() === local.name.toLowerCase())) { notify(`${local.name} is already on your list`); return } if (syncStatus === 'synced') { try { const created = await addShoppingListItem(householdId, { name: local.name, category, quantity: local.quantity, unit: local.unit, estimated_price: local.estimatedPrice }); setShoppingList(items => [...items, created]); notify(`${local.name} added to your list`); return created } catch (error) { notify(error.message || 'Could not add that item'); return null } } setShoppingList(items => [...items, local]); notify(`${local.name} added to your list`); return local }
  const removeListItem = async id => { setShoppingList(items => items.filter(item => item.id !== id)); if (syncStatus === 'synced') { try { await removeShoppingListItem(id) } catch (error) { notify(error.message || 'Could not remove that item') } } }
  const saveBudget = async budget => { const value = Math.max(0, Number(budget) || 0); setShoppingBudget(value); if (syncStatus === 'synced') await updateShoppingBudget(householdId, value); notify('Shopping budget updated') }
  const value = useMemo(() => ({ inventory, shoppingList, shoppingBudget, householdId, inventoryLoading, inventoryError, syncStatus, refreshInventory, addInventory, editInventory, removeInventory, toggleListItem, changeListQuantity, addListItem, removeListItem, saveBudget, notify }), [inventory, shoppingList, shoppingBudget, householdId, inventoryLoading, inventoryError, syncStatus])
  return <AppContext.Provider value={value}>{children}{toast && <div className="fixed bottom-5 left-1/2 z-50 -translate-x-1/2 rounded-full bg-[#16362b] px-5 py-3 text-sm font-semibold text-white shadow-xl">{toast}</div>}</AppContext.Provider>
}
export const useApp = () => useContext(AppContext)
