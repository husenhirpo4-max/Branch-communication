# Branch Communications v19 Update Bundle

1. Transparent Awash Bank logo on the main header/login banner without white pad/box.
2. Announcements AI composer: `hussienh` can enter an idea and generate a polished announcement via Gemini AI (`src/lib/ai.js`, uses `VITE_GEMINI_API_KEY` with safe fallback).
3. Commitments workflow: `hussienh` posts the commitment prompt; users enter **IFB** and **Conventional** commitment amounts below it, and standard users only see their own saved commitment (while `hussienh` sees all).
4. `Others` acts as a custom post composer.
5. Full-bleed mobile viewport layout (`100dvh`, zero outer gap) and faster/cleaner performance.
