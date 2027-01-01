import { sanitizeLetterBody } from './letterGenerator';

const LOGO_PATH = '/banks/awash-bank.png';
const STAMP_PATH = '/banks/stamp.PNG';

// True A4 dimensions at 96 DPI for crisp, unclipped PNG capture
const A4_WIDTH_PX = 794;
const A4_HEIGHT_PX = 1123;

export function deriveConceptualSubject(rawSubject = '', bodyText = '', language = 'English') {
  const source = String(rawSubject || bodyText || '')
    .replace(/\s+/g, ' ')
    .trim();
  if (!source) return '';

  const lower = source.toLowerCase();

  if (language === 'English') {
    if (lower.includes('delegate') || (lower.includes('out of office') && lower.includes('acting'))) {
      return 'Acting Delegation During Branch Absence';
    }
    if (lower.includes('out of office') || lower.includes('leave') || lower.includes('absence')) {
      return 'Notification of Temporary Absence';
    }
    if (lower.includes('mortgage') || lower.includes('loan')) {
      return 'Request for Mortgage Loan Follow-Up';
    }
    if (lower.includes('security') || lower.includes('insecurity')) {
      return 'Community Security Update';
    }
    if (lower.includes('deposit') || lower.includes('mobilization')) {
      return 'Deposit Mobilization Update';
    }
  }

  // Strip leading filler clauses and cap at ~7 words for a clean conceptual title
  const cleaned = source
    .replace(/^(?:informing\s+(?:as|that)|we\s+write\s+to\s+(?:inform|request)|request\s+for|regarding)\s+/i, '')
    .replace(/[.!?]+$/, '')
    .trim();

  const words = cleaned.split(/\s+/).filter(Boolean);
  if (words.length <= 7) {
    return words.map((w, i) => (i === 0 ? w.charAt(0).toUpperCase() + w.slice(1) : w)).join(' ');
  }

  const stopWords = new Set([
    'a', 'an', 'the', 'and', 'or', 'for', 'to', 'of', 'in', 'on', 'at', 'as', 'is', 'are',
    'i', 'we', 'my', 'our', 'until', 'back', 'starting', 'tomorrow', 'purposes',
  ]);
  const keyWords = words.filter((w) => !stopWords.has(w.toLowerCase())).slice(0, 6);
  const picked = keyWords.length >= 3 ? keyWords : words.slice(0, 6);
  return picked
    .map((w, i) => (i === 0 ? w.charAt(0).toUpperCase() + w.slice(1) : w))
    .join(' ');
}

export async function fetchAssetDataUrl(path) {
  try {
    const res = await fetch(path, { cache: 'force-cache' });
    if (!res.ok) return null;
    const blob = await res.blob();
    return await new Promise((resolve) => {
      const reader = new FileReader();
      reader.onloadend = () =>
        resolve(typeof reader.result === 'string' ? reader.result : null);
      reader.onerror = () => resolve(null);
      reader.readAsDataURL(blob);
    });
  } catch {
    return null;
  }
}

