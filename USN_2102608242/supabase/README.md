# SmartBasket Supabase workflow

The schema migration in `supabase/migrations/20261221_000001_smartbasket_schema.sql` creates the SmartBasket database, triggers, indexes, helper functions, and RLS policies.

## Apply the migration

With the Supabase CLI installed and a project linked:

```bash
supabase login
supabase link --project-ref <project-ref>
supabase db push
```

For a local Supabase instance:

```bash
supabase start
supabase db reset
```

Then copy `.env.example` to `.env`, set `VITE_SUPABASE_URL` and the browser-safe `VITE_SUPABASE_PUBLISHABLE_KEY` (or legacy `VITE_SUPABASE_ANON_KEY`), and optionally set `VITE_SMARTBASKET_HOUSEHOLD_ID` to load a household's inventory and active shopping list. Never put a `service_role` key in `.env` or frontend code. Without these variables, the frontend intentionally uses its local mock data.

## Deploy the Gemini grocery assistant

Set the Gemini key as a Supabase Edge Function secret. Do not place it in `VITE_*` variables or frontend source:

```bash
supabase secrets set GEMINI_API_KEY=YOUR_GEMINI_KEY GEMINI_MODEL=gemini-2.5-flash APP_ORIGIN=http://localhost:5173
supabase functions deploy grocery-assistant
```

For local function development, create `supabase/functions/.env` from `.env.example` and run:

```bash
supabase functions serve grocery-assistant --env-file supabase/functions/.env
```

The frontend calls `supabase.functions.invoke('grocery-assistant')`. The function authenticates the caller, resolves the caller's household, fetches only the fields needed for the question, sends that context to Gemini, and validates the returned JSON before sending it back.
