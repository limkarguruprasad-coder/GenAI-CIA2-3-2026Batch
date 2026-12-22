import { supabase } from './supabaseClient'

function requireSupabase() { if (!supabase) throw new Error('Supabase is not configured.') }
const toDate = value => new Date(`${value}T00:00:00`)
const nextDay = value => { const date = toDate(value); date.setDate(date.getDate() + 1); return date.toISOString() }
const amount = row => row.actual_price == null ? null : Number(row.actual_price) * Number(row.quantity || 1)
const keyForMonth = date => date.toISOString().slice(0, 7)
const keyForWeek = date => { const day = date.getDay() || 7; const monday = new Date(date); monday.setDate(date.getDate() - day + 1); return monday.toISOString().slice(0, 10) }

export async function fetchAnalytics(householdId, { from, to }) {
  requireSupabase()
  const [{ data: purchases, error: purchaseError }, { data: inventory, error: inventoryError }, { data: waste, error: wasteError }] = await Promise.all([
    supabase.from('purchase_history').select('item_name, category, quantity, unit, actual_price, estimated_price, purchased_at').eq('household_id', householdId).gte('purchased_at', toDate(from).toISOString()).lt('purchased_at', nextDay(to)).order('purchased_at', { ascending: true }),
    supabase.from('inventory_items').select('id, name, category, quantity, unit, expiry_date, estimated_price').eq('household_id', householdId),
    supabase.from('waste_records').select('item_name, category, quantity, unit, unit_estimated_price, reason, disposed_at').eq('household_id', householdId).gte('disposed_at', toDate(from).toISOString()).lt('disposed_at', nextDay(to)).order('disposed_at', { ascending: true }),
  ])
  if (purchaseError) throw purchaseError
  if (inventoryError) throw inventoryError
  if (wasteError) throw wasteError
  const recordedPurchases = (purchases || []).map(row => ({ ...row, amount: amount(row) }))
  const actualPurchases = recordedPurchases.filter(row => row.amount != null)
  const totalSpend = actualPurchases.reduce((sum, row) => sum + row.amount, 0)
  const categorySpend = Object.values(actualPurchases.reduce((acc, row) => { const category = row.category || 'Uncategorized'; acc[category] ||= { name: category, value: 0 }; acc[category].value += row.amount; return acc }, {})).sort((a, b) => b.value - a.value)
  const itemCounts = Object.values(recordedPurchases.reduce((acc, row) => { const name = row.item_name || 'Unknown'; acc[name] ||= { name, quantity: 0, purchases: 0 }; acc[name].quantity += Number(row.quantity || 0); acc[name].purchases += 1; return acc }, {})).sort((a, b) => b.purchases - a.purchases || b.quantity - a.quantity).slice(0, 8)
  const monthly = Object.values(actualPurchases.reduce((acc, row) => { const name = keyForMonth(new Date(row.purchased_at)); acc[name] ||= { name, spend: 0 }; acc[name].spend += row.amount; return acc }, {})).sort((a, b) => a.name.localeCompare(b.name))
  const weekly = Object.values(actualPurchases.reduce((acc, row) => { const name = keyForWeek(new Date(row.purchased_at)); acc[name] ||= { name, spend: 0 }; acc[name].spend += row.amount; return acc }, {})).sort((a, b) => a.name.localeCompare(b.name))
  const inventoryDistribution = Object.values((inventory || []).reduce((acc, row) => { const category = row.category || 'Uncategorized'; acc[category] ||= { name: category, items: 0, quantity: 0 }; acc[category].items += 1; acc[category].quantity += Number(row.quantity || 0); return acc }, {})).sort((a, b) => b.items - a.items)
  const wasteRows = (waste || []).map(row => ({ ...row, value: row.unit_estimated_price == null ? null : Number(row.unit_estimated_price) * Number(row.quantity || 1) }))
  const recordedWaste = wasteRows.filter(row => row.value != null)
  const wasteValue = recordedWaste.reduce((sum, row) => sum + row.value, 0)
  const wasteByReason = Object.values(wasteRows.reduce((acc, row) => { const reason = row.reason || 'Unspecified'; acc[reason] ||= { name: reason, quantity: 0, value: 0 }; acc[reason].quantity += Number(row.quantity || 0); acc[reason].value += row.value || 0; return acc }, {})).sort((a, b) => b.quantity - a.quantity)
  return { purchases: recordedPurchases, inventory: inventory || [], waste: wasteRows, totalSpend, unknownPriceCount: recordedPurchases.filter(row => row.amount == null).length, categorySpend, itemCounts, monthly, weekly, inventoryDistribution, wasteValue, wasteByReason, wasteRecordCount: wasteRows.length }
}

export async function recordWaste(householdId, { inventoryItemId, quantity, reason, notes }) {
  requireSupabase()
  const amountToDispose = Number(quantity)
  if (!inventoryItemId || !Number.isFinite(amountToDispose) || amountToDispose <= 0) throw new Error('Choose an inventory item and enter a positive quantity.')
  const { data: { user }, error: userError } = await supabase.auth.getUser()
  if (userError) throw userError
  const { data: item, error: itemError } = await supabase.from('inventory_items').select('id, name, category, quantity, unit, estimated_price').eq('id', inventoryItemId).eq('household_id', householdId).single()
  if (itemError) throw itemError
  if (amountToDispose > Number(item.quantity)) throw new Error('Disposal quantity cannot exceed current inventory.')
  const { error: insertError } = await supabase.from('waste_records').insert({ household_id: householdId, inventory_item_id: item.id, recorded_by: user.id, item_name: item.name, category: item.category, quantity: amountToDispose, unit: item.unit, unit_estimated_price: item.estimated_price, reason: reason || 'expired', notes: notes || null })
  if (insertError) throw insertError
  const { error: updateError } = await supabase.from('inventory_items').update({ quantity: Number(item.quantity) - amountToDispose }).eq('id', item.id).eq('household_id', householdId)
  if (updateError) throw updateError
}
