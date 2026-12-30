# Branch Communications v23 Full Bundle

1. Added `wrangler.jsonc` (`main: "worker.js"`, `assets.directory: "./dist"`) so Cloudflare Workers builds and runs the Worker script instead of static-only hosting.
2. Upgraded `worker.js` with:
   - `GET /api/ai-status` diagnostic endpoint (checks if `GEMINI_API_KEY` or `GOOGLE_API_KEY` is bound without leaking it).
   - Automatic Gemini model fallback (`gemini-2.5-flash` -> `gemini-2.0-flash` -> `gemini-1.5-flash`).
3. Upgraded `src/lib/ai.js` with clean conceptual drafts for campaigns, deposit competitions, meetings, and general ideas.
