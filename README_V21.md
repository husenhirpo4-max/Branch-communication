# Branch Communications v21 Update Bundle

1. Updated `worker.js` and `src/lib/ai.js` to format Gemini AI announcements in the exact `Dear All, ... Thank you.` style.
2. Updated fallback toast to report the actual Worker/route status instead of asking for `VITE_GEMINI_API_KEY`.
3. Note: In Cloudflare Dashboard (`dash.cloudflare.com`), your Worker must be deployed with `worker.js` (not static-only assets) so `/api/generate-announcement` can read `env.GEMINI_API_KEY`.
