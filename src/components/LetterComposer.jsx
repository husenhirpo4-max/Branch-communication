import React, { useMemo, useRef, useState } from 'react';
import {
  DOC_TYPES,
  generateLetterWithAI,
  sanitizeLetterBody,
} from '../lib/letterGenerator';
import {
  buildProfileFooter,
  deriveConceptualSubject,
  exportLetterToA4Png,
  exportLetterToWord,
  resolveSenderProfile,
  shareOrSaveA4ToGallery,
} from '../lib/letterExport';
import { deriveLetterSubject } from '../utils/formatAnnouncement.js';

const LANGUAGES = [
  { id: 'English', label: 'English', sub: 'English' },
  { id: 'Amharic', label: 'አማርኛ', sub: 'Amharic' },
  { id: 'Afaan Oromo', label: 'Afaan Oromoo', sub: 'Afaan Oromo' },
];

function buildPdfBaseName(subjectText, refNo) {
  const cleaned = String(subjectText || '')
    .replace(/^(subject|re)\s*:\s*/i, '')
    .replace(/[^a-zA-Z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 60);
  if (cleaned) return cleaned;
  return String(refNo || 'Awash_Bank_Letter').replace(/\W+/g, '_');
}

function resolveLetterSubject(rawSubject, bodyText, language) {
  const trimmed = String(rawSubject || '').trim();
  if (trimmed) {
    const derivedFromInput = deriveConceptualSubject(trimmed, bodyText, language);
    return derivedFromInput || trimmed;
  }

  const fromBody = deriveConceptualSubject('', bodyText, language);
  if (fromBody) return fromBody;

  const firstLine = String(bodyText || '')
    .split(/[\r\n.!?]+/)
    .map((line) => line.trim())
    .find(Boolean);

  if (!firstLine) return 'Official Correspondence';
  return firstLine.slice(0, 90);
}

export default function LetterComposer({ currentUser, onGenerateAi, onSaveAudit }) {
  const previewRef = useRef(null);

  const [docType, setDocType] = useState(DOC_TYPES.OFFICIAL_LETTER);
  const [language, setLanguage] = useState('English');
  const [refNo, setRefNo] = useState('AWB/ARSI/0062/2027');
  const [dateStr, setDateStr] = useState('1 January 2027');
  const [recipientName, setRecipientName] = useState('');
  const [recipientAddress, setRecipientAddress] = useState('');
  const [subject, setSubject] = useState('');
  const [letterSubject, setLetterSubject] = useState('');
  const [bodyParagraphs, setBodyParagraphs] = useState('Auto');
  const [pageCount, setPageCount] = useState(1);
  const [includeStamp, setIncludeStamp] = useState(true);

  const [generatedText, setGeneratedText] = useState('');
  const [history, setHistory] = useState([]);
  const [redoStack, setRedoStack] = useState([]);
  const [isEditing, setIsEditing] = useState(false);
  const [loading, setLoading] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');

  const { senderName, senderTitle, senderBranch } = useMemo(
    () => resolveSenderProfile(currentUser),
    [currentUser]
  );
  const footerLine = useMemo(() => buildProfileFooter(currentUser), [currentUser]);

  const isMemo = docType === DOC_TYPES.INTER_OFFICE_MEMO;
  const cleanBody = useMemo(() => sanitizeLetterBody(generatedText), [generatedText]);

  const fallbackSubject = useMemo(() => {
    if (letterSubject.trim()) return letterSubject.trim();
    if (!subject.trim() && !cleanBody) return '';
    return resolveLetterSubject(subject, cleanBody, language);
  }, [letterSubject, subject, cleanBody, language]);

  const finalSubject = useMemo(() => {
    if (!cleanBody && !subject.trim() && !letterSubject.trim()) return '';
    return deriveLetterSubject({
      body: cleanBody,
      fallbackSubject,
      branchName: senderBranch,
    });
  }, [cleanBody, subject, letterSubject, fallbackSubject, senderBranch]);

  const pdfFileName = useMemo(
    () => `${buildPdfBaseName(finalSubject || subject, refNo)}.pdf`,
    [finalSubject, subject, refNo]
  );

  function getExportSubject() {
    return deriveLetterSubject({
      body: cleanBody,
      fallbackSubject: finalSubject || subject,
      branchName: senderBranch,
    });
  }

  async function handleGenerate() {
    if (!subject.trim()) {
      setStatusMsg('Please enter a subject or key points first.');
      return;
    }
    setLoading(true);
    setStatusMsg('');
    try {
      const conceptualTopic = resolveLetterSubject(subject, '', language);
      const aiResult = await generateLetterWithAI(
        {
          docType,
          language,
          refNo,
          dateStr,
          senderName,
          senderTitle,
          senderBranch,
          recipientName: recipientName.trim(),
          recipientAddress: recipientAddress.trim(),
          subject: subject.trim(),
          conceptualSubject: conceptualTopic,
          bodyParagraphs,
          pageCount,
          includeStamp,
        },
        onGenerateAi
      );

      const rawText =
        aiResult && typeof aiResult === 'object' ? aiResult.body || '' : aiResult || '';
      const aiSubject =
        aiResult && typeof aiResult === 'object' ? aiResult.subject || '' : '';

      const sanitized = sanitizeLetterBody(rawText);
      if (generatedText) setHistory((h) => [...h, generatedText]);
      setRedoStack([]);
      setGeneratedText(sanitized);

      const syncedSubject = deriveLetterSubject({
        body: sanitized,
        fallbackSubject: aiSubject || resolveLetterSubject(subject, sanitized, language),
        branchName: senderBranch,
      });
      setLetterSubject(syncedSubject);
      setIsEditing(false);
      onSaveAudit?.('LETTER_GENERATED', `${docType} (${language}) - ${refNo}`);
    } catch (err) {
      setStatusMsg(err?.message || 'Failed to generate letter.');
    } finally {
      setLoading(false);
    }
  }

  function handleUndo() {
    if (!history.length) return;
    const prev = history[history.length - 1];
    setHistory((h) => h.slice(0, -1));
    setRedoStack((r) => [...r, generatedText]);
    setGeneratedText(prev);
    setLetterSubject(
      deriveLetterSubject({
        body: sanitizeLetterBody(prev),
        fallbackSubject: subject,
        branchName: senderBranch,
      })
    );
  }

  function handleRedo() {
    if (!redoStack.length) return;
    const next = redoStack[redoStack.length - 1];
    setRedoStack((r) => r.slice(0, -1));
    setHistory((h) => [...h, generatedText]);
    setGeneratedText(next);
    setLetterSubject(
      deriveLetterSubject({
        body: sanitizeLetterBody(next),
        fallbackSubject: subject,
        branchName: senderBranch,
      })
    );
  }

  async function handleCopy() {
    if (!cleanBody) return;
    await navigator.clipboard?.writeText(cleanBody);
    setStatusMsg('Copied to clipboard.');
  }

  function handleDownloadPdf() {
    const previousTitle = document.title;
    const syncedSubject = getExportSubject();
    const baseName = buildPdfBaseName(syncedSubject || subject, refNo);
    document.title = baseName;

    onSaveAudit?.(
      'LETTER_EXPORT_PDF',
      `${baseName}.pdf (stamp=${includeStamp ? 'ON' : 'OFF'})`
    );

    const restoreTitle = () => {
      document.title = previousTitle;
      window.removeEventListener('afterprint', restoreTitle);
    };
    window.addEventListener('afterprint', restoreTitle);
    window.print();
    setTimeout(restoreTitle, 1500);
    setStatusMsg(`Print/Save PDF opened with file name: ${baseName}.pdf`);
  }

  async function handleDownloadPng() {
    try {
      const syncedSubject = getExportSubject();
      await exportLetterToA4Png({
        refNo,
        dateStr,
        docType,
        recipientName: recipientName.trim(),
        recipientAddress: recipientAddress.trim(),
        subject: syncedSubject,
        bodyText: cleanBody,
        senderName,
        senderTitle,
        senderBranch,
        footerText: footerLine,
        includeStamp,
        filename: `${buildPdfBaseName(syncedSubject || subject, refNo)}.png`,
      });
      setStatusMsg(
        includeStamp
          ? 'PNG downloaded with logo & stamp.'
          : 'PNG downloaded with logo (stamp omitted).'
      );
    } catch (err) {
      setStatusMsg(err?.message || 'PNG export failed.');
    }
  }

  async function handleCameraSaveA4() {
    try {
      const syncedSubject = getExportSubject();
      const mode = await shareOrSaveA4ToGallery({
        refNo,
        dateStr,
        docType,
        recipientName: recipientName.trim(),
        recipientAddress: recipientAddress.trim(),
        subject: syncedSubject,
        bodyText: cleanBody,
        senderName,
        senderTitle,
        senderBranch,
        footerText: footerLine,
        includeStamp,
        filename: `${buildPdfBaseName(syncedSubject || subject, refNo)}_A4.png`,
      });
      setStatusMsg(
        mode === 'shared'
          ? 'Opened share sheet — choose Save Image / Gallery.'
          : 'A4 PNG saved.'
      );
    } catch (err) {
      if (err?.name === 'AbortError') return;
      setStatusMsg(err?.message || 'A4 camera save failed.');
    }
  }

  async function handleDownloadWord() {
    try {
      const syncedSubject = getExportSubject();
      await exportLetterToWord({
        title: `${docType} - ${syncedSubject || refNo}`,
        refNo,
        dateStr,
        docType,
        recipientName: recipientName.trim(),
        recipientAddress: recipientAddress.trim(),
        subject: syncedSubject,
        bodyText: cleanBody,
        senderName,
        senderTitle,
        senderBranch,
        footerText: footerLine,
        includeStamp,
        filename: `${buildPdfBaseName(syncedSubject || subject, refNo)}.doc`,
      });
      setStatusMsg(
        includeStamp
          ? 'Word file downloaded with logo & stamp.'
          : 'Word file downloaded with logo (stamp omitted).'
      );
    } catch (err) {
      setStatusMsg(err?.message || 'Word export failed.');
    }
  }

  const wordCount = cleanBody.trim() ? cleanBody.trim().split(/\s+/).length : 0;

  return (
    <div className="space-y-4">
      <style>{`
        #awash-a4-sheet .letter-body {
          text-align: justify;
          text-justify: inter-word;
          hyphens: auto;
          overflow-wrap: break-word;
        }
        @media print {
          body * { visibility: hidden !important; }
          #awash-a4-sheet, #awash-a4-sheet * { visibility: visible !important; }
          #awash-a4-sheet {
            position: fixed !important;
            inset: 0 !important;
            width: 210mm !important;
            min-height: 297mm !important;
            margin: 0 auto !important;
            padding: 16mm 22mm 16mm 22mm !important;
            box-shadow: none !important;
            background: #ffffff !important;
          }
          #awash-a4-sheet .letter-body {
            text-align: justify !important;
            text-justify: inter-word !important;
          }
        }
      `}</style>

      {/* Document Details Card */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm space-y-4">
        <div>
          <h2 className="text-base font-bold text-[#26399A]">Document details</h2>
          <p className="text-xs text-slate-500">
            Sender name, position, branch/unit, and footer come automatically from your profile.
          </p>
        </div>

        {/* 1. Document Type */}
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">1. Document type</label>
          <select
            value={docType}
            onChange={(e) => setDocType(e.target.value)}
            className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 focus:border-[#26399A] focus:outline-none"
          >
            <option value={DOC_TYPES.OFFICIAL_LETTER}>{DOC_TYPES.OFFICIAL_LETTER}</option>
            <option value={DOC_TYPES.INTER_OFFICE_MEMO}>{DOC_TYPES.INTER_OFFICE_MEMO}</option>
          </select>
        </div>

        {/* 2. Language */}
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">2. Language</label>
          <div className="grid grid-cols-3 gap-2">
            {LANGUAGES.map((lang) => {
              const active = language === lang.id;
              return (
                <button
                  key={lang.id}
                  type="button"
                  onClick={() => setLanguage(lang.id)}
                  className={`rounded-xl border px-2 py-2 text-center transition ${
                    active
                      ? 'border-[#26399A] bg-[#26399A]/10 text-[#26399A] font-semibold'
                      : 'border-slate-200 bg-white text-slate-700'
                  }`}
                >
                  <div className="text-xs leading-tight">{lang.label}</div>
                  <div className="text-[10px] text-slate-500">{lang.sub}</div>
                </button>
              );
            })}
          </div>
        </div>

        {/* 3 & 4. Ref No & Date */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">3. Ref. No.</label>
            <input
              value={refNo}
              onChange={(e) => setRefNo(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">4. Date</label>
            <input
              value={dateStr}
              onChange={(e) => setDateStr(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
        </div>

        {/* 5. Recipient Name */}
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">
            5. {isMemo ? 'Recipient name (Inter Office Memo)' : 'Recipient name / Concerned officer'}
          </label>
          <input
            value={recipientName}
            onChange={(e) => setRecipientName(e.target.value)}
            placeholder={
              isMemo
                ? 'e.g., Operations Manager / Credit Officer'
                : 'e.g., Branch Manager, Shashemene Branch'
            }
            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
          />
        </div>

        {/* 6. Recipient Address */}
        {!isMemo && (
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              6. Recipient address
            </label>
            <input
              value={recipientAddress}
              onChange={(e) => setRecipientAddress(e.target.value)}
              placeholder="Branch / District / City"
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
        )}

        {/* 7. Subject */}
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">
            7. Subject (Core Idea & Context)
          </label>
          <textarea
            rows={4}
            maxLength={1500}
            value={subject}
            onChange={(e) => {
              setSubject(e.target.value);
              setLetterSubject('');
            }}
            placeholder={
              isMemo
                ? 'State the memo idea, action required, deadlines, and facts...'
                : 'Describe the official concern, facts, dates, and requested action...'
            }
            className="w-full rounded-xl border border-slate-300 p-3 text-sm focus:border-[#26399A] focus:outline-none"
          />
          <div className="mt-1 flex items-center justify-between text-[11px] text-slate-500">
            <span>
              PDF file name: <strong className="text-[#26399A]">{pdfFileName}</strong>
            </span>
            <span className="text-slate-400">{subject.length}/1500</span>
          </div>
        </div>

        {/* Stamp Option */}
        <label className="flex items-center justify-between rounded-xl border border-slate-200 bg-[#F5F7FB] px-3 py-2.5 cursor-pointer">
          <div>
            <div className="text-xs font-semibold text-slate-800">Bank Stamp & Signature</div>
            <div className="text-[11px] text-slate-500">
              Toggle whether the Awash Bank stamp appears on the letter and exports
            </div>
          </div>
          <input
            type="checkbox"
            checked={includeStamp}
            onChange={(e) => setIncludeStamp(e.target.checked)}
            className="h-4 w-4 rounded border-slate-300 text-[#26399A]"
          />
        </label>

        {/* Paragraphs & Pages */}
        {!isMemo && (
          <>
            <div>
              <div className="text-xs font-semibold text-slate-700 mb-1.5">
                How many body paragraphs do you need?
              </div>
              <div className="grid grid-cols-6 gap-1.5">
                {[1, 2, 3, 4, 5, 'Auto'].map((val) => (
                  <button
                    key={String(val)}
                    type="button"
                    onClick={() => setBodyParagraphs(val)}
                    className={`rounded-lg border py-1.5 text-xs font-medium ${
                      bodyParagraphs === val
                        ? 'border-[#26399A] bg-[#26399A] text-white'
                        : 'border-slate-200 text-slate-700'
                    }`}
                  >
                    {val}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="text-xs font-semibold text-slate-700 mb-1.5">Number of pages</div>
              <div className="grid grid-cols-5 gap-1.5">
                {[1, 2, 3, 4, 5].map((num) => (
                  <button
                    key={num}
                    type="button"
                    onClick={() => setPageCount(num)}
                    className={`rounded-lg border py-1.5 text-xs font-medium ${
                      pageCount === num
                        ? 'border-[#E65100] bg-[#E65100] text-white'
                        : 'border-slate-200 text-slate-700'
                    }`}
                  >
                    {num}
                  </button>
                ))}
              </div>
            </div>
          </>
        )}

        <button
          type="button"
          disabled={loading}
          onClick={handleGenerate}
          className="w-full rounded-xl bg-[#26399A] py-3 text-sm font-semibold text-white shadow-sm hover:bg-[#1e2d7a] disabled:opacity-60"
        >
          {loading ? 'Generating...' : 'Generate Letter'}
        </button>

        {statusMsg && <p className="text-xs font-medium text-[#E65100]">{statusMsg}</p>}
      </div>

      {/* Actions & Export Toolbar */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm space-y-3">
        <div className="flex items-center justify-between text-xs text-slate-500">
          <span>
            Generated by{' '}
            <strong className="text-slate-800">
              {senderName || 'Profile sender not set'}
            </strong>
          </span>
          <span>{wordCount} words</span>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={handleUndo}
            disabled={!history.length}
            className="rounded-lg border px-3 py-1.5 text-xs disabled:opacity-40"
          >
            Undo
          </button>
          <button
            type="button"
            onClick={handleRedo}
            disabled={!redoStack.length}
            className="rounded-lg border px-3 py-1.5 text-xs disabled:opacity-40"
          >
            Redo
          </button>
          <button
            type="button"
            onClick={() => setIsEditing((v) => !v)}
            disabled={!generatedText}
            className="rounded-lg border px-3 py-1.5 text-xs disabled:opacity-40"
          >
            {isEditing ? 'Done Editing' : 'Edit text'}
          </button>
          <button
            type="button"
            onClick={handleCopy}
            disabled={!cleanBody}
            className="rounded-lg border px-3 py-1.5 text-xs disabled:opacity-40"
          >
            Copy
          </button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-[1fr_1fr_1fr_auto] gap-2">
          <button
            type="button"
            onClick={handleDownloadPdf}
            disabled={!cleanBody && !subject.trim()}
            className="rounded-xl bg-[#26399A] py-2 text-xs font-semibold text-white disabled:opacity-40"
          >
            Download PDF
          </button>
          <button
            type="button"
            onClick={handleDownloadPng}
            disabled={!cleanBody}
            className="rounded-xl border border-[#26399A] bg-[#26399A]/5 py-2 text-xs font-semibold text-[#26399A] disabled:opacity-40"
          >
            Download PNG
          </button>
          <button
            type="button"
            onClick={handleDownloadWord}
            disabled={!cleanBody}
            className="rounded-xl border border-[#E65100] bg-[#E65100]/10 py-2 text-xs font-semibold text-[#E65100] disabled:opacity-40"
          >
            Download Word
          </button>
          <button
            type="button"
            onClick={handleCameraSaveA4}
            disabled={!cleanBody}
            title="Save full A4 to Gallery / PNG"
            aria-label="Save full A4 to Gallery"
            className="flex items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 disabled:opacity-40"
          >
            <svg
              className="h-4 w-4 text-[#26399A]"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
            >
              <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z" />
              <circle cx="12" cy="13" r="4" />
            </svg>
            <span>A4</span>
          </button>
        </div>
      </div>

      {/* Equal-Margin A4 Preview Matching Awash Bank Sheet */}
      <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-slate-200/70 p-3">
        <div
          id="awash-a4-sheet"
          ref={previewRef}
          className="mx-auto flex flex-col justify-between bg-white text-[#111827] shadow-md"
          style={{
            width: '210mm',
            minHeight: '297mm',
            padding: '16mm 22mm 16mm 22mm',
            boxSizing: 'border-box',
            fontFamily: '"Times New Roman", Georgia, serif',
          }}
        >
          <div>
            {/* Right-aligned Awash Bank logo + Ref. No. & Date block */}
            <div className="flex flex-col items-end mb-7">
              <img
                src="/banks/awash-bank.png"
                alt="Awash Bank"
                className="h-[54px] w-auto object-contain"
              />
              <div className="mt-2 text-right text-[13px] leading-[1.55] text-[#111827]">
                <div>
                  <span className="font-bold">Ref. No.:</span>{' '}
                  <span className="underline underline-offset-4">{refNo || '—'}</span>
                </div>
                <div>
                  <span className="font-bold">Date:</span>{' '}
                  <span className="underline underline-offset-4">{dateStr || '—'}</span>
                </div>
              </div>
            </div>

            {/* Recipient / Memo Header with clear gap before Subject */}
            {isMemo ? (
              <div className="mb-8 text-[14px] leading-[1.45] text-[#111827]">
                <div>
                  <span className="font-bold">TO:</span> {recipientName || 'Concerned Staff'}
                </div>
                <div>
                  <span className="font-bold">FROM:</span> {senderName}
                  {senderTitle ? ` (${senderTitle})` : ''}
                </div>
              </div>
            ) : (
              <div className="mb-8 text-[14px] leading-[1.45] text-[#111827]">
                <div className="font-bold">{recipientName || 'Concerned Official'}</div>
                {recipientAddress && <div>{recipientAddress}</div>}
              </div>
            )}

            {/* Subject Line: "Subject:" NOT underlined; conceptual subject text underlined */}
            {finalSubject && (
              <div className="mb-6 text-[14px] font-bold text-[#111827]">
                Subject:{' '}
                <span className="underline underline-offset-4">{finalSubject}</span>
              </div>
            )}

            {/* Body (no salutation/greeting line) */}
            {isEditing ? (
              <textarea
                value={generatedText}
                onChange={(e) => setGeneratedText(e.target.value)}
                rows={18}
                className="w-full rounded-lg border border-slate-300 p-3 text-[13.5px] leading-[1.6] text-[#111827]"
              />
            ) : (
              <div className="letter-body whitespace-pre-line text-[14px] leading-[1.62] text-[#111827]">
                {cleanBody ||
                  'The A4 document preview will appear here after you press Generate Letter.'}
              </div>
            )}

            {/* Sign-off + Optional Transparent Stamp/Signature aligned with Sender Block */}
            <div className="mt-6 text-[14px] leading-[1.4] text-[#111827]">
              <div>Sincerely,</div>
              {includeStamp && (
                <div className="relative my-1.5 h-[74px] w-[190px]">
                  <img
                    src="/banks/stamp.PNG"
                    alt="Awash Bank Stamp and Signature"
                    className="h-full w-auto object-contain mix-blend-multiply"
                    onError={(e) => {
                      e.currentTarget.style.display = 'none';
                    }}
                  />
                </div>
              )}
              {senderName && <div className="font-bold">{senderName}</div>}
              {senderTitle && <div>{senderTitle}</div>}
              {senderBranch && <div>{senderBranch}</div>}
            </div>
          </div>

          {/* Bottom Branch Footer from User Profile */}
          <div className="mt-8 border-t border-slate-400 pt-2 text-center text-[10px] text-slate-700">
            {footerLine}
          </div>
        </div>
      </div>
    </div>
  );
}
