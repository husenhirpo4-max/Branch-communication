import React, { useMemo, useState } from 'react';

const BANK_LOGO_MAP = [
  { match: /abay/i, file: '/banks/abay.png', label: 'Abay Bank' },
  { match: /addis/i, file: '/banks/addis.png', label: 'Addis Bank' },
  { match: /amhara/i, file: '/banks/amhara.png', label: 'Amhara Bank' },
  { match: /awash/i, file: '/banks/awash.png', label: 'Awash Bank' },
  { match: /berhan/i, file: '/banks/berhan.png', label: 'Berhan Bank' },
  { match: /bunna|buna/i, file: '/banks/bunna.png', label: 'Bunna Bank' },
  { match: /cbe|commercial bank/i, file: '/banks/cbe.png', label: 'CBE' },
  { match: /coop|oromia bank/i, file: '/banks/coop.png', label: 'Coop Bank' },
  { match: /dashen/i, file: '/banks/dashen.png', label: 'Dashen Bank' },
  { match: /enat/i, file: '/banks/enat.png', label: 'Enat Bank' },
  { match: /ethiopian|telebirr/i, file: '/banks/cbe.png', label: 'Bank' },
  { match: /geda/i, file: '/banks/geda.png', label: 'Geda Bank' },
  { match: /hibret|united/i, file: '/banks/hibret.png', label: 'Hibret Bank' },
  { match: /hijra/i, file: '/banks/hijra.png', label: 'Hijra Bank' },
  { match: /nib/i, file: '/banks/nib.png', label: 'Nib Bank' },
  { match: /oromia/i, file: '/banks/oromia.png', label: 'Oromia Bank' },
  { match: /rammis/i, file: '/banks/rammis.png', label: 'Rammis Bank' },
  { match: /shabelle/i, file: '/banks/shabelle.png', label: 'Shabelle Bank' },
  { match: /siinqee/i, file: '/banks/siinqee.png', label: 'Siinqee Bank' },
  { match: /tsedey/i, file: '/banks/tsedey.png', label: 'Tsedey Bank' },
  { match: /wegagen/i, file: '/banks/wegagen.png', label: 'Wegagen Bank' },
  { match: /zamzam/i, file: '/banks/zamzam.png', label: 'Zamzam Bank' },
  { match: /zemen/i, file: '/banks/zemen.png', label: 'Zemen Bank' },
];

