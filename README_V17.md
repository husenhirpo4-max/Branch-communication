# Branch Communications v17 Update Bundle

1. **Super Admin-only Audit Visibility (`hussienh`)**:
   - Only `hussienh` can see reaction counts/audits (who reacted with which emoji), reply author usernames/branches, and the **Seen By** list (even with zero reactions or replies).
   - Automatic `seenBy` tracking records views across Feed, Incoming, Outgoing, and Dashboard and syncs `seen_by` to Supabase `bf_posts`.
2. **Professional Typography & Hierarchy**:
   - Loads `Inter` with clean antialiasing, tabular/consistent sizing, and refined spacing across cards, audit panels, and forms.
