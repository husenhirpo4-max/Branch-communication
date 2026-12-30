# Bank Logo Path Verification (GitHub `main`)

Your screenshots show:
- Logos live in: `Branch-communication / public / banks / <filename>.png` (served by Vite/Cloudflare at `/banks/<filename>.png`).
- `README.txt` also exists inside `public/banks/` (and an earlier copy was in `public/README.txt`).

Two minor filename watch-outs in `public/banks/`:
1. **CBE / COOP casing:** On Linux/Cloudflare Workers, filenames are case-sensitive. Your `README.txt` mentions `CBE.png` / `COOP.png`, while your folder screenshot shows `cbe.png` and `coop.png`. `RtgsComposer.jsx` and `PostCardWithEngagement.jsx` now try `/banks/<lowercase>` first and fall back automatically.
2. **Gadaa & Tsehay:** Your `banks.js` list includes all 31 banks from `README.txt` (`gadaa-bank.png`, `omo-bank.png`, `tsehay-bank.png`), so make sure those 3 PNGs are uploaded into `public/banks/` too.
