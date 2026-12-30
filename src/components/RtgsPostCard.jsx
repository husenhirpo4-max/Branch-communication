import React from 'react';
import { getBankByName } from '../data/banks.js';

export default function RtgsPostCard({ post, badge }) {
  const isRtgs = post.type === 'Rtgs';
  const bankName = post.bankName || 'Abay Bank S.C';
  const bankObj = isRtgs ? getBankByName(bankName) : null;

  return (
    <article className="rounded-2xl border border-slate-200 bg-white p-4 space-y-2.5">
      <div className="flex items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-2 flex-wrap">
          {isRtgs && bankObj && (
            <img
              src={bankObj.logo}
              alt={bankObj.name}
              className="h-6 w-auto max-w-[72px] object-contain bg-transparent"
              onError={(e) => {
                e.currentTarget.style.display = 'none';
              }}
            />
          )}
          <span className="rounded-full bg-[#26399A]/10 px-2.5 py-0.5 font-semibold text-[#26399A]">
            {isRtgs ? `${post.rtgsDirection || 'Incoming'} Rtgs` : post.type}
          </span>
          {badge}
        </div>
        <span className="text-slate-400 shrink-0">by {post.author}</span>
      </div>
      <p className="whitespace-pre-line text-sm text-slate-800 leading-relaxed">
        {post.body}
      </p>
    </article>
  );
}
