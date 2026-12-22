import { supabase } from './supabaseClient'

const listFields = 'id, name, status, estimated_total, actual_total, created_at'
const mapItem = item => ({ id: item.id, name: item.name, category: item.category, quantity: Number(item.quantity), unit: item.unit, estimatedPrice: item.estimated_price == null ? null : Number(item.estimated_price), actualPrice: item.actual_price == null ? null : Number(item.actual_price), checked: item.is_purchased, source: item.inventory_item_id ? 'Low-stock suggestion' : 'Added manually', raw: item })
function requireSupabase() { if (!supabase) throw new Error('Supabase is not configured. Add your environment variables first.') }

async function getOrCreateActiveList(householdId, userId) {
  const { data: existing, error } = await supabase.from('shopping_lists').select(listFields).eq('household_id', householdId).eq('status', 'active').order('created_at', { ascending: false }).limit(1).maybeSingle()
  if (error) throw error
  if (existing) return existing
  const { data, error: createError } = await supabase.from('shopping_lists').insert({ household_id: householdId, created_by: userId, name: 'Weekly shopping list' }).select(listFields).single()
  if (createError) throw createError
  return data
}

async function recalculateListTotal(listId) {
  const { data: items, error: itemsError } = await supabase.from('shopping_list_items').select('quantity, estimated_price').eq('shopping_list_id', listId)
  if (itemsError) throw itemsError
  const total = (items || []).reduce((sum, item) => sum + (item.estimated_price == null ? 0 : Number(item.quantity) * Number(item.estimated_price)), 0)
  const { error } = await supabase.from('shopping_lists').update({ estimated_total: total }).eq('id', listId)
  if (error) throw error
}

export async function fetchActiveShoppingList(householdId) {
  if (!supabase || !householdId) return { list: null, items: [] }
  const { data: list, error: listError } = await supabase.from('shopping_lists').select(listFields).eq('household_id', householdId).eq('status', 'active').order('created_at', { ascending: false }).limit(1).maybeSingle()
  if (listError) throw listError
  if (!list) return { list: null, items: [] }
  const { data, error } = await supabase.from('shopping_list_items').select('*').eq('shopping_list_id', list.id).order('created_at', { ascending: true })
  if (error) throw error
  return { list, items: data.map(mapItem) }
}

export async function addShoppingListItem(householdId, values) {
  requireSupabase()
  const { data: { user }, error: userError } = await supabase.auth.getUser()
  if (userError) throw userError
  const list = await getOrCreateActiveList(householdId, user.id)
  const { data: duplicate, error: duplicateError } = await supabase.from('shopping_list_items').select('id').eq('shopping_list_id', list.id).ilike('name', values.name.trim()).maybeSingle()
  if (duplicateError) throw duplicateError
  if (duplicate) throw new Error(`${values.name.trim()} is already on your shopping list.`)
  const { data, error } = await supabase.from('shopping_list_items').insert({ shopping_list_id: list.id, household_id: householdId, added_by: user.id, ...values, name: values.name.trim() }).select('*').single()
  if (error) throw error
  await recalculateListTotal(list.id)
  return mapItem(data)
}

export async function updateShoppingListItem(id, isPurchased, actualPrice = null) {
  requireSupabase()
  const { data: item, error: updateError } = await supabase.from('shopping_list_items').update({ is_purchased: isPurchased, actual_price: actualPrice }).eq('id', id).select('*').single()
  if (updateError) throw updateError
  if (isPurchased) {
    const { data: { user } } = await supabase.auth.getUser()
    const { error: historyError } = await supabase.from('purchase_history').insert({ household_id: item.household_id, purchased_by: user?.id || null, shopping_list_id: item.shopping_list_id, item_name: item.name, category: item.category, quantity: item.quantity, unit: item.unit, estimated_price: item.estimated_price, actual_price: actualPrice })
    if (historyError) throw historyError
  }
  return mapItem(item)
}

export async function updateShoppingListQuantity(id, quantity) {
  requireSupabase()
  const nextQuantity = Number(quantity)
  if (!Number.isFinite(nextQuantity) || nextQuantity <= 0) throw new Error('Quantity must be greater than zero.')
  const { data, error } = await supabase.from('shopping_list_items').update({ quantity: nextQuantity }).eq('id', id).select('*').single()
  if (error) throw error
  await recalculateListTotal(data.shopping_list_id)
  return mapItem(data)
}

export async function removeShoppingListItem(id) {
  requireSupabase()
  const { data: item, error: itemError } = await supabase.from('shopping_list_items').select('shopping_list_id').eq('id', id).single()
  if (itemError) throw itemError
  const { error } = await supabase.from('shopping_list_items').delete().eq('id', id)
  if (error) throw error
  await recalculateListTotal(item.shopping_list_id)
}

export async function updateShoppingBudget(householdId, budget) {
  requireSupabase()
  const { data, error } = await supabase.from('households').update({ monthly_budget: budget }).eq('id', householdId).select('monthly_budget').single()
  if (error) throw error
  return Number(data.monthly_budget)
}

export async function fetchShoppingBudget(householdId) {
  if (!supabase || !householdId) return 0
  const { data, error } = await supabase.from('households').select('monthly_budget').eq('id', householdId).single()
  if (error) throw error
  return Number(data.monthly_budget || 0)
}
