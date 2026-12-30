# Why v26-1 looked unchanged on Workers, and how to wire v27

Your live screenshots show the app is still rendering its existing `src/App.jsx` views:
- **Posts tab:** still shows `RTGS Direction` Incoming/Outgoing buttons + `Reference No.` + `Your Post` textarea (not `RtgsComposer`).
- **Admin tab:** still shows only `Audit Log` (not `SuperAdminUserCreator`).
- **Dash tab:** still renders the full post list below the KPI cards.

Drop-in files alone do not render unless `src/App.jsx` imports and uses them:
1. Replace `src/data/banks.js` and `src/components/*` with the files from this zip.
2. In `src/App.jsx`:
   - In `tab === 'post'` when `postType === 'Rtgs'`, render `<RtgsComposer ... />` and on publish call `buildRtgsPostText(...)`.
   - In `tab === 'admin'` (for `hussienh`), render `<SuperAdminUserCreator users={users} onCreateUser={handleCreateUser} />` above or alongside the Audit Log.
   - In `tab === 'dash'`, keep only KPI summary cards + compact previews (no full post list).
   - In `tab === 'feed'`, filter to active `Announcements` and `Others` only, rendered with `<PostCardWithEngagement ... />`.
   - In `tab === 'incoming'` and `tab === 'outgoing'`, filter strictly to active `Incoming Rtgs` or active `Outgoing Rtgs`, rendered with `<PostCardWithEngagement ... />`.
   - Record `currentUser.username` in `post.viewers` when posts are displayed so Super Admin sees viewers even with 0 reactions/replies.
