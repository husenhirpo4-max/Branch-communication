import React, { useMemo, useState } from 'react';

const BANK_CONFIGS = [
  {
    key: 'berhan',
    match: /berhan/i,
    label: 'Berhan Bank',
    primary: '#005596',
    accent: '#F58220',
    mark: 'BB',
  },
  {
    key: 'abay',
    match: /abay/i,
    label: 'Abay Bank',
    primary: '#0B6623',
    accent: '#D4AF37',
    mark: 'AB',
  },
  {
    key: 'amhara',
    match: /amhara/i,
    label: 'Amhara Bank',
    primary: '#0066B3',
    accent: '#E5A910',
    mark: 'AM',
  },
  {
    key: 'awash',
    match: /awash/i,
    label: 'Awash Bank',
    primary: '#26399A',
    accent: '#E65100',
    mark: 'AW',
  },
  {
    key: 'cbe',
    match: /\bcbe\b|commercial bank/i,
    label: 'CBE',
    primary: '#6A1B9A',
    accent: '#F9A825',
    mark: 'CBE',
  },
  {
    key: 'coop',
    match: /coop|oromia bank/i,
    label: 'Coop Bank',
    primary: '#007A33',
    accent: '#FFB81C',
    mark: 'CB',
  },
  {
    key: 'dashen',
    match: /dashen/i,
    label: 'Dashen Bank',
    primary: '#1B365D',
    accent: '#C8102E',
    mark: 'DB',
  },
  {
    key: 'oromia',
    match: /oromia/i,
    label: 'Oromia Bank',
    primary: '#006837',
    accent: '#F7941D',
    mark: 'OB',
  },
  {
    key: 'hibret',
    match: /hibret|united/i,
    label: 'Hibret Bank',
    primary: '#003366',
    accent: '#D9232E',
    mark: 'HB',
  },
  {
    key: 'wegagen',
    match: /wegagen/i,
    label: 'Wegagen Bank',
    primary: '#B71C1C',
    accent: '#263238',
    mark: 'WB',
  },
  {
    key: 'nib',
    match: /\bnib\b/i,
    label: 'Nib Bank',
    primary: '#0D47A1',
    accent: '#FF8F00',
    mark: 'NB',
  },
  {
    key: 'bunna',
    match: /bunna|buna/i,
    label: 'Bunna Bank',
    primary: '#4E342E',
    accent: '#EF6C00',
    mark: 'BB',
  },
  {
    key: 'zemen',
    match: /zemen/i,
    label: 'Zemen Bank',
    primary: '#8E0000',
    accent: '#37474F',
    mark: 'ZB',
  },
  {
    key: 'hijra',
    match: /hijra/i,
    label: 'Hijra Bank',
    primary: '#00695C',
    accent: '#C5A059',
    mark: 'HJ',
  },
  {
    key: 'siinqee',
    match: /siinqee/i,
    label: 'Siinqee Bank',
    primary: '#1565C0',
    accent: '#2E7D32',
    mark: 'SB',
  },
  {
    key: 'tsedey',
    match: /tsedey/i,
    label: 'Tsedey Bank',
    primary: '#1B5E20',
    accent: '#F9A825',
    mark: 'TB',
  },
  {
    key: 'enat',
    match: /enat/i,
    label: 'Enat Bank',
    primary: '#AD1457',
    accent: '#6A1B9A',
    mark: 'EB',
  },
  {
    key: 'geda',
    match: /geda/i,
    label: 'Geda Bank',
    primary: '#004D40',
    accent: '#FF8F00',
    mark: 'GB',
  },
  {
    key: 'shabelle',
    match: /shabelle/i,
    label: 'Shabelle Bank',
    primary: '#0277BD',
    accent: '#00838F',
    mark: 'SH',
  },
  {
    key: 'rammis',
    match: /rammis/i,
    label: 'Rammis Bank',
    primary: '#283593',
    accent: '#00897B',
    mark: 'RB',
  },
];

function resolveBankConfig(post) {
  const haystack = `${post?.bankName || ''} ${post?.body || ''}`;
  const found = BANK_CONFIGS.find((b) => b.match.test(haystack));
  if (found) return found;

  const cleanLabel = String(post?.bankName || 'Bank').trim() || 'Bank';
  const initials = cleanLabel
    .split(/\s+/)
    .filter((w) => !/^(s\.?c\.?|bank|share|company)$/i.test(w))
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() || '')
    .join('');

  return {
    key: 'generic',
    label: cleanLabel,
    primary: '#26399A',
    accent: '#E65100',
    mark: initials || 'BK',
  };
}

function BankBadgeLogo({ post }) {
  const bank = useMemo(() => resolveBankConfig(post), [post]);
  const [customAssetFailed, setCustomAssetFailed] = useState(false);

  const customAssetSrc = useMemo(() => {
    if (bank.key === 'generic') return '';
    return `/banks/${bank.key}.png`;
  }, [bank.key]);

  return (
    <div
      title={bank.label}
      className="flex h-12 w-28 items-center justify-center gap-1.5 overflow-hidden rounded-xl border border-slate-200/90 bg-white px-2 py-1 shadow-xs"
    >
      {customAssetSrc && !customAssetFailed ? (
        <img
          src={customAssetSrc}
          alt={bank.label}
          loading="eager"
          decoding="async"
          onError={() => setCustomAssetFailed(true)}
          className="max-h-full max-w-full object-contain"
        />
      ) : (
        <>
          <svg
            viewBox="0 0 36 36"
            className="h-8 w-8 shrink-0"
            role="img"
            aria-label={bank.label}
          >
            <rect x="2" y="2" width="32" height="32" rx="9" fill={bank.primary} />
            <path
              d="M8 25L15 11h4l-7 14H8zm9 0l5-10h4l-5 10h-4z"
              fill="#FFFFFF"
              opacity="0.95"
            />
            <circle cx="28" cy="10" r="4.5" fill={bank.accent} />
          </svg>
          <span
            className="truncate text-[10px] font-extrabold tracking-tight"
            style={{ color: bank.primary }}
          >
            {bank.mark}
          </span>
        </>
      )}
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

        {isSuperAdmin && (
          <div className="flex items-center gap-1.5 text-xs text-slate-500">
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
          </div>
        )}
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