function escapeHtml(value = '') {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/**
 * Renders a dedicated, unclipped A4 DOM node with pre-inlined base64 assets
 * so html-to-image always captures the logo, stamp, margins, and footer.
 */
export async function exportLetterToA4Png({
  refNo = '',
  dateStr = '',
  docType = 'Official Letter to Branch',
  recipientName = '',
  recipientAddress = '',
  subject = '',
  bodyText = '',
  senderName = '',
  senderTitle = '',
  senderBranch = '',
  footerText = 'South Region · Awash Bank s.c · Arsi Negele · Tel: 0916820186 · Email: hussienh@awashbank.com · Addis Hawassa Road',
  filename = 'awash-bank-letter-A4.png',
}) {
  const origin = typeof window !== 'undefined' ? window.location.origin : '';
  const logoData = (await fetchAssetDataUrl(LOGO_PATH)) || `${origin}${LOGO_PATH}`;
  const stampData = (await fetchAssetDataUrl(STAMP_PATH)) || `${origin}${STAMP_PATH}`;
  const cleanBody = sanitizeLetterBody(bodyText);

  const isMemo = docType === 'Inter Office Memo';
  const paragraphs = cleanBody
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean)
    .map(
      (p) =>
        `<p style="margin:0 0 14px 0;text-align:justify;line-height:1.58;">${escapeHtml(p).replace(/\n/g, '<br/>')}</p>`
    )
    .join('');

  const recipientHtml = isMemo
    ? `<div style="margin-bottom:18px;font-size:15px;line-height:1.45;">
         <div><strong>TO:</strong> ${escapeHtml(recipientName || 'Concerned Staff')}</div>
         <div><strong>FROM:</strong> ${escapeHtml(senderName)} (${escapeHtml(senderTitle)})</div>
       </div>`
    : `<div style="margin-bottom:18px;font-size:15px;line-height:1.4;">
         <div style="font-weight:700;">${escapeHtml(recipientName || 'Concerned Official')}</div>
         ${recipientAddress ? `<div>${escapeHtml(recipientAddress)}</div>` : ''}
       </div>`;

  const host = document.createElement('div');
  host.style.position = 'fixed';
  host.style.left = '-10000px';
  host.style.top = '0';
  host.style.width = `${A4_WIDTH_PX}px`;
  host.style.height = `${A4_HEIGHT_PX}px`;
  host.style.background = '#ffffff';
  host.style.zIndex = '-1';

  host.innerHTML = `
    <div style="width:${A4_WIDTH_PX}px;min-height:${A4_HEIGHT_PX}px;padding:56px 82px 48px 82px;box-sizing:border-box;display:flex;flex-direction:column;justify-content:space-between;background:#ffffff;color:#111827;font-family:'Times New Roman',Georgia,serif;">
      <div>
        <div style="display:flex;flex-direction:column;align-items:flex-end;margin-bottom:26px;">
          <img src="${escapeHtml(logoData)}" alt="Awash Bank" style="height:82px;width:auto;object-fit:contain;display:block;" />
          <div style="margin-top:8px;text-align:right;font-size:14px;line-height:1.55;">
            <div><strong>Ref. No.:</strong> <span style="text-decoration:underline;text-underline-offset:3px;">${escapeHtml(refNo || '—')}</span></div>
            <div><strong>Date:</strong> <span style="text-decoration:underline;text-underline-offset:3px;">${escapeHtml(dateStr || '—')}</span></div>
          </div>
        </div>
        ${recipientHtml}
        ${subject ? `<div style="margin-bottom:18px;font-size:15px;font-weight:700;text-decoration:underline;text-underline-offset:3px;">Subject: ${escapeHtml(subject)}</div>` : ''}
        <div style="font-size:15px;line-height:1.58;">${paragraphs}</div>
        <div style="margin-top:26px;font-size:15px;line-height:1.42;">
          <div>Sincerely,</div>
          <div style="margin:6px 0;height:78px;display:flex;align-items:center;">
            <img src="${escapeHtml(stampData)}" alt="Stamp and Signature" style="height:74px;width:auto;object-fit:contain;display:block;" />
          </div>
          <div style="font-weight:700;">${escapeHtml(senderName)}</div>
          <div>${escapeHtml(senderTitle)}</div>
          <div>${escapeHtml(senderBranch)}</div>
        </div>
      </div>
      <div style="margin-top:28px;border-top:1px solid #9ca3af;padding-top:8px;text-align:center;font-size:11px;color:#374151;">
        ${escapeHtml(footerText)}
      </div>
    </div>
  `;

  document.body.appendChild(host);

  try {
    const imgs = Array.from(host.querySelectorAll('img'));
    await Promise.all(
      imgs.map(async (img) => {
        if (!img.complete) {
          await new Promise((resolve) => {
            img.addEventListener('load', resolve, { once: true });
            img.addEventListener('error', resolve, { once: true });
          });
        }
        if (img.decode) await img.decode().catch(() => {});
      })
    );

    const { toPng } = await import('html-to-image');
    const dataUrl = await toPng(host.firstElementChild, {
      cacheBust: true,
      pixelRatio: 2,
      backgroundColor: '#ffffff',
      width: A4_WIDTH_PX,
      height: A4_HEIGHT_PX,
    });

    const link = document.createElement('a');
    link.download = filename;
    link.href = dataUrl;
    link.click();
  } finally {
    host.remove();
  }
}

