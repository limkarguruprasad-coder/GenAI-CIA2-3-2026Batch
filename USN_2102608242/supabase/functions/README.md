# Grocery assistant Edge Function

`grocery-assistant/index.ts` is the server-side Gemini integration.

It requires:

```env
GEMINI_API_KEY=your-gemini-key
GEMINI_MODEL=gemini-2.5-flash
APP_ORIGIN=http://localhost:5173
```

The function also reads the Supabase-provided `SUPABASE_URL` and browser-safe publishable/anon key so it can create a client with the caller's `Authorization` header. That keeps household queries subject to the existing RLS policies. It does not use a service-role key for household data reads.