function resolveBankLogo(post) {
  const haystack = `${post?.bankName || ''} ${post?.body || ''}`;
  const found = BANK_LOGO_MAP.find((item) => item.match.test(haystack));
  if (found) return found;

  const fallbackName = String(post?.bankName || 'Bank').trim();
  const slug = fallbackName
    .toLowerCase()
    .replace(/\bs\.?\s*c\.?\b/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

  return {
    file: slug ? `/banks/${slug}.png` : '/banks/default.png',
    label: fallbackName || 'Bank',
  };
}

function BankBadgeLogo({ post }) {
  const [imgError, setImgError] = useState(false);
  const bank = useMemo(() => resolveBankLogo(post), [post]);

  if (imgError) {
    return (
      <div className="flex h-11 w-24 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 px-2 text-[11px] font-bold text-[#26399A] shadow-xs">
        {bank.label}
      </div>
    );
  }

  return (
    <div className="flex h-12 w-28 items-center justify-center overflow-hidden rounded-xl border border-slate-200/90 bg-white px-2 py-1 shadow-xs">
      <img
        src={bank.file}
        alt={bank.label}
        loading="eager"
        decoding="async"
        onError={() => setImgError(true)}
        className="max-h-full max-w-full object-contain"
      />
    </div>
  );
}

export default function PostCardWithEngagement({
  post,
  currentUser,
  isSuperAdmin,
  onToggleReaction,
  onClearAllReactions,
  onAddReply,
  onEditPost,
  onDeletePost,
  onEditReply,
  onDeleteReply,
}) {
  const [replyText, setReplyText] = useState('');
  const [isEditingPost, setIsEditingPost] = useState(false);
  const [draftBody, setDraftBody] = useState(post.body || '');
  const [editingReplyId, setEditingReplyId] = useState(null);
  const [draftReply, setDraftReply] = useState('');

  const isRtgs = post.type === 'Rtgs';
  const isIncoming = isRtgs && post.rtgsDirection === 'Incoming';
  const isOutgoing = isRtgs && post.rtgsDirection === 'Outgoing';

  const bodyColorClass = isIncoming
    ? 'text-emerald-700 font-medium'
    : isOutgoing
      ? 'text-red-600 font-medium'
      : 'text-slate-800';

  const badgeLabel = isRtgs
    ? isOutgoing
      ? 'Outgoing Rtgs'
      : 'Incoming Rtgs'
    : post.type;

  const badgeClass = isIncoming
    ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
    : isOutgoing
      ? 'bg-red-50 text-red-700 border-red-200'
      : 'bg-[#EEF2FF] text-[#26399A] border-[#C7D2FE]';

  const likes = post.reactions?.like || [];
  const loves = post.reactions?.love || [];
  const viewers = post.viewers || [];
  const replies = post.replies || [];

  const likedByMe = currentUser ? likes.includes(currentUser.username) : false;
  const lovedByMe = currentUser ? loves.includes(currentUser.username) : false;

  const savePostEdit = () => {
    const trimmed = draftBody.trim();
    if (!trimmed) return;
    onEditPost?.(post.id, trimmed);
    setIsEditingPost(false);
  };

  const submitReply = (e) => {
    e.preventDefault();
    const trimmed = replyText.trim();
    if (!trimmed) return;
    onAddReply?.(post.id, trimmed);
    setReplyText('');
  };

  return (
    <article className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs space-y-3">
      <div className="flex items-start justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <span
            className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-bold ${badgeClass}`}
          >
            {badgeLabel}
          </span>
        </div>

        <div className="flex items-center gap-2 text-xs text-slate-500">
          <span>by {post.author}</span>
          {isSuperAdmin && (
            <>
              <button
                type="button"
                onClick={() => {
                  setDraftBody(post.body || '');
                  setIsEditingPost((v) => !v);
                }}
                aria-label="Edit post"
                className="rounded-lg p-1 text-slate-600 hover:bg-slate-100"
              >
                ✎
              </button>
              <button
                type="button"
                onClick={() => onDeletePost?.(post.id)}
                aria-label="Delete post"
                className="rounded-lg p-1 text-red-600 hover:bg-red-50"
              >
                🗑
              </button>
            </>
          )}
        </div>
      </div>

      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          {isEditingPost ? (
            <div className="space-y-2">
              <textarea
                rows={5}
                value={draftBody}
                onChange={(e) => setDraftBody(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-800"
              />
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={savePostEdit}
                  className="rounded-lg bg-[#26399A] px-3 py-1.5 text-xs font-semibold text-white"
                >
                  Save
                </button>
                <button
                  type="button"
                  onClick={() => setIsEditingPost(false)}
                  className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700"
                >
                  Cancel
                </button>
              </div>
            </div>
          ) : (
            <div className={`whitespace-pre-line text-sm leading-relaxed ${bodyColorClass}`}>
              {post.body}
            </div>
          )}
        </div>

        {isRtgs && (
          <div className="shrink-0 pt-0.5">
            <BankBadgeLogo post={post} />
          </div>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2.5 text-xs">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onToggleReaction?.(post.id, 'like')}
            className={`rounded-full border px-3 py-1 font-semibold ${
              likedByMe
                ? 'border-[#26399A] bg-[#EEF2FF] text-[#26399A]'
                : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
            }`}
          >
            Like {likes.length}
          </button>
          <button
            type="button"
            onClick={() => onToggleReaction?.(post.id, 'love')}
            className={`rounded-full border px-3 py-1 font-semibold ${
              lovedByMe
                ? 'border-rose-300 bg-rose-50 text-rose-700'
                : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
            }`}
          >
            ♡ Appreciate {loves.length}
          </button>
          <span className="rounded-full border border-slate-200 bg-slate-50 px-3 py-1 font-medium text-slate-600">
            💬 {replies.length}
          </span>
          {isSuperAdmin && (likes.length > 0 || loves.length > 0) && (
            <button
              type="button"
              onClick={() => onClearAllReactions?.(post.id)}
              className="text-[11px] text-slate-400 hover:text-red-600"
            >
              Clear
            </button>
          )}
        </div>

        <span className="rounded-full border border-indigo-100 bg-indigo-50/70 px-3 py-1 font-semibold text-[#26399A]">
          ◉ Views ({viewers.length})
        </span>
      </div>

      {replies.length > 0 && (
        <div className="space-y-1.5 rounded-xl bg-[#F5F7FB] p-2.5">
          {replies.map((r) => (
            <div
              key={r.id}
              className="flex items-start justify-between gap-2 rounded-lg bg-white px-3 py-2 text-xs text-slate-700 border border-slate-100"
            >
              {editingReplyId === r.id ? (
                <div className="flex flex-1 gap-2">
                  <input
                    value={draftReply}
                    onChange={(e) => setDraftReply(e.target.value)}
                    className="flex-1 rounded-lg border border-slate-300 px-2 py-1 text-xs"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (draftReply.trim()) onEditReply?.(post.id, r.id, draftReply.trim());
                      setEditingReplyId(null);
                    }}
                    className="rounded-lg bg-[#26399A] px-2.5 py-1 text-white font-semibold"
                  >
                    Save
                  </button>
                </div>
              ) : (
                <div>
                  <span className="font-bold text-[#26399A]">{r.author}: </span>
                  <span>{r.text}</span>
                </div>
              )}

              {isSuperAdmin && editingReplyId !== r.id && (
                <div className="flex shrink-0 gap-1">
                  <button
                    type="button"
                    onClick={() => {
                      setEditingReplyId(r.id);
                      setDraftReply(r.text);
                    }}
                    className="px-1 text-slate-500 hover:text-[#26399A]"
                  >
                    ✎
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteReply?.(post.id, r.id)}
                    className="px-1 text-slate-500 hover:text-red-600"
                  >
                    ✕
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      <form onSubmit={submitReply} className="flex items-center gap-2">
        <input
          value={replyText}
          onChange={(e) => setReplyText(e.target.value)}
          placeholder="Write a reply..."
          className="flex-1 rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2 text-sm text-slate-800"
        />
        <button
          type="submit"
          className="rounded-xl bg-[#26399A] px-4 py-2 text-sm font-semibold text-white hover:bg-[#1f2f80]"
        >
          Reply
        </button>
      </form>
    </article>
  );
}
