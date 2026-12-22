import { Bot, Send, TriangleAlert } from 'lucide-react'
import { useState } from 'react'
import PageHeader from '../components/PageHeader'
import Badge from '../components/Badge'
import { useApp } from '../context/AppContext'
import { motion } from 'motion/react'
import { isSupabaseConfigured, supabase } from '../services/supabaseClient'

const starterMessage = { from: 'bot', text: 'Hi — I’m your SmartBasket assistant. Ask me about your household inventory, expiry dates, recipes, or a budget-aware shopping plan.' }

export default function Assistant() {
  const { syncStatus, inventoryError } = useApp()
  const [input, setInput] = useState('')
  const [messages, setMessages] = useState([starterMessage])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const send = async event => {
    event.preventDefault()
    const question = input.trim()
    if (!question || loading) return
    setInput(''); setError(''); setMessages(current => [...current, { from: 'you', text: question }]); setLoading(true)
    try {
      if (!supabase || !isSupabaseConfigured) throw new Error('Supabase is not configured. Add your frontend environment variables first.')
      const { data, error: invokeError } = await supabase.functions.invoke('grocery-assistant', { body: { question } })
      if (invokeError) throw new Error(`${invokeError.message || 'The assistant could not respond.'} Verify that the grocery-assistant Edge Function is deployed and its Gemini secrets are configured.`)
      if (data?.error) throw new Error(data.error)
      if (!data?.answer || typeof data.answer !== 'string') throw new Error('The Edge Function returned an invalid assistant response.')
      setMessages(current => [...current, { from: 'bot', text: data.answer, payload: data }])
    } catch (sendError) {
      setError(sendError.message || 'The assistant could not respond.')
      setMessages(current => [...current, { from: 'bot', text: 'I could not complete that request. Verify the Edge Function deployment and try again.' }])
    } finally { setLoading(false) }
  }
  return <><PageHeader eyebrow="Gemini · Household-aware" title="AI assistant" description="Ask questions about your own Supabase household data. The Gemini API key stays inside the server-side Edge Function." /><div className="mx-auto max-w-3xl">{(!isSupabaseConfigured || syncStatus !== 'synced') && <div className="mb-5 flex items-center gap-3 rounded-2xl border border-amber-100 bg-amber-50 p-4 text-sm text-amber-800"><TriangleAlert size={18} /><span>{!isSupabaseConfigured ? 'Supabase is not configured. Add your frontend environment variables.' : inventoryError || 'Household data is not synced yet. Verify Supabase connectivity and database migrations.'}</span></div>}{error && <div role="alert" className="mb-5 rounded-2xl border border-rose-100 bg-rose-50 p-4 text-sm text-rose-700">{error}</div>}<div className="card flex min-h-[560px] flex-col p-5"><div className="flex items-center gap-3 border-b border-slate-100 pb-4"><div className="grid h-10 w-10 place-items-center rounded-2xl bg-emerald-100 text-emerald-700"><Bot size={20} /></div><div><p className="font-extrabold">Basket guide</p><p className="text-xs text-emerald-600">Gemini · RLS-scoped household context</p></div></div><div className="flex-1 space-y-4 overflow-y-auto py-5">{messages.map((message, index) => <Message key={`${message.from}-${index}`} message={message} />)}{loading && <div className="flex justify-start"><div className="rounded-2xl bg-slate-50 px-4 py-3 text-sm text-slate-500">Checking your basket…</div></div>}</div><div className="flex flex-wrap gap-2 pb-4"><PromptButton onClick={() => setInput('What products are running low?')}>What is running low?</PromptButton><PromptButton onClick={() => setInput('Suggest recipes using my available ingredients.')}>Recipes from my ingredients</PromptButton><PromptButton onClick={() => setInput('What should I buy this week?')}>Plan this week’s shop</PromptButton></div><form onSubmit={send} className="flex gap-2 border-t border-slate-100 pt-4"><input value={input} onChange={e => setInput(e.target.value)} maxLength={2000} className="min-w-0 flex-1 rounded-xl bg-slate-50 px-4 py-3 text-sm outline-none focus:ring-2 focus:ring-emerald-100" placeholder="Ask about your basket…" /><button disabled={loading || !input.trim()} className="btn-primary px-3" aria-label="Send message"><Send size={17} /></button></form></div></div></>
}

function PromptButton({ children, onClick }) { return <button onClick={onClick} className="rounded-full border border-emerald-100 px-3 py-2 text-xs font-semibold text-emerald-700 transition hover:bg-emerald-50">{children}</button> }
function Message({ message }) { const payload = message.payload; return <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className={`flex ${message.from === 'you' ? 'justify-end' : 'justify-start'}`}><div className={`max-w-[88%] rounded-2xl px-4 py-3 text-sm leading-6 ${message.from === 'you' ? 'bg-emerald-600 text-white' : 'bg-slate-50 text-slate-600'}`}><p>{message.text}</p>{payload && <div className="mt-4 space-y-3 border-t border-slate-200 pt-3">{payload.recommendations?.length > 0 && <div><p className="mb-2 text-xs font-bold uppercase tracking-wider text-emerald-700">Recommendations</p>{payload.recommendations.map((item, index) => <div key={index} className="mb-2 rounded-xl bg-white p-3"><p className="font-bold">{item.title}</p><p className="mt-1 text-xs text-slate-500">{item.reason}</p>{item.estimated_cost != null && <Badge tone="green">Estimated: {item.estimated_cost}</Badge>}</div>)}</div>}{payload.grocery_list?.length > 0 && <div><p className="mb-2 text-xs font-bold uppercase tracking-wider text-emerald-700">Suggested grocery list</p><div className="space-y-1">{payload.grocery_list.map((item, index) => <p key={index} className="text-xs">• {item.name} · {item.quantity} {item.unit}</p>)}</div></div>}{payload.caveats?.length > 0 && <div className="rounded-xl bg-amber-50 p-3 text-xs text-amber-800"><strong>Notes:</strong> {payload.caveats.join(' ')}</div>}</div>}</div></motion.div> }
