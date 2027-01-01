import { sanitizeLetterBody } from './letterGenerator';

const LOGO_PATH = '/banks/awash-bank.png';
const STAMP_PATH = '/banks/stamp.PNG';

const A4_WIDTH_PX = 794;
const A4_HEIGHT_PX = 1123;

export function buildProfileFooter(user = {}) {
  if (!user || typeof user !== 'object') {
    return 'South Region · Awash Bank s.c · Arsi Negele · Tel: 0916820186 · Email: hussienh@awashbank.com · Addis Hawassa Road';
  }
  if (user.letterFooter && String(user.letterFooter).trim()) {
    return String(user.letterFooter).trim();
  }

  const parts = [];
  const region = user.region || user.zone || 'South Region';
  const bankName = user.bankName || 'Awash Bank s.c';
  const branch = user.branch || user.branchName;
  const phone = user.phone || user.mobile || user.tel;
  const email = user.email;
  const address = user.address || user.street || user.location;

  if (region) parts.push(region);
  if (bankName) parts.push(bankName);
  if (branch) parts.push(branch);
  if (phone) parts.push(`Tel: ${phone}`);
  if (email) parts.push(`Email: ${email}`);
  if (address) parts.push(address);

  return parts.length
    ? parts.join(' · ')
    : 'South Region · Awash Bank s.c · Arsi Negele · Tel: 0916820186 · Email: hussienh@awashbank.com · Addis Hawassa Road';
}

export function deriveConceptualSubject(rawSubject = '', bodyText = '', language = 'English') {
  const combined = `${rawSubject || ''} ${bodyText || ''}`.replace(/\s+/g, ' ').trim();
  if (!combined) return '';

  const lower = combined.toLowerCase();

  // Extract optional delegated person name for crisp banking subjects
  const delegateMatch = combined.match(
    /\b(?:delegate|delegating|acting\s+for)\s+((?:ato|w\/ro|wozero|obbo|aadde|dr\.?|mr\.?|ms\.?)\s+[a-z]+(?:\s+[a-z]+){0,2})/i
  );
  const delegateName = delegateMatch
    ? delegateMatch[1]
        .split(/\s+/)
        .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
        .join(' ')
    : '';

  if (language === 'Amharic') {
    if (lower.includes('delegate') || lower.includes('ውክልና') || lower.includes('ተወካይ')) {
      return delegateName ? `የጊዜያዊ ውክልና ማሳወቂያ (${delegateName})` : 'የጊዜያዊ ውክልና ማሳወቂያ';
    }
    if (lower.includes('leave') || lower.includes('absence') || lower.includes('ፈቃድ')) {
      return 'ከቢሮ ለጊዜው ስለመវጣት ማሳወቂያ';
    }
    if (lower.includes('loan') || lower.includes('mortgage') || lower.includes('ብድር')) {
      return 'የብድር ጥያቄ እና ክትትል';
    }
    if (lower.includes('security') || lower.includes('ደህንነት')) {
      return 'የአካባቢ ደህንነት ሁኔታ ማሳወቂያ';
    }
  }

  if (language === 'Afaan Oromo') {
    if (lower.includes('delegate') || lower.includes('bakka bu')) {
      return delegateName ? `Beeksisa Bakka Bu'ummaa Yeroo (${delegateName})` : `Beeksisa Bakka Bu'ummaa Yeroo`;
    }
    if (lower.includes('loan') || lower.includes('mortgage') || lower.includes('liqii')) {
      return 'Gaaffii fi Hordoffii Liqii';
    }
    if (lower.includes('security') || lower.includes('nageenya')) {
      return 'Haala Nageenya Naannoo Ilaalchisee';
    }
  }

  // English conceptual mapping
  if (lower.includes('delegate') || lower.includes('delegating') || lower.includes('acting')) {
    return delegateName
      ? `Acting Delegation Notice (${delegateName})`
      : 'Acting Delegation During Branch Absence';
  }
  if (lower.includes('out of office') || lower.includes('leave') || lower.includes('absence')) {
    return 'Notification of Temporary Absence';
  }
  if (lower.includes('mortgage')) {
    return 'Request for Mortgage Loan Follow-Up';
  }
  if (lower.includes('loan') || lower.includes('credit')) {
    return 'Credit Facility Review Request';
  }
  if (lower.includes('security') || lower.includes('insecurity')) {
    return 'Community Security Status Update';
  }
  if (lower.includes('deposit') || lower.includes('mobilization')) {
    return 'Deposit Mobilization Progress Update';
  }
  if (lower.includes('audit') || lower.includes('compliance')) {
    return 'Compliance & Audit Follow-Up';
  }

  // Generic short conceptual fallback (no filler clauses, 4-6 capitalized words)
  const stripped = (rawSubject || combined)
    .replace(
      /^(?:informing\s+(?:as|that)|we\s+write\s+to\s+(?:inform|request)|request\s+for|regarding|subject\s*:)\s+/i,
      ''
    )
    .replace(/\b(?:starting\s+tomorrow|until\s+i\s+return.*|for\s+bank\s+business\s+purposes)\b/gi, '')
    .replace(/[.!?]+$/, '')
    .trim();

  const stop = new Set([
    'a', 'an', 'the', 'and', 'or', 'for', 'to', 'of', 'in', 'on', 'at', 'as', 'is', 'are',
    'i', 'we', 'my', 'our', 'from', 'with', 'that', 'this',
  ]);
  const words = stripped.split(/\s+/).filter(Boolean);
  const filtered = words.filter((w) => !stop.has(w.toLowerCase()));
  const chosen = (filtered.length >= 3 ? filtered : words).slice(0, 6);

  return chosen
    .map((w, idx) =>
      idx === 0 || w.length > 3 ? w.charAt(0).toUpperCase() + w.slice(1) : w.toLowerCase()
    )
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

/**
 * Converts near-white pixels in a stamp/signature image to alpha=0
 * so exports have a true transparent overlay without relying on CSS blend modes.
 */
async function removeWhiteBackgroundToDataUrl(pathOrDataUrl, threshold = 235) {
  if (!pathOrDataUrl) return null;
  try {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    await new Promise((resolve, reject) => {
      img.onload = resolve;
      img.onerror = reject;
      img.src = pathOrDataUrl;
    });

    const canvas = document.createElement('canvas');
    canvas.width = img.naturalWidth || img.width;
    canvas.height = img.naturalHeight || img.height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return pathOrDataUrl;

    ctx.drawImage(img, 0, 0);
    const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const data = imageData.data;

    for (let i = 0; i < data.length; i += 4) {
      const r = data[i];
      const g = data[i + 1];
      const b = data[i + 2];
      if (r >= threshold && g >= threshold && b >= threshold) {
        data[i + 3] = 0;
      }
    }

    ctx.putImageData(imageData, 0, 0);
    return canvas.toDataURL('image/png');
  } catch {
    return pathOrDataUrl;
  }
}

function escapeHtml(value = '') {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function dataUrlToBlob(dataUrl) {
  const [header, base64] = dataUrl.split(',');
  const mime = (header.match(/data:([^;]+)/) || [])[1] || 'image/png';
  const binary = atob(base64);
  const len = binary.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) bytes[i] = binary.charCodeAt(i);
  return new Blob([bytes], { type: mime });
}

async function renderA4PngDataUrl({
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
  footerText = '',
}) {
  const origin = typeof window !== 'undefined' ? window.location.origin : '';
  const logoRaw = (await fetchAssetDataUrl(LOGO_PATH)) || `${origin}${LOGO_PATH}`;
  const stampRaw = (await fetchAssetDataUrl(STAMP_PATH)) || `${origin}${STAMP_PATH}`;
  const stampTransparent = await removeWhiteBackgroundToDataUrl(stampRaw);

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

  const subjectHtml = subject
    ? `<div style="margin-bottom:18px;font-size:15px;font-weight:700;">Subject: <span style="text-decoration:underline;text-underline-offset:3px;">${escapeHtml(subject)}</span></div>`
    : '';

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
          <img src="${escapeHtml(logoRaw)}" alt="Awash Bank" style="height:82px;width:auto;object-fit:contain;display:block;" />
          <div style="margin-top:8px;text-align:right;font-size:14px;line-height:1.55;">
            <div><strong>Ref. No.:</strong> <span style="text-decoration:underline;text-underline-offset:3px;">${escapeHtml(refNo || '—')}</span></div>
            <div><strong>Date:</strong> <span style="text-decoration:underline;text-underline-offset:3px;">${escapeHtml(dateStr || '—')}</span></div>
          </div>
        </div>
        ${recipientHtml}
        ${subjectHtml}
        <div style="font-size:15px;line-height:1.58;">${paragraphs}</div>
        <div style="margin-top:24px;font-size:15px;line-height:1.42;">
          <div>Sincerely,</div>
          <div style="margin:4px 0;height:78px;display:flex;align-items:center;">
            <img src="${escapeHtml(stampTransparent || stampRaw)}" alt="Stamp and Signature" style="height:74px;width:auto;object-fit:contain;display:block;" />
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
    return await toPng(host.firstElementChild, {
      cacheBust: true,
      pixelRatio: 2,
      backgroundColor: '#ffffff',
      width: A4_WIDTH_PX,
      height: A4_HEIGHT_PX,
    });
  } finally {
    host.remove();
  }
}

