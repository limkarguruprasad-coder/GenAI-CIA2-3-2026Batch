# SmartBasket AI

SmartBasket AI is a Vite + React frontend backed by Supabase Auth, Postgres, Row Level Security, and a Gemini-powered Supabase Edge Function.

## Local development

```bash
npm ci
npm run dev
```

Required frontend variables in `.env.local`:

```env
VITE_SUPABASE_URL=https://your-project.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=your-browser-safe-publishable-key
```

Never put `GEMINI_API_KEY`, a Supabase `service_role` key, or a database password in a `VITE_*` variable. Configure Gemini as an Edge Function secret:

```bash
supabase secrets set GEMINI_API_KEY=... GEMINI_MODEL=gemini-2.5-flash APP_ORIGIN=https://your-site.netlify.app
supabase functions deploy grocery-assistant
```

Apply database migrations with `supabase db push`. The second migration adds explicit food-disposal records and the related RLS policies.

## Netlify deployment

The repository includes `netlify.toml` with `npm run build`, `dist`, Node 20.19, and the SPA fallback route. In Netlify, add:

- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_PUBLISHABLE_KEY`

Deploy the Gemini function separately and set its `APP_ORIGIN` to the final Netlify URL. Do not add the Gemini key to Netlify frontend environment variables.

## Vercel deployment

The repository also includes `vercel.json` for Vite builds and React Router fallback routing. Import the repository into Vercel with:

- Build command: `npm run build`
- Output directory: `dist`
- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_PUBLISHABLE_KEY`

Keep `GEMINI_API_KEY` only in Supabase Edge Function secrets. After deployment, set the Edge Function `APP_ORIGIN` to the Vercel production origin.

## QA runbook

### Manual testing checklist

- [ ] Register with a new email; confirm the expected email-confirmation state.
- [ ] Sign in, refresh the browser, and verify the session persists.
- [ ] Sign out; verify protected routes redirect to `/login`.
- [ ] Request a password reset and complete the reset-link flow.
- [ ] Create or resolve a household; verify a second user cannot read it.
- [ ] Add, edit, change quantity, and delete an inventory item.
- [ ] Verify date validation rejects expiry before purchase date.
- [ ] Verify low-stock and expiry values use the stored inventory fields.
- [ ] Add a shopping item, add the same name with different casing, and verify only one row exists.
- [ ] Mark a shopping item purchased and verify purchase history is created.
- [ ] Remove an item and verify the persisted estimated list total changes.
- [ ] Set a budget and verify the budget alert threshold uses the stored list total.
- [ ] Record a disposal and verify inventory quantity decreases and a waste record appears.
- [ ] Verify analytics date filters change the query results.
- [ ] Verify empty purchase, inventory, waste, and notification states are readable.
- [ ] Generate an assistant response and a recipe; verify the Edge Function rejects unauthenticated requests.
- [ ] Verify Gemini output with missing prices does not create fabricated spend values.
- [ ] Test all primary flows at 320px, 390px, 768px, and desktop widths.
- [ ] Test keyboard focus, form labels, button disabled states, and alert announcements.

### Unit-test suggestions

Add Vitest and React Testing Library tests for:

- inventory status and expiry-day calculations;
- shopping-list duplicate normalization and estimated-total calculation;
- analytics aggregation for actual prices, unknown prices, categories, weeks, months, and waste rate;
- Gemini response sanitization for invalid quantities, negative prices, missing fields, and malformed JSON;
- notification deduplication and threshold logic;
- auth error-message mapping.

### Integration-test suggestions

Use a disposable Supabase project or local Supabase instance to test:

- Auth signup/sign-in/profile creation;
- household membership and cross-household access denial;
- inventory CRUD under RLS;
- shopping-list CRUD and purchase-history insertion;
- waste insertion plus inventory decrement;
- notification creation/read updates;
- Edge Function authentication, rate limiting, Gemini success, malformed Gemini output, and Gemini 429 responses.

### Security testing checklist

- [ ] Confirm no `service_role`, Gemini, or database credentials are in committed files or the Vite bundle.
- [ ] Confirm `.env*` files remain ignored except `.env.example`.
- [ ] Confirm every exposed table has RLS enabled.
- [ ] Test read, insert, update, and delete with two different household users.
- [ ] Test an authenticated user cannot change another household's `household_id`.
- [ ] Confirm RLS helper functions are not executable by `PUBLIC`.
- [ ] Verify Edge Function requests require a valid bearer token.
- [ ] Verify CORS `APP_ORIGIN` is restricted in production.
- [ ] Run `npm audit` from a networked CI runner and review all moderate/high findings.
- [ ] Run Supabase database advisors after applying migrations.

## Deployment checklist

- [ ] Commit `package.json`, `package-lock.json`, `netlify.toml`, migrations, and source files.
- [ ] Keep `.env.local` and `supabase/functions/.env` untracked.
- [ ] Apply `supabase db push` to the intended project.
- [ ] Confirm migration `20261221_000002_notifications_analytics.sql` is applied.
- [ ] Configure Netlify `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY`.
- [ ] Configure Edge Function secrets and deploy `grocery-assistant`.
- [ ] Set Supabase Auth Site URL and redirect URLs to the Netlify domain.
- [ ] Set `APP_ORIGIN` to the exact production origin.
- [ ] Run `npm ci && npm run build` in CI.
- [ ] Run the manual smoke test against the deployed URL.

## Live verification

1. Open the Netlify URL in a private browser window.
2. Register a test account and confirm the email flow.
3. Add one inventory item with a low minimum stock and an expiry date within three days.
4. Open Notifications and verify low-stock and expiry alerts are derived from that row.
5. Add and purchase a shopping-list item; verify it appears in Analytics.
6. Record a disposal; verify inventory quantity decreases and waste analytics update.
7. Generate one Gemini recipe and one assistant response.
8. Use browser DevTools Network to confirm frontend requests contain only the publishable Supabase key and no Gemini key.
9. Inspect the Supabase logs for failed requests, RLS errors, and Edge Function responses.

## Bug-fixing plan

1. Fix release blockers first: failed build, broken auth redirect, migration failure, RLS data leak, or exposed secret.
2. Fix data-integrity issues next: duplicate shopping rows, incorrect quantities, missing purchase history, non-atomic disposal updates, or incorrect date boundaries.
3. Fix user-flow issues next: missing loading states, silent errors, unusable empty states, keyboard traps, or mobile overflow.
4. Fix performance issues next: oversized bundles, repeated queries, missing indexes, and unnecessary re-renders.
5. For every fix, add or update a unit/integration test, reproduce the original failure, run `npm ci && npm run build`, and repeat the relevant manual smoke test.
6. Do not mark Supabase, Gemini, RLS, or Netlify checks as passed until they have been executed against the intended project and deployment.
