import React, { useMemo, useState } from 'react';
import PostCardWithEngagement from './PostCardWithEngagement.jsx';

function toNum(v) {
  const n = Number(String(v ?? '').replace(/,/g, '').trim());
  return Number.isFinite(n) && n >= 0 ? n : 0;
}

function fmt(n) {
  return new Intl.NumberFormat('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(n);
}

function isExpiredPost(post) {
  const exp = post?.expiresAt ?? post?.expiryAt ?? post?.deadline;
  if (!exp) return false;
  const ts = typeof exp === 'number' ? exp : Date.parse(exp);
  return Number.isFinite(ts) && Date.now() > ts;
}

export default function CommitmentRequestCard({
  post,
  currentUser,
  isSuperAdmin,
  existingSubmission,
  onSubmitCommitment,
  onToggleReaction,
  onClearAllReactions,
  onEditPost,
  onDeletePost,
}) {
  const [ifbAmount, setIfbAmount] = useState('');
  const [conventionalAmount, setConventionalAmount] = useState('');
  const [notice, setNotice] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const effectiveSuperAdmin =
    Boolean(isSuperAdmin) ||
    currentUser?.role === 'super_admin' ||
    String(currentUser?.username || '').toLowerCase() === 'hussienh';

  const alreadySubmitted = Boolean(existingSubmission);
  const expired = isExpiredPost(post);

  const autoSum = useMemo(
    () => toNum(ifbAmount) + toNum(conventionalAmount),
    [ifbAmount, conventionalAmount]
  );

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!currentUser || effectiveSuperAdmin || alreadySubmitted || expired || submitting) {
      return;
    }

    const ifb = toNum(ifbAmount);
    const conventional = toNum(conventionalAmount);
    if (ifb <= 0 && conventional <= 0) {
      setNotice('Enter IFB or Conventional amount first.');
      return;
    }

    setSubmitting(true);
    try {
      await onSubmitCommitment?.(post.id, {
        ifbAmount: ifb,
        conventionalAmount: conventional,
        totalAmount: ifb + conventional,
      });
      setNotice('Commitment submitted. Duplicate submission is locked.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-2">
      <PostCardWithEngagement
        post={{ ...post, repliesDisabled: true, allowReplies: false }}
        currentUser={currentUser}
        isSuperAdmin={effectiveSuperAdmin}
        hideReplies
        disableReplies
        allowReplies={false}
        showReplyBox={false}
        onToggleReaction={onToggleReaction}
        onClearAllReactions={onClearAllReactions}
        onEditPost={onEditPost}
        onDeletePost={onDeletePost}
      />

      {!effectiveSuperAdmin && (
        <div className="rounded-2xl border border-[#26399A]/25 bg-white p-4 space-y-3 shadow-sm">
          <div className="flex items-center justify-between gap-2">
            <div className="text-xs font-extrabold text-[#26399A]">
              Enter Your Commitment
            </div>
            {alreadySubmitted ? (
              <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[10px] font-bold text-emerald-700">
                Submitted (Locked)
              </span>
            ) : expired ? (
              <span className="rounded-full bg-red-50 px-2.5 py-0.5 text-[10px] font-bold text-red-700">
                Expired
              </span>
            ) : null}
          </div>

          {alreadySubmitted ? (
            <div className="rounded-xl bg-slate-50 border border-slate-200 p-3 space-y-1.5 text-xs">
              <div className="font-semibold text-slate-800">
                You have already submitted your commitment for this request.
              </div>
              <div className="text-slate-600">
                IFB:{' '}
                <span className="font-bold text-emerald-700">
                  {fmt(toNum(existingSubmission.ifbAmount))}
                </span>{' '}
                · Conventional:{' '}
                <span className="font-bold text-[#26399A]">
                  {fmt(toNum(existingSubmission.conventionalAmount))}
                </span>{' '}
                · Total:{' '}
                <span className="font-extrabold text-[#E65100]">
                  {fmt(
                    toNum(existingSubmission.ifbAmount) +
                      toNum(existingSubmission.conventionalAmount)
                  )}
                </span>
              </div>
            </div>
          ) : expired ? (
            <div className="rounded-xl bg-red-50 border border-red-200 p-3 text-xs font-medium text-red-700">
              This commitment request has expired. Submissions are closed.
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-3">
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                    IFB Amount
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    inputMode="decimal"
                    value={ifbAmount}
                    onChange={(e) => {
                      setIfbAmount(e.target.value);
                      setNotice('');
                    }}
                    placeholder="0.00"
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 select-text"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                    Conventional Amount
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    inputMode="decimal"
                    value={conventionalAmount}
                    onChange={(e) => {
                      setConventionalAmount(e.target.value);
                      setNotice('');
                    }}
                    placeholder="0.00"
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 select-text"
                  />
                </div>
              </div>

              <div className="flex items-center justify-between rounded-xl bg-[#F5F7FB] px-3 py-2">
                <span className="text-xs font-semibold text-slate-600">
                  Total (IFB + Conventional)
                </span>
                <span className="text-sm font-extrabold text-[#E65100]">
                  {fmt(autoSum)}
                </span>
              </div>

              {notice && (
                <div className="text-xs font-medium text-amber-700">{notice}</div>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="w-full rounded-xl bg-[#26399A] py-2.5 text-sm font-semibold text-white hover:bg-[#1f2f80] disabled:opacity-60"
              >
                {submitting ? 'Submitting...' : 'Post Commitment'}
              </button>
            </form>
          )}
        </div>
      )}
    </div>
  );
}
