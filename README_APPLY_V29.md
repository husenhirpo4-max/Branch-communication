# Branch Communications v29 (Full Preserved Build)

What is preserved & upgraded in this zip:
- All graphics & logos preserved: `public/awash-bank.png` and all 28 `public/banks/*.png` assets remain intact.
- Build dependencies fixed: `@supabase/supabase-js` and `autoprefixer` are included in `package.json` alongside `postcss.config.js` and `tailwind.config.js`.
- Backend & AI preserved: `worker.js`, `wrangler.jsonc`, `supabase-schema.sql`, and `src/lib/ai.js` are kept intact; `src/lib/store.js` adds Supabase sync (`bf_users`, `bf_posts`) with automatic `localStorage` fallback.
- Before production launch: Replace default credentials in `src/App.jsx` and configure `VITE_SUPABASE_URL` / `VITE_SUPABASE_ANON_KEY` in Cloudflare Pages / Worker environment variables.
