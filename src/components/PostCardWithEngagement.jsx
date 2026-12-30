import React, { useState } from 'react';
import {
  Eye,
  Heart,
  ThumbsUp,
  MessageSquare,
  Pencil,
  Trash2,
  Check,
  X,
} from 'lucide-react';
import { getBankByName, getBankLogoCandidates } from '../data/banks.js';

const REACTIONS = [
  { key: 'like', label: 'Like', icon: ThumbsUp },
  { key: 'love', label: 'Appreciate', icon: Heart },
];

export default function PostCardWithEngagement({
  post,
  currentUser,
  isSuperAdmin,
  showStatusBadge = false,
  isExpired = false,
  onToggleReaction,
  onClearAllReactions,
  onAddReply,
  onEditPost,
  onDeletePost,
  onEditReply,
  onDeleteReply,
}) {
  const [replyText, setReplyText] = useState('');
  const [editingPost, setEditingPost] = useState(false);
  const [draftBody, setDraftBody] = useState(post.body);
  const [editingReplyId, setEditingReplyId] = useState(null);
  const [draftReply, setDraftReply] = useState('');
  const [showViewers, setShowViewers] = useState(false);
  const [logoIdx, setLogoIdx] = useState(0);

  const isRtgs = post.type === 'Rtgs';
  const bankObj = isRtgs ? getBankByName(post.bankName || 'Abay Bank S.C') : null;
  const logoCandidates = bankObj ? getBankLogoCandidates(bankObj) : [];
  const reactions = post.reactions || { like: [], love: [] };
  const replies = post.replies || [];
  const viewers = post.viewers || [];

  const handleReplySubmit = (e) => {
    e.preventDefault();
    const clean = replyText.trim();
    if (!clean) return;
    onAddReply(post.id, clean);
    setReplyText('');
  };

  return (
    <article
      className={`rounded-2xl border bg-white p-4 space-y-3 ${
        isExpired ? 'border-amber-300/80 opacity-85' : 'border-slate-200'
      }`}
    >
      <div className="flex items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-2 flex-wrap">
          {isRtgs && bankObj && logoIdx < logoCandidates.length && (
            <img
              src={logoCandidates[logoIdx]}
              alt={bankObj.name}
              className="h-6 w-auto max-w-[72px] object-contain bg-transparent"
              onError={() => setLogoIdx((i) => i + 1)}
            />
          )}
          <span className="rounded-full bg-[#26399A]/10 px-2.5 py-0.5 font-semibold text-[#26399A]">
            {isRtgs ? `${post.rtgsDirection || 'Incoming'} Rtgs` : post.type}
          </span>
          {showStatusBadge && (
            <span
              className={`rounded-full px-2 py-0.5 font-semibold ${
                isExpired
                  ? 'bg-amber-100 text-amber-800'
                  : 'bg-emerald-100 text-emerald-800'
              }`}
            >
              {isExpired ? 'Expired' : 'Active'}
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          <span className="text-slate-400">by {post.author}</span>
          {isSuperAdmin && (
            <>
              <button
                type="button"
                onClick={() => {
                  setDraftBody(post.body);
                  setEditingPost(true);
                }}
                title="Amend post"
                className="rounded-md p-1 text-[#26399A] hover:bg-[#26399A]/10"
              >
                <Pencil className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => onDeletePost(post.id)}
                title="Delete post"
                className="rounded-md p-1 text-red-600 hover:bg-red-50"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </>
          )}
        </div>
      </div>

      {editingPost && isSuperAdmin ? (
        <div className="space-y-2">
          <textarea
            rows={4}
            value={draftBody}
            onChange={(e) => setDraftBody(e.target.value)}
            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setEditingPost(false)}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs"
            >
              <X className="h-3.5 w-3.5" /> Cancel
            </button>
            <button
              type="button"
              onClick={() => {
                onEditPost(post.id, draftBody);
                setEditingPost(false);
              }}
              className="inline-flex items-center gap-1 rounded-lg bg-[#26399A] px-2.5 py-1 text-xs font-semibold text-white"
            >
              <Check className="h-3.5 w-3.5" /> Save
            </button>
          </div>
        </div>
      ) : (
        <p className="whitespace-pre-line text-sm text-slate-800 leading-relaxed">
          {post.body}
        </p>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2 text-xs">
        <div className="flex items-center gap-1.5 flex-wrap">
          {REACTIONS.map(({ key, label, icon: Icon }) => {
            const list = reactions[key] || [];
            const active = list.includes(currentUser?.username);
            return (
              <button
                key={key}
                type="button"
                onClick={() => onToggleReaction(post.id, key)}
                className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 font-medium border transition ${
                  active
                    ? 'border-[#E65100] bg-[#E65100]/10 text-[#E65100]'
                    : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{label}</span>
                <span>{list.length}</span>
              </button>
            );
          })}
          {isSuperAdmin &&
            ((reactions.like?.length || 0) + (reactions.love?.length || 0) > 0) && (
              <button
                type="button"
                onClick={() => onClearAllReactions(post.id)}
                className="rounded-full border border-red-200 bg-red-50 px-2 py-1 text-[11px] font-semibold text-red-700"
              >
                Clear reactions
              </button>
            )}
          <span className="inline-flex items-center gap-1 rounded-full bg-slate-50 px-2.5 py-1 text-slate-600 border border-slate-200">
            <MessageSquare className="h-3.5 w-3.5" />
            <span>{replies.length}</span>
          </span>
        </div>

        {isSuperAdmin && (
          <button
            type="button"
            onClick={() => setShowViewers((v) => !v)}
            className="inline-flex items-center gap-1 rounded-full bg-[#26399A]/10 px-2.5 py-1 font-semibold text-[#26399A]"
          >
            <Eye className="h-3.5 w-3.5" />
            <span>Views ({viewers.length})</span>
          </button>
        )}
      </div>

      {isSuperAdmin && showViewers && (
        <div className="rounded-xl bg-[#F5F7FB] px-3 py-2 text-[11px] text-slate-700">
          <span className="font-semibold text-[#26399A]">Viewed by: </span>
          {viewers.length ? viewers.join(', ') : 'No views recorded yet'}
        </div>
      )}

      {replies.length > 0 && (
        <div className="space-y-1.5 border-t border-slate-100 pt-2">
          {replies.map((rep) => (
            <div
              key={rep.id}
              className="rounded-xl bg-[#F5F7FB] px-3 py-2 text-xs flex items-start justify-between gap-2"
            >
              {editingReplyId === rep.id && isSuperAdmin ? (
                <div className="flex-1 space-y-1.5">
                  <input
                    value={draftReply}
                    onChange={(e) => setDraftReply(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs"
                  />
                  <div className="flex gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        onEditReply(post.id, rep.id, draftReply);
                        setEditingReplyId(null);
                      }}
                      className="rounded bg-[#26399A] px-2 py-0.5 text-white font-semibold"
                    >
                      Save
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditingReplyId(null)}
                      className="rounded border border-slate-300 px-2 py-0.5"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              ) : (
                <>
                  <div className="text-slate-800">
                    <span className="font-semibold text-[#26399A]">{rep.author}: </span>
                    {rep.text}
                  </div>
                  {isSuperAdmin && (
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingReplyId(rep.id);
                          setDraftReply(rep.text);
                        }}
                        className="rounded p-0.5 text-[#26399A] hover:bg-[#26399A]/10"
                      >
                        <Pencil className="h-3 w-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteReply(post.id, rep.id)}
                        className="rounded p-0.5 text-red-600 hover:bg-red-50"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    </div>
                  )}
                </>
              )}
            </div>
          ))}
        </div>
      )}

      <form onSubmit={handleReplySubmit} className="flex items-center gap-2 pt-1">
        <input
          value={replyText}
          onChange={(e) => setReplyText(e.target.value)}
          placeholder="Write a reply..."
          className="flex-1 rounded-xl border border-slate-300 px-3 py-1.5 text-xs"
        />
        <button
          type="submit"
          className="rounded-xl bg-[#26399A] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#1f2f80]"
        >
          Reply
        </button>
      </form>
    </article>
  );
}
