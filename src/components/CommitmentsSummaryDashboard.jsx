import React, { useMemo } from 'react';

function parseAmount(value) {
  const cleaned = String(value ?? '').replace(/,/g, '').trim();
  const num = Number(cleaned);
  return Number.isFinite(num) ? num : 0;
}

function formatMoney(value) {
  return new Intl.NumberFormat('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Number(value) || 0);
}

export default function CommitmentsSummaryDashboard({
  commitmentPosts = [],
  submissions = [],
  users = [],
}) {
  const summary = useMemo(() => {
    const userMap = new Map(
      users.map((u) => [String(u.username || '').toLowerCase(), u])
    );

    let totalIfb = 0;
    let totalConventional = 0;
    const byRequest = new Map();
    const byUser = new Map();

    for (const post of commitmentPosts) {
      byRequest.set(post.id, {
        post,
        ifb: 0,
        conventional: 0,
        total: 0,
        count: 0,
        entries: [],
      });
    }

    for (const sub of submissions) {
      const ifb = parseAmount(sub.ifbAmount);
      const conventional = parseAmount(sub.conventionalAmount);
      const total = ifb + conventional;

      totalIfb += ifb;
      totalConventional += conventional;

      const keyUser = String(sub.username || '').toLowerCase();
      const profile = userMap.get(keyUser);
      const branch = sub.branch || profile?.branch || 'Unassigned';
      const fullName = sub.fullName || profile?.fullName || sub.username;

      if (!byRequest.has(sub.postId)) {
        byRequest.set(sub.postId, {
          post: { id: sub.postId, body: 'Commitment Request' },
          ifb: 0,
          conventional: 0,
          total: 0,
          count: 0,
          entries: [],
        });
      }
      const reqBucket = byRequest.get(sub.postId);
      reqBucket.ifb += ifb;
      reqBucket.conventional += conventional;
      reqBucket.total += total;
      reqBucket.count += 1;
      reqBucket.entries.push({ ...sub, ifb, conventional, total, fullName, branch });

      const userBucket = byUser.get(keyUser) || {
        username: sub.username,
        fullName,
        branch,
        ifb: 0,
        conventional: 0,
        total: 0,
        count: 0,
      };
      userBucket.ifb += ifb;
      userBucket.conventional += conventional;
      userBucket.total += total;
      userBucket.count += 1;
      byUser.set(keyUser, userBucket);
    }

    const nonAdminUsers = users.filter(
      (u) => u.role !== 'super_admin' && String(u.username).toLowerCase() !== 'hussienh'
    );
    const submittedUsernames = new Set(
      submissions.map((s) => String(s.username || '').toLowerCase())
    );
    const participationRate =
      nonAdminUsers.length > 0
        ? Math.round((submittedUsernames.size / nonAdminUsers.length) * 100)
        : 100;

    return {
      totalIfb,
      totalConventional,
      grandTotal: totalIfb + totalConventional,
      submissionCount: submissions.length,
      participationRate,
      submittedUserCount: submittedUsernames.size,
      totalStaffCount: nonAdminUsers.length,
      requestRows: Array.from(byRequest.values()),
      userRows: Array.from(byUser.values()).sort((a, b) => b.total - a.total),
    };
  }, [commitmentPosts, submissions, users]);

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-4 space-y-4 shadow-sm">
      <div className="flex items-center justify-between gap-2">
        <div>
          <div className="text-sm font-extrabold text-[#26399A]">
            Commitments Summary Dashboard
          </div>
          <div className="text-[11px] text-slate-500">
            Live roll-up of IFB & Conventional pledges from branch users
          </div>
        </div>
        <span className="rounded-full bg-[#26399A]/10 px-3 py-1 text-[11px] font-bold text-[#26399A]">
          {summary.submissionCount} Submissions
        </span>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        <div className="rounded-xl border border-slate-200 bg-[#F5F7FB] p-3">
          <div className="text-[10px] font-semibold uppercase text-slate-500">IFB Total</div>
          <div className="text-sm font-extrabold text-emerald-700 mt-0.5">
            {formatMoney(summary.totalIfb)}
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-[#F5F7FB] p-3">
          <div className="text-[10px] font-semibold uppercase text-slate-500">Conventional</div>
          <div className="text-sm font-extrabold text-[#26399A] mt-0.5">
            {formatMoney(summary.totalConventional)}
          </div>
        </div>
        <div className="rounded-xl border border-[#E65100]/30 bg-orange-50/70 p-3">
          <div className="text-[10px] font-semibold uppercase text-[#E65100]">Grand Total</div>
          <div className="text-sm font-extrabold text-[#E65100] mt-0.5">
            {formatMoney(summary.grandTotal)}
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-[#F5F7FB] p-3">
          <div className="text-[10px] font-semibold uppercase text-slate-500">Coverage</div>
          <div className="text-sm font-extrabold text-slate-800 mt-0.5">
            {summary.participationRate}% ({summary.submittedUserCount}/{summary.totalStaffCount})
          </div>
        </div>
      </div>

      <div className="space-y-2.5">
        <div className="text-xs font-bold text-slate-700">By Commitment Request</div>
        {summary.requestRows.length === 0 ? (
          <div className="rounded-xl bg-slate-50 p-3 text-xs text-slate-500">
            No commitment requests published yet.
          </div>
        ) : (
          summary.requestRows.map((row) => (
            <div
              key={row.post.id}
              className="rounded-xl border border-slate-200 p-3 space-y-2"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="text-xs font-semibold text-slate-800 whitespace-pre-line line-clamp-2">
                  {row.post.body}
                </div>
                <span className="shrink-0 rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-700">
                  {row.count} pledges
                </span>
              </div>
              <div className="grid grid-cols-3 gap-2 text-xs">
                <div className="rounded-lg bg-emerald-50 px-2.5 py-1.5">
                  <span className="text-[10px] text-emerald-700 block">IFB</span>
                  <span className="font-bold text-emerald-800">{formatMoney(row.ifb)}</span>
                </div>
                <div className="rounded-lg bg-indigo-50 px-2.5 py-1.5">
                  <span className="text-[10px] text-indigo-700 block">Conventional</span>
                  <span className="font-bold text-indigo-900">
                    {formatMoney(row.conventional)}
                  </span>
                </div>
                <div className="rounded-lg bg-orange-50 px-2.5 py-1.5">
                  <span className="text-[10px] text-[#E65100] block">Sum</span>
                  <span className="font-extrabold text-[#E65100]">
                    {formatMoney(row.total)}
                  </span>
                </div>
              </div>
            </div>
          ))
        )}
      </div>

      <div className="space-y-2">
        <div className="text-xs font-bold text-slate-700">By Branch / User</div>
        {summary.userRows.length === 0 ? (
          <div className="rounded-xl bg-slate-50 p-3 text-xs text-slate-500">
            No user commitment entries recorded yet.
          </div>
        ) : (
          <div className="divide-y divide-slate-100 rounded-xl border border-slate-200">
            {summary.userRows.map((u) => (
              <div
                key={u.username}
                className="flex items-center justify-between gap-3 px-3 py-2.5 text-xs"
              >
                <div className="min-w-0">
                  <div className="font-bold text-slate-900 truncate">
                    {u.fullName}{' '}
                    <span className="font-normal text-slate-500">@{u.username}</span>
                  </div>
                  <div className="text-[11px] text-slate-500 truncate">
                    {u.branch} · {u.count} entry{u.count === 1 ? '' : 'ies'}
                  </div>
                </div>
                <div className="text-right shrink-0">
                  <div className="font-extrabold text-[#26399A]">
                    {formatMoney(u.total)}
                  </div>
                  <div className="text-[10px] text-slate-500">
                    IFB {formatMoney(u.ifb)} · Conv {formatMoney(u.conventional)}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
