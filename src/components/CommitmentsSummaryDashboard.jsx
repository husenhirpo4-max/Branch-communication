import React, { useMemo, useRef, useState } from 'react';
import { Camera, Pencil, Trash2, Check, X } from 'lucide-react';
import { toBlob } from 'html-to-image';

function parseAmount(value) {
  const cleaned = String(value ?? '').replace(/,/g, '').trim();
  const num = Number(cleaned);
  return Number.isFinite(num) && num >= 0 ? num : 0;
}

function formatMoney(value) {
  return new Intl.NumberFormat('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Number(value) || 0);
}

async function exportElementToGallery(element, filename = 'commitments-summary.png') {
  if (!element) {
    throw new Error('Nothing to capture.');
  }

  if (document.fonts?.ready) {
    await document.fonts.ready;
  }
  await new Promise((resolve) =>
    requestAnimationFrame(() => requestAnimationFrame(resolve))
  );

  // Temporarily unclip horizontal & vertical scroll containers so html-to-image
  // serializes every column (including Total) and every row in full.
  const scrollWrappers = Array.from(
    element.querySelectorAll('[data-capture-scroll="true"]')
  );
  const previousStyles = [];

  const saveAndClear = (node, props) => {
    const prev = {};
    for (const prop of props) {
      prev[prop] = node.style[prop];
    }
    previousStyles.push({ node, prev });
    return prev;
  };

  let targetWidth = Math.ceil(element.scrollWidth || element.getBoundingClientRect().width || 0);

  try {
    saveAndClear(element, ['width', 'minWidth', 'maxWidth', 'overflow']);

    for (const wrap of scrollWrappers) {
      const table = wrap.querySelector('table');
      saveAndClear(wrap, ['overflow', 'overflowX', 'maxWidth', 'width']);
      if (table) {
        saveAndClear(table, ['width', 'minWidth']);
      }

      wrap.style.overflow = 'visible';
      wrap.style.overflowX = 'visible';
      wrap.style.maxWidth = 'none';
      wrap.style.width = 'max-content';

      if (table) {
        table.style.width = 'max-content';
        table.style.minWidth = '100%';
      }

      const neededWidth = Math.ceil(
        Math.max(wrap.scrollWidth || 0, table?.scrollWidth || 0) + 32
      );
      if (neededWidth > targetWidth) {
        targetWidth = neededWidth;
      }
    }

    element.style.width = `${targetWidth}px`;
    element.style.minWidth = `${targetWidth}px`;
    element.style.maxWidth = 'none';
    element.style.overflow = 'visible';

    await new Promise((resolve) => requestAnimationFrame(resolve));

    const fullHeight = Math.ceil(
      element.scrollHeight || element.getBoundingClientRect().height || 0
    );

    const blob = await toBlob(element, {
      cacheBust: true,
      pixelRatio: 3,
      backgroundColor: '#ffffff',
      width: targetWidth,
      height: fullHeight,
      filter: (node) => node?.dataset?.captureHide !== 'true',
    });

    if (!blob) {
      throw new Error('Failed to generate PNG image.');
    }

    const file = new File([blob], filename, { type: 'image/png' });

    if (
      typeof navigator !== 'undefined' &&
      typeof navigator.canShare === 'function' &&
      navigator.canShare({ files: [file] })
    ) {
      await navigator.share({
        files: [file],
        title: 'Commitments Summary',
      });
      return 'shared';
    }

    const url = URL.createObjectURL(blob);
    try {
      const link = document.createElement('a');
      link.href = url;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      link.remove();
    } finally {
      setTimeout(() => URL.revokeObjectURL(url), 1500);
    }
    return 'downloaded';
  } finally {
    for (let i = previousStyles.length - 1; i >= 0; i -= 1) {
      const { node, prev } = previousStyles[i];
      for (const [prop, val] of Object.entries(prev)) {
        node.style[prop] = val;
      }
    }
  }
}

export default function CommitmentsSummaryDashboard({
  commitmentPosts = [],
  submissions = [],
  users = [],
  onUpdateSubmission,
  onDeleteSubmission,
  onDeleteCommitmentPost,
}) {
  const captureRef = useRef(null);
  const [groupBy, setGroupBy] = useState('branch'); // 'branch' | 'user'
  const [editingId, setEditingId] = useState(null);
  const [editIfb, setEditIfb] = useState('');
  const [editConv, setEditConv] = useState('');
  const [capturing, setCapturing] = useState(false);
  const [captureStatus, setCaptureStatus] = useState('');

  const userMap = useMemo(
    () => new Map(users.map((u) => [String(u.username || '').toLowerCase(), u])),
    [users]
  );

  const totals = useMemo(() => {
    let ifb = 0;
    let conventional = 0;
    for (const s of submissions) {
      ifb += parseAmount(s.ifbAmount);
      conventional += parseAmount(s.conventionalAmount);
    }
    const nonAdmin = users.filter(
      (u) => u.role !== 'super_admin' && String(u.username).toLowerCase() !== 'hussienh'
    );
    const submittedUsers = new Set(
      submissions.map((s) => String(s.username || '').toLowerCase())
    );
    const coverage =
      nonAdmin.length > 0 ? Math.round((submittedUsers.size / nonAdmin.length) * 100) : 100;

    return {
      ifb,
      conventional,
      grandTotal: ifb + conventional,
      coverage,
      submittedCount: submittedUsers.size,
      totalStaff: nonAdmin.length,
    };
  }, [submissions, users]);

  const branchRows = useMemo(() => {
    const map = new Map();
    for (const s of submissions) {
      const profile = userMap.get(String(s.username || '').toLowerCase());
      const branch = (s.branch || profile?.branch || 'Unassigned').trim();
      const key = branch.toLowerCase();
      const ifb = parseAmount(s.ifbAmount);
      const conventional = parseAmount(s.conventionalAmount);
      const curr = map.get(key) || { branch, ifb: 0, conventional: 0, total: 0 };
      curr.ifb += ifb;
      curr.conventional += conventional;
      curr.total += ifb + conventional;
      map.set(key, curr);
    }
    return Array.from(map.values()).sort((a, b) => b.total - a.total);
  }, [submissions, userMap]);

  const userRows = useMemo(() => {
    const map = new Map();
    for (const s of submissions) {
      const key = String(s.username || '').toLowerCase();
      const profile = userMap.get(key);
      const label = s.fullName || profile?.fullName || s.username;
      const ifb = parseAmount(s.ifbAmount);
      const conventional = parseAmount(s.conventionalAmount);
      const curr = map.get(key) || {
        id: s.id,
        username: s.username,
        label,
        ifb: 0,
        conventional: 0,
        total: 0,
      };
      curr.ifb += ifb;
      curr.conventional += conventional;
      curr.total += ifb + conventional;
      map.set(key, curr);
    }
    return Array.from(map.values()).sort((a, b) => b.total - a.total);
  }, [submissions, userMap]);

  const startEdit = (sub) => {
    setEditingId(sub.id);
    setEditIfb(String(parseAmount(sub.ifbAmount)));
    setEditConv(String(parseAmount(sub.conventionalAmount)));
  };

  const saveEdit = (sub) => {
    const ifb = parseAmount(editIfb);
    const conventional = parseAmount(editConv);
    onUpdateSubmission?.(sub.id, {
      ifbAmount: ifb,
      conventionalAmount: conventional,
      totalAmount: ifb + conventional,
    });
    setEditingId(null);
  };

  const handleCapture = async () => {
    if (capturing || !captureRef.current) return;
    setCapturing(true);
    setCaptureStatus('');
    try {
      const mode = await exportElementToGallery(
        captureRef.current,
        `commitments-by-${groupBy}-${Date.now()}.png`
      );
      setCaptureStatus(
        mode === 'shared'
          ? 'Share sheet opened — tap Save Image to store in Gallery.'
          : 'High-quality PNG downloaded.'
      );
    } catch (err) {
      if (err?.name !== 'AbortError') {
        setCaptureStatus('Could not export image. Try again.');
      }
    } finally {
      setCapturing(false);
    }
  };

  return (
    <div className="space-y-3">
      {/* Only this card is exported by the Camera icon */}
      <div
        ref={captureRef}
        data-capture-root="commitments"
        className="rounded-2xl border border-slate-200 bg-white p-4 space-y-4 shadow-sm"
      >
        <div className="flex items-center justify-between gap-2">
          <div>
            <div className="text-sm font-extrabold text-[#26399A]">
              Commitments Summary Dashboard
            </div>
            <div className="text-[11px] text-slate-500">
              {groupBy === 'branch' ? 'Grouped by Branch' : 'Grouped by User'} ·{' '}
              {submissions.length} submissions
            </div>
          </div>

          <div className="flex items-center gap-1.5" data-capture-hide="true">
            <button
              type="button"
              onClick={() => setGroupBy('branch')}
              className={`rounded-lg px-2.5 py-1.5 text-[11px] font-bold ${
                groupBy === 'branch'
                  ? 'bg-[#26399A] text-white'
                  : 'bg-slate-100 text-slate-700'
              }`}
            >
              By Branch
            </button>
            <button
              type="button"
              onClick={() => setGroupBy('user')}
              className={`rounded-lg px-2.5 py-1.5 text-[11px] font-bold ${
                groupBy === 'user'
                  ? 'bg-[#26399A] text-white'
                  : 'bg-slate-100 text-slate-700'
              }`}
            >
              By User
            </button>
            <button
              type="button"
              onClick={handleCapture}
              disabled={capturing}
              title="Export full Commitments image to Gallery"
              aria-label="Export full Commitments image to Gallery"
              className="rounded-lg bg-[#E65100] p-1.5 text-white hover:bg-[#cc4700] disabled:opacity-60"
            >
              <Camera className="h-4 w-4" />
            </button>
          </div>
        </div>

        {captureStatus && (
          <div
            data-capture-hide="true"
            className="rounded-xl bg-indigo-50 px-3 py-2 text-[11px] font-semibold text-[#26399A]"
          >
            {captureStatus}
          </div>
        )}

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          <div className="rounded-xl border border-slate-200 bg-[#F5F7FB] p-3">
            <div className="text-[10px] font-semibold uppercase text-slate-500">IFB Total</div>
            <div className="text-sm font-extrabold text-emerald-700 mt-0.5">
              {formatMoney(totals.ifb)}
            </div>
          </div>
          <div className="rounded-xl border border-slate-200 bg-[#F5F7FB] p-3">
            <div className="text-[10px] font-semibold uppercase text-slate-500">
              Conventional
            </div>
            <div className="text-sm font-extrabold text-[#26399A] mt-0.5">
              {formatMoney(totals.conventional)}
            </div>
          </div>
          <div className="rounded-xl border border-[#E65100]/30 bg-orange-50/70 p-3">
            <div className="text-[10px] font-semibold uppercase text-[#E65100]">Grand Total</div>
            <div className="text-sm font-extrabold text-[#E65100] mt-0.5">
              {formatMoney(totals.grandTotal)}
            </div>
          </div>
          <div className="rounded-xl border border-slate-200 bg-[#F5F7FB] p-3">
            <div className="text-[10px] font-semibold uppercase text-slate-500">Coverage</div>
            <div className="text-sm font-extrabold text-slate-800 mt-0.5">
              {totals.coverage}% ({totals.submittedCount}/{totals.totalStaff})
            </div>
          </div>
        </div>

        <div
          data-capture-scroll="true"
          className="overflow-x-auto rounded-xl border border-slate-200"
        >
          <table className="w-full min-w-[440px] text-left text-[11px] sm:text-xs border-collapse">
            <thead className="bg-[#26399A] text-white">
              <tr>
                <th className="px-2 py-2 font-bold whitespace-nowrap">S.No</th>
                <th className="px-2 py-2 font-bold whitespace-nowrap">
                  {groupBy === 'branch' ? 'Branch' : 'User'}
                </th>
                <th className="px-2 py-2 font-bold text-right whitespace-nowrap">IFB</th>
                <th className="px-2 py-2 font-bold text-right whitespace-nowrap">
                  Conventional
                </th>
                <th className="px-2 py-2 font-bold text-right whitespace-nowrap">Total</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {groupBy === 'branch' ? (
                branchRows.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-3 py-4 text-center text-slate-400">
                      No branch commitments yet.
                    </td>
                  </tr>
                ) : (
                  branchRows.map((row, idx) => (
                    <tr key={row.branch} className="hover:bg-slate-50">
                      <td className="px-2 py-2 font-semibold text-slate-500 whitespace-nowrap">
                        {idx + 1}
                      </td>
                      <td className="px-2 py-2 font-bold text-slate-900 whitespace-nowrap">
                        {row.branch}
                      </td>
                      <td className="px-2 py-2 text-right font-semibold text-emerald-700 whitespace-nowrap">
                        {formatMoney(row.ifb)}
                      </td>
                      <td className="px-2 py-2 text-right font-semibold text-[#26399A] whitespace-nowrap">
                        {formatMoney(row.conventional)}
                      </td>
                      <td className="px-2 py-2 text-right font-extrabold text-[#E65100] whitespace-nowrap">
                        {formatMoney(row.total)}
                      </td>
                    </tr>
                  ))
                )
              ) : userRows.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-3 py-4 text-center text-slate-400">
                    No user commitments yet.
                  </td>
                </tr>
              ) : (
                userRows.map((row, idx) => (
                  <tr key={row.username} className="hover:bg-slate-50">
                    <td className="px-2 py-2 font-semibold text-slate-500 whitespace-nowrap">
                      {idx + 1}
                    </td>
                    <td className="px-2 py-2 font-bold text-slate-900 whitespace-nowrap">
                      {row.label}{' '}
                      <span className="font-normal text-slate-400">@{row.username}</span>
                    </td>
                    <td className="px-2 py-2 text-right font-semibold text-emerald-700 whitespace-nowrap">
                      {formatMoney(row.ifb)}
                    </td>
                    <td className="px-2 py-2 text-right font-semibold text-[#26399A] whitespace-nowrap">
                      {formatMoney(row.conventional)}
                    </td>
                    <td className="px-2 py-2 text-right font-extrabold text-[#E65100] whitespace-nowrap">
                      {formatMoney(row.total)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
            <tfoot className="bg-slate-100 font-extrabold text-slate-900">
              <tr>
                <td className="px-2 py-2 whitespace-nowrap" colSpan={2}>
                  Total
                </td>
                <td className="px-2 py-2 text-right text-emerald-700 whitespace-nowrap">
                  {formatMoney(totals.ifb)}
                </td>
                <td className="px-2 py-2 text-right text-[#26399A] whitespace-nowrap">
                  {formatMoney(totals.conventional)}
                </td>
                <td className="px-2 py-2 text-right text-[#E65100] whitespace-nowrap">
                  {formatMoney(totals.grandTotal)}
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>

      {/* Super Admin Amend / Delete Controls (excluded from export) */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 space-y-3">
        <div className="text-xs font-extrabold text-[#26399A]">
          Manage Submissions (Amend / Delete)
        </div>
        {submissions.length === 0 ? (
          <div className="text-xs text-slate-500">No submissions to manage.</div>
        ) : (
          <div className="divide-y divide-slate-100">
            {submissions.map((sub) => {
              const isEditing = editingId === sub.id;
              const ifbVal = parseAmount(sub.ifbAmount);
              const convVal = parseAmount(sub.conventionalAmount);

              return (
                <div
                  key={sub.id}
                  className="py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs"
                >
                  <div className="min-w-0">
                    <div className="font-bold text-slate-900">
                      {sub.fullName || sub.username}{' '}
                      <span className="font-normal text-slate-400">
                        @{sub.username} · {sub.branch || 'Arsi Negele'}
                      </span>
                    </div>
                    {isEditing ? (
                      <div className="mt-1.5 flex items-center gap-2">
                        <input
                          type="number"
                          step="0.01"
                          value={editIfb}
                          onChange={(e) => setEditIfb(e.target.value)}
                          className="w-24 rounded-lg border border-slate-300 px-2 py-1 text-xs"
                        />
                        <input
                          type="number"
                          step="0.01"
                          value={editConv}
                          onChange={(e) => setEditConv(e.target.value)}
                          className="w-24 rounded-lg border border-slate-300 px-2 py-1 text-xs"
                        />
                      </div>
                    ) : (
                      <div className="text-[11px] text-slate-600">
                        IFB {formatMoney(ifbVal)} · Conv {formatMoney(convVal)} · Total{' '}
                        <span className="font-bold text-[#E65100]">
                          {formatMoney(ifbVal + convVal)}
                        </span>
                      </div>
                    )}
                  </div>

                  <div className="flex items-center gap-1.5">
                    {isEditing ? (
                      <>
                        <button
                          type="button"
                          onClick={() => saveEdit(sub)}
                          className="rounded-lg bg-emerald-50 p-1.5 text-emerald-700 hover:bg-emerald-100"
                          title="Save"
                        >
                          <Check className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingId(null)}
                          className="rounded-lg bg-slate-100 p-1.5 text-slate-600 hover:bg-slate-200"
                          title="Cancel"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </>
                    ) : (
                      <>
                        <button
                          type="button"
                          onClick={() => startEdit(sub)}
                          className="rounded-lg bg-indigo-50 p-1.5 text-[#26399A] hover:bg-indigo-100"
                          title="Amend"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteSubmission?.(sub.id)}
                          className="rounded-lg bg-red-50 p-1.5 text-red-700 hover:bg-red-100"
                          title="Delete"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {commitmentPosts.length > 0 && (
          <div className="pt-2 border-t border-slate-100 space-y-1.5">
            <div className="text-[11px] font-bold text-slate-500">
              Commitment Requests ({commitmentPosts.length})
            </div>
            {commitmentPosts.map((cp) => (
              <div
                key={cp.id}
                className="flex items-center justify-between gap-2 rounded-xl bg-slate-50 px-3 py-2 text-xs"
              >
                <span className="truncate text-slate-700">{cp.body}</span>
                <button
                  type="button"
                  onClick={() => onDeleteCommitmentPost?.(cp.id)}
                  className="shrink-0 rounded-lg bg-red-50 px-2 py-1 text-[11px] font-semibold text-red-700 hover:bg-red-100"
                >
                  Delete
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