export async function exportElementToPng(element, filename = 'awash-bank-letter.png') {
  if (!element) throw new Error('Preview element not found.');
  const { toPng } = await import('html-to-image');
  const dataUrl = await toPng(element, {
    cacheBust: true,
    pixelRatio: 2,
    backgroundColor: '#ffffff',
  });
  const link = document.createElement('a');
  link.download = filename;
  link.href = dataUrl;
  link.click();
}

export async function exportLetterToWord({
  title = 'Awash Bank Letter',
  refNo = '',
  dateStr = '',
  docType = 'Official Letter to Branch',
  recipientName = '',
  recipientAddress = '',
  subject = '',
  bodyText = '',
  senderName = '',
  senderTitle = '',
  senderBranch = '',
  footerText = 'South Region · Awash Bank s.c · Arsi Negele · Tel: 0916820186 · Email: hussienh@awashbank.com · Addis Hawassa Road',
  filename = 'awash-bank-letter.doc',
}) {
  const origin = typeof window !== 'undefined' ? window.location.origin : '';
  const logoData = (await fetchAssetDataUrl(LOGO_PATH)) || `${origin}${LOGO_PATH}`;
  const stampData = (await fetchAssetDataUrl(STAMP_PATH)) || `${origin}${STAMP_PATH}`;

  const cleanBody = sanitizeLetterBody(bodyText);
  const paragraphs = cleanBody
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean)
    .map(
      (p) =>
        `<p style="margin:0 0 10.5pt 0;line-height:1.55;text-align:justify;">${escapeHtml(p).replace(/\n/g, '<br/>')}</p>`
    )
    .join('');

  const recipientBlock =
    docType === 'Inter Office Memo'
      ? `<div class="recipient"><div><strong>TO:</strong> ${escapeHtml(recipientName || 'Concerned Staff')}</div><div><strong>FROM:</strong> ${escapeHtml(senderName)} (${escapeHtml(senderTitle)})</div></div>`
      : `<div class="recipient"><div style="font-weight:700;">${escapeHtml(recipientName || 'Concerned Official')}</div>${recipientAddress ? `<div>${escapeHtml(recipientAddress)}</div>` : ''}</div>`;

  const html = `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8" />
<title>${escapeHtml(title)}</title>
<style>
  @page { size: A4; margin: 16mm 22mm 16mm 22mm; }
  body { font-family: "Times New Roman", Georgia, serif; color: #111827; font-size: 11pt; margin: 0; }
  .header-table { width: 100%; border-collapse: collapse; margin-bottom: 16pt; }
  .logo-img { height: 58pt; width: auto; }
  .meta { margin-top: 6pt; font-size: 10pt; line-height: 1.45; }
  .recipient { margin-bottom: 12pt; line-height: 1.35; }
  .subject { margin: 0 0 12pt 0; font-weight: 700; text-decoration: underline; text-underline-offset: 3px; }
  .signoff { margin-top: 18pt; line-height: 1.35; }
  .stamp-img { height: 54pt; width: auto; margin: 4pt 0; }
  .footer { margin-top: 28pt; padding-top: 6pt; border-top: 0.75pt solid #6b7280; text-align: center; font-size: 8.5pt; color: #374151; }
</style>
</head>
<body>
  <table class="header-table">
    <tr>
      <td align="right" valign="top">
        <img src="${escapeHtml(logoData)}" alt="Awash Bank" class="logo-img" />
        <div class="meta">
          <div><strong>Ref. No.:</strong> <u>${escapeHtml(refNo)}</u></div>
          <div><strong>Date:</strong> <u>${escapeHtml(dateStr)}</u></div>
        </div>
      </td>
    </tr>
  </table>
  ${recipientBlock}
  ${subject ? `<div class="subject">Subject: ${escapeHtml(subject)}</div>` : ''}
  ${paragraphs}
  <div class="signoff">
    <div>Sincerely,</div>
    <img src="${escapeHtml(stampData)}" alt="Stamp and Signature" class="stamp-img" />
    <div style="font-weight:700;">${escapeHtml(senderName)}</div>
    <div>${escapeHtml(senderTitle)}</div>
    <div>${escapeHtml(senderBranch)}</div>
  </div>
  <div class="footer">${escapeHtml(footerText)}</div>
</body>
</html>`;

  const blob = new Blob(['\ufeff', html], { type: 'application/msword;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
