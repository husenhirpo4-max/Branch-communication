# Branch Communications (v24)

## Cloudflare Runtime Secrets
Set both secrets on **Workers & Pages → `branch-communication` → Settings → Runtime variables and secrets** (Production), then trigger a new deployment:

- `GEMINI_API_KEY` (Secret)
- `POLLINATIONS_API_KEY` (Secret)

Optional Wrangler CLI:
```bash
npx wrangler secret put GEMINI_API_KEY
npx wrangler secret put POLLINATIONS_API_KEY
npm run deploy
```

Verify live bindings at `/api/ai-status`.
