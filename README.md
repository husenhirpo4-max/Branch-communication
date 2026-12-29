# BranchFeed — GitHub & Cloudflare Ready Starter

Mobile-first group/channel app with:
- **Super Admin** role: add users, prepare/open/close posting topics, pin or delete any post.
- **Standard Users**: view posts, post only under Super Admin-prepared topics, and edit their own profile (`Full Name`, `Branch Name`, `Contact`, `Position`).

## Deploy via GitHub + Cloudflare Dashboard (`dash.cloudflare.com`)
1. Extract this zip and push the contents to a GitHub repository (`main` branch).
2. Open **dash.cloudflare.com** -> **Workers & Pages** -> **Create Application** -> connect your GitHub repo.
3. Set:
   - **Build command**: `npm run build`
   - **Build output directory**: `dist`
4. Deploy. `public/_redirects` and `wrangler.jsonc` handle SPA routing.

> Note: This starter persists data in `localStorage` so it deploys with zero backend setup. For multi-device team sync, connect Supabase or Firebase Auth/Firestore and enforce role checks on the backend.
