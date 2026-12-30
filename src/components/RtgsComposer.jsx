import React, { useMemo } from 'react';
import { ETHIOPIAN_BANKS, getBankByName } from '../data/banks.js';

export function formatMoneyInput(amount) {
  const num = Number(String(amount ?? '').replace(/,/g, ''));
  if (!Number.isFinite(num)) return '0.00';
  return num.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

export function buildRtgsPostText({
  direction,
  bankName,
  amount,
  userProfile,
}) {
  const isIncoming = direction !== 'Outgoing Rtgs';
  const label = isIncoming ? 'From' : 'To';
  const branch =
    userProfile?.branch ||
    userProfile?.branchName ||
    'Arsi Negele';
  const contact =
    userProfile?.contact ||
    userProfile?.phone ||
    '0911223344';
  const manager =
    userProfile?.manager ||
    userProfile?.fullName ||
    userProfile?.name ||
    'Hussien Hirpo Boke';

  return [
    `${label}:${bankName || 'Abay Bank S.C'}`,
    `Amount: ${formatMoneyInput(amount)}`,
    `Branch: ${branch}`,
    `Contact:  ${contact}`,
    `Manager: ${manager}`,
  ].join('\n');
}

export default function RtgsComposer({
  rtgsSubtype,
  onChangeSubtype,
  selectedBank,
  onChangeBank,
  amount,
  onChangeAmount,
  userProfile,
}) {
  const isIncoming = rtgsSubtype === 'Incoming Rtgs';
  const bankObj = useMemo(
    () => getBankByName(selectedBank) || ETHIOPIAN_BANKS[0],
    [selectedBank]
  );

  const previewText = useMemo(
    () =>
      buildRtgsPostText({
        direction: rtgsSubtype,
        bankName: bankObj.name,
        amount,
        userProfile,
      }),
    [rtgsSubtype, bankObj.name, amount, userProfile]
  );

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-4 space-y-3">
      <div>
        <label className="block text-xs font-semibold text-slate-700 mb-1">
          RTGS Type
        </label>
        <select
          value={rtgsSubtype}
          onChange={(e) => onChangeSubtype(e.target.value)}
          className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm"
        >
          <option value="Incoming Rtgs">Incoming Rtgs</option>
          <option value="Outgoing Rtgs">Outgoing Rtgs</option>
        </select>
      </div>

      <div>
        <label className="block text-xs font-semibold text-slate-700 mb-1">
          {isIncoming ? 'From Bank' : 'To Bank'}
        </label>
        <div className="flex items-center gap-2.5">
          <div className="flex h-11 w-14 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-transparent p-1">
            <img
              src={bankObj.logo}
              alt={bankObj.name}
              className="h-full w-full object-contain bg-transparent"
              onError={(e) => {
                e.currentTarget.style.display = 'none';
              }}
            />
          </div>
          <select
            value={bankObj.name}
            onChange={(e) => onChangeBank(e.target.value)}
            className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm"
          >
            {ETHIOPIAN_BANKS.map((b) => (
              <option key={b.name} value={b.name}>
                {b.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div>
        <label className="block text-xs font-semibold text-slate-700 mb-1">
          Amount (ETB)
        </label>
        <input
          type="number"
          step="0.01"
          min="0"
          value={amount}
          onChange={(e) => onChangeAmount(e.target.value)}
          placeholder="1000000.00"
          className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
        />
      </div>

      <div className="rounded-xl border border-slate-200 bg-[#F5F7FB] p-3 text-xs text-slate-800 whitespace-pre-line leading-relaxed">
        {previewText}
      </div>
    </div>
  );
}