export async function exportLetterToA4Png(params) {
  const filename = params.filename || 'awash-bank-letter-A4.png';
  const dataUrl = await renderA4PngDataUrl(params);
  const link = document.createElement('a');
  link.download = filename;
  link.href = dataUrl;
  link.click();
  return dataUrl;
}

/**
 * Triggers native mobile share sheet (Save to Photos / Gallery on iOS & Android)
 * with automatic PNG download fallback.
 */
export async function shareOrSaveA4ToGallery(params) {
  const filename = params.filename || 'awash-bank-letter-A4.png';
  const dataUrl = await renderA4PngDataUrl(params);
  const blob = dataUrlToBlob(dataUrl);
  const file = new File([blob], filename, { type: 'image/png' });

  if (
    typeof navigator !== 'undefined' &&
    typeof navigator.share === 'function' &&
    navigator.canShare?.({ files: [file] })
  ) {
    await navigator.share({
      title: filename,
      files: [file],
    });
    return 'shared';
  }

  const link = document.createElement('a');
  link.download = filename;
  link.href = dataUrl;
  link.click();
  return 'downloaded';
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
  footerText = '',
  filename = 'awash-bank-letter.doc',
}) {
  const origin = typeof window !== 'undefined' ? window.location.origin : '';
  const logoData = (await fetchAssetDataUrl(LOGO_PATH)) || `${origin}${LOGO_PATH}`;
  const stampRaw = (await fetchAssetDataUrl(STAMP_PATH)) || `${origin}${STAMP_PATH}`;
  const stampData = (await removeWhiteBackgroundToDataUrl(stampRaw)) || stampRaw;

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
  .subject { margin: 0 0 12pt 0; font-weight: 700; }
  .subject u { text-decoration: underline; text-underline-offset: 3px; }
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
  ${subject ? `<div class="subject">Subject: <u>${escapeHtml(subject)}</u></div>` : ''}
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
