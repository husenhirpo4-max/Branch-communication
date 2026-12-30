# Branch Communications v20 Update Bundle

1. Top bar displays only **Branch Communications** centered; the Awash Bank logo is centered directly below the top bar on both the Sign In screen and the main app.
2. Added `worker.js` and `wrangler.jsonc` with `/api/generate-announcement` reading `env.GEMINI_API_KEY` from Cloudflare Worker secrets, and updated `src/lib/ai.js` to call it first.
