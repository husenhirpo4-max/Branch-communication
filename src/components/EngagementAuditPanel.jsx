import React, { useMemo, useState } from 'react';

const CATEGORY_FILTERS = [
  { key: 'ALL', label: 'All' },
  { key: 'Announcements', label: 'Announcements' },
  { key: 'Incoming', label: 'Incoming RTGS' },
  { key: 'Outgoing', label: 'Outgoing RTGS' },
  { key: 'Commitments', label: 'Commitments' },
  { key: 'Others', label: 'Others' },
];

function getBucket(post) {
  if (post.type === 'Rtgs') {
    return post.rtgsDirection === 'Outgoing' ? 'Outgoing' : 'Incoming';
  }
  return post.type || 'Others';
}

export default function EngagementAuditPanel({ posts = [] }) {
  const [filter, setFilter] = useState('ALL');

  const filteredPosts = useMemo(() => {
    if (filter === 'ALL') return posts;
    return posts.filter((p) => getBucket(p) === filter);
  }, [posts, filter]);

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-4 space-y-3 shadow-sm">
      <div className="flex items-center justify-between">
        <div>
          <div className="text-sm font-extrabold text-[#26399A]">
            Views, Reactions & Replies Audit
          </div>
          <div className="text-[11px] text-slate-500">
            Super Admin visibility across all post categories
          </div>
        </div>
        <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-bold text-slate-700">
          {filteredPosts.length} Posts
        </span>
      </div>

      <div className="flex flex-wrap gap-1.5">
        {CATEGORY_FILTERS.map((c) => (
          <button
            key={c.key}
            type="button"
            onClick={() => setFilter(c.key)}
            className={`rounded-full px-2.5 py-1 text-[11px] font-semibold transition ${
              filter === c.key
                ? 'bg-[#26399A] text-white'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            {c.label}
          </button>
        ))}
      </div>

      <div className="space-y-2.5 max-h-[420px] overflow-y-auto pr-0.5">
        {filteredPosts.length === 0 ? (
          <div className="rounded-xl bg-slate-50 p-3 text-xs text-slate-500">
            No posts in this category.
          </div>
        ) : (
          filteredPosts.map((post) => {
            const bucket = getBucket(post);
            const viewers = Array.isArray(post.viewers) ? post.viewers : [];
            const likes = Array.isArray(post.reactions?.like) ? post.reactions.like : [];
            const loves = Array.isArray(post.reactions?.love) ? post.reactions.love : [];
            const replies = Array.isArray(post.replies) ? post.replies : [];

            return (
              <div
                key={post.id}
                className="rounded-xl border border-slate-200 p-3 space-y-2 text-xs"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="rounded-md bg-[#26399A]/10 px-2 py-0.5 text-[10px] font-bold text-[#26399A]">
                    {bucket}
                  </span>
                  <span className="text-[11px] text-slate-400">by @{post.author}</span>
                </div>

                <div className="text-slate-800 line-clamp-2 whitespace-pre-line font-medium">
                  {post.body}
                </div>

                <div className="space-y-1 text-[11px] text-slate-600">
                  <div>
                    <span className="font-semibold text-slate-800">
                      Views ({viewers.length}):
                    </span>{' '}
                    {viewers.length ? viewers.map((u) => `@${u}`).join(', ') : 'None'}
                  </div>
                  <div>
                    <span className="font-semibold text-slate-800">
                      Reactions ({likes.length + loves.length}):
                    </span>{' '}
                    👍 {likes.length ? likes.map((u) => `@${u}`).join(', ') : '0'} · ❤️{' '}
                    {loves.length ? loves.map((u) => `@${u}`).join(', ') : '0'}
                  </div>
                  <div>
                    <span className="font-semibold text-slate-800">
                      Replies ({replies.length}):
                    </span>
                    {replies.length === 0 ? (
                      <span> None</span>
                    ) : (
                      <ul className="mt-1 space-y-1 pl-3 border-l-2 border-slate-200">
                        {replies.map((r) => (
                          <li key={r.id}>
                            <span className="font-semibold text-slate-800">@{r.author}:</span>{' '}
                            {r.text}
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
