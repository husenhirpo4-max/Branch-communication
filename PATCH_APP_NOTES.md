# Targeted RTGS Patch (No changes to AI, Dash, Feed, Header, or BottomNav)

1. Copy `src/data/banks.js`, `src/components/RtgsComposer.jsx`, and `src/components/RtgsPostCard.jsx` into your repo.
2. In `src/App.jsx`:
   - Import `RtgsComposer, { buildRtgsPostText }` from `./components/RtgsComposer.jsx` and `RtgsPostCard` from `./components/RtgsPostCard.jsx`.
   - Add state:
     `const [rtgsSubtype, setRtgsSubtype] = useState('Incoming Rtgs');`
     `const [selectedBank, setSelectedBank] = useState('Abay Bank S.C');`
     `const [rtgsAmount, setRtgsAmount] = useState('');`
   - When `postType === 'Rtgs'`, render `<RtgsComposer ... />` (with Incoming Rtgs / Outgoing Rtgs dropdown, From Bank / To Bank dropdown + logo preview, and Amount).
   - On publish when `effectiveType === 'Rtgs'`, set `rtgsDirection = rtgsSubtype === 'Outgoing Rtgs' ? 'Outgoing' : 'Incoming'` and format `finalBody` with `buildRtgsPostText({ direction: rtgsSubtype, bankName: selectedBank, amount: rtgsAmount, userProfile: user })`.
   - Render RTGS cards with `<RtgsPostCard post={post} />` so the selected bank's logo from `/banks/<file>.png` displays transparently.
