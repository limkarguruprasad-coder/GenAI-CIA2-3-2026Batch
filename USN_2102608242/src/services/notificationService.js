import { supabase } from './supabaseClient'

function requireSupabase() { if (!supabase) throw new Error('Supabase is not configured.') }
const startOfToday = () => { const date = new Date(); date.setHours(0, 0, 0, 0); return date }

export async function fetchNotifications(householdId) {
  requireSupabase()
  const { data, error } = await supabase.from('notifications').select('*').eq('household_id', householdId).order('created_at', { ascending: false }).limit(100)
  if (error) throw error
  return data || []
}

export async function generateNotifications(householdId) {
  requireSupabase()
  const [{ data: { user } }, { data: inventory, error: inventoryError }, { data: lists, error: listError }, { data: household, error: householdError }] = await Promise.all([
    supabase.auth.getUser(),
    supabase.from('inventory_items').select('id, name, quantity, unit, minimum_stock_level, expiry_date').eq('household_id', householdId),
    supabase.from('shopping_lists').select('id, name, estimated_total, created_at, status').eq('household_id', householdId).eq('status', 'active').order('created_at', { ascending: false }).limit(1),
    supabase.from('households').select('monthly_budget').eq('id', householdId).single(),
  ])
  if (inventoryError) throw inventoryError
  if (listError) throw listError
  if (householdError) throw householdError
  const list = lists?.[0]
  const candidates = []
  const today = startOfToday()
  const dateKey = today.toISOString().slice(0, 10)
  ;(inventory || []).forEach(item => {
    if (Number(item.quantity) <= Number(item.minimum_stock_level)) candidates.push({ type: 'low_stock', title: `${item.name} is running low`, message: `${item.quantity} ${item.unit} left; minimum is ${item.minimum_stock_level} ${item.unit}.`, related_item_id: item.id })
    if (item.expiry_date) {
      const expiry = new Date(`${item.expiry_date}T00:00:00`)
      const days = Math.ceil((expiry - today) / 86400000)
      if (days < 0) candidates.push({ type: 'expired', title: `${item.name} has expired`, message: `Recorded expiry date: ${item.expiry_date}. Review or record disposal.`, related_item_id: item.id })
      else if (days <= 3) candidates.push({ type: 'expiry_soon', title: `${item.name} expires soon`, message: days === 0 ? 'It expires today.' : `It expires in ${days} day${days === 1 ? '' : 's'}.`, related_item_id: item.id })
    }
  })
  if (list) {
    const { data: items, error } = await supabase.from('shopping_list_items').select('is_purchased').eq('shopping_list_id', list.id)
    if (error) throw error
    const pending = (items || []).filter(item => !item.is_purchased).length
    const listAge = (today - new Date(list.created_at)) / 86400000
    if (pending > 0 && listAge >= 3) candidates.push({ type: 'ai_tip', title: 'Shopping list reminder', message: `${pending} item${pending === 1 ? '' : 's'} remain on ${list.name || 'your active list'}.` })
    const budget = Number(household.monthly_budget || 0)
    const estimatedTotal = Number(list.estimated_total || 0)
    if (budget > 0 && estimatedTotal / budget >= 0.8) candidates.push({ type: 'budget_alert', title: estimatedTotal > budget ? 'Shopping list is over budget' : 'Shopping list is near budget', message: `Estimated list total is ₹${estimatedTotal.toFixed(2)} against a ₹${budget.toFixed(2)} budget.` })
  }
  const { data: existing, error: existingError } = await supabase.from('notifications').select('type, title, related_item_id, created_at').eq('household_id', householdId).gte('created_at', `${dateKey}T00:00:00.000Z`)
  if (existingError) throw existingError
  const fresh = candidates.filter(candidate => !(existing || []).some(item => item.type === candidate.type && item.title === candidate.title && (item.related_item_id || null) === (candidate.related_item_id || null)))
  if (fresh.length) {
    const { error } = await supabase.from('notifications').insert(fresh.map(item => ({ ...item, household_id: householdId, user_id: user.id })))
    if (error) throw error
  }
  return fetchNotifications(householdId)
}

export async function markNotificationRead(id) {
  requireSupabase()
  const { error } = await supabase.from('notifications').update({ is_read: true }).eq('id', id)
  if (error) throw error
}
