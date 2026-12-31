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

export default function CommitmentRequestCard({
  post,
  currentUser,
  isSuperAdmin,
  existingSubmission,
  onSubmitCommitment,
  onToggleReaction,
  onClearAllReactions,
  onAddReply,
  onEditPost,
  onDeletePost,
  onEditReply,
  onDeleteReply,
}) {
  const [ifbAmount, setIfbAmount] = useState(
    existingSubmission?.ifbAmount ? String(existingSubmission.ifbAmount) : ''
  );
  const [conventionalAmount, setConventionalAmount] = useState(
    existingSubmission?.conventionalAmount
      ? String(existingSubmission.conventionalAmount)
      : ''
  );
  const [submittedNotice, setSubmittedNotice] = useState('');

  const autoSum = useMemo(
    () => toNum(ifbAmount) + toNum(conventionalAmount),
    [ifbAmount, conventionalAmount]
  );

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!currentUser || isSuperAdmin) return;
    const ifb = toNum(ifbAmount);
    const conventional = toNum(conventionalAmount);
    if (ifb <= 0 && conventional <= 0) {
      setSubmittedNotice('Enter IFB or Conventional amount first.');
      return;
    }
    onSubmitCommitment(post.id, {
      ifbAmount: ifb,
      conventionalAmount: conventional,
      totalAmount: ifb + conventional,
    });
    setSubmittedNotice('Sent to Super Admin.');
  };

  return (
    <div className="space-y-2">
      <PostCardWithEngagement
        post={post}
        currentUser={currentUser}
        isSuperAdmin={isSuperAdmin}
        onToggleReaction={onToggleReaction}
        onClearAllReactions={onClearAllReactions}
        onAddReply={onAddReply}
        onEditPost={onEditPost}
        onDeletePost={onDeletePost}
        onEditReply={onEditReply}
        onDeleteReply={onDeleteReply}
      />

      {!isSuperAdmin && (
        <form
          onSubmit={handleSubmit}
          className="rounded-2xl border border-[#26399A]/25 bg-white p-4 space-y-3 shadow-sm"
        >
          <div className="flex items-center justify-between">
            <div className="text-xs font-extrabold text-[#26399A]">
              Enter Your Commitment
            </div>
            {existingSubmission && (
              <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[10px] font-bold text-emerald-700">
                Submitted: {fmt(toNum(existingSubmission.ifbAmount) + toNum(existingSubmission.conventionalAmount))}
              </span>
            )}
          </div>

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
                  setSubmittedNotice('');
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
                  setSubmittedNotice('');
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
            <span className="text-sm font-extrabold text-[#E65100]">{fmt(autoSum)}</span>
          </div>

          {submittedNotice && (
            <div className="text-xs font-medium text-emerald-700">{submittedNotice}</div>
          )}

          <button
            type="submit"
            className="w-full rounded-xl bg-[#26399A] py-2.5 text-sm font-semibold text-white hover:bg-[#1f2f80]"
          >
            Post Commitment
          </button>
        </form>
      )}
    </div>
  );
}
