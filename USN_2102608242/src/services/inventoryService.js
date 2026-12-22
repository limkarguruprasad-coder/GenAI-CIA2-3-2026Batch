import { supabase } from './supabaseClient'

const emojiByCategory = { Produce: '🥬', Dairy: '🥛', Pantry: '🍚', Protein: '🥚', Fruit: '🍎' }
const getStatus = (expiryDate, quantity, minimumStockLevel) => {
  if (Number(quantity) <= Number(minimumStockLevel)) return 'urgent'
  if (!expiryDate) return 'fresh'
  const days = Math.ceil((new Date(`${expiryDate}T00:00:00`) - new Date()) / 86400000)
  return days <= 1 ? 'urgent' : days <= 3 ? 'soon' : 'fresh'
}

export function mapInventoryRow(row) {
  const expiry = row.expiry_date ? new Date(`${row.expiry_date}T00:00:00`) : null
  const days = expiry ? Math.ceil((expiry - new Date()) / 86400000) : null
  const expires = days === null ? 'No expiry date' : days <= 0 ? 'Today' : days === 1 ? 'Tomorrow' : `In ${days} days`
  return { id: row.id, name: row.name, category: row.category, qty: `${row.quantity} ${row.unit}`, expires, emoji: emojiByCategory[row.category] || '🛒', status: getStatus(row.expiry_date, row.quantity, row.minimum_stock_level), raw: row }
}

function requireSupabase() { if (!supabase) throw new Error('Supabase is not configured. Add your environment variables first.') }

export async function fetchInventory(householdId) {
  requireSupabase()
  const { data, error } = await supabase.from('inventory_items').select('*').eq('household_id', householdId).order('expiry_date', { ascending: true, nullsFirst: false }).order('name', { ascending: true })
  if (error) throw error
  return data.map(mapInventoryRow)
}

export async function createInventoryItem(householdId, values) {
  requireSupabase()
  const { data: { user }, error: userError } = await supabase.auth.getUser()
  if (userError) throw userError
  const { data, error } = await supabase.from('inventory_items').insert({ ...values, household_id: householdId, added_by: user.id }).select('*').single()
  if (error) throw error
  return mapInventoryRow(data)
}

export async function updateInventoryItem(householdId, itemId, values) {
  requireSupabase()
  const { data, error } = await supabase.from('inventory_items').update(values).eq('id', itemId).eq('household_id', householdId).select('*').single()
  if (error) throw error
  return mapInventoryRow(data)
}

export async function deleteInventoryItem(householdId, itemId) {
  requireSupabase()
  const { error } = await supabase.from('inventory_items').delete().eq('id', itemId).eq('household_id', householdId)
  if (error) throw error
}
