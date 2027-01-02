import { sanitizeLetterBody } from './letterGenerator';

const LOGO_CANDIDATES = [
  '/banks/awash-bank.png',
  '/banks/awash-bank.PNG',
  '/banks/awash_bank.png',
];

const STAMP_CANDIDATES = [
  '/banks/stamp.PNG',
  '/banks/stamp.png',
  '/banks/awash-stamp.png',
];

const A4_WIDTH_PX = 794;
const A4_HEIGHT_PX = 1123;

const LOGO_MAX_W_PX = 195;
const LOGO_MAX_H_PX = 64;
const LOGO_WORD_PT = 45;

export function resolveSenderProfile(user = {}) {
  if (!user || typeof user !== 'object') {
    return { senderName: '', senderTitle: '', senderBranch: '' };
  }

  const senderName = String(
    user.fullName || user.name || user.displayName || ''
  ).trim();

  // Prefer explicit position/title fields; if clearTitle is set, never fall back
  const rawTitle = user.clearTitle
    ? ''
    : user.position ?? user.roleTitle ?? user.jobTitle ?? user.title ?? '';
  const senderTitle = String(rawTitle || '').trim();

  const senderBranch = String(
    user.branch || user.branchName || user.unit || user.department || ''
  ).trim();

  return { senderName, senderTitle, senderBranch };
}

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
  const branch = user.branch || user.branchName || user.unit;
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

function extractScopeLabel(combined = '') {
  const areaMatch = combined.match(/\b([A-Z][a-z]+(?:\s+[A-Z][a-z]+)?\s+Area)\b/);
  if (areaMatch) return areaMatch[1].trim();

  const branchMatch = combined.match(/\b([A-Z][a-z]+(?:\s+[A-Z][a-z]+)?\s+Branch)\b/);
  if (branchMatch) return branchMatch[1].trim();

  const regionMatch = combined.match(/\b((?:South|North|East|West|Central|Addis)\s+Region)\b/i);
  if (regionMatch) return regionMatch[1].replace(/\b\w/g, (c) => c.toUpperCase());

  return '';
}

function extractLeaveDuration(text = '') {
  const wordNumMap = {
    one: '1',
    two: '2',
    three: '3',
    four: '4',
    five: '5',
    six: '6',
    seven: '7',
    eight: '8',
    nine: '9',
    ten: '10',
    fifteen: '15',
    twenty: '20',
    thirty: '30',
  };

  const parenMatch = text.match(/\b([a-z]+)\s*\((\d+)\)\s*days?\b/i);
  if (parenMatch) {
    const n = parenMatch[2];
    const words = parenMatch[1].charAt(0).toUpperCase() + parenMatch[1].slice(1).toLowerCase();
    return `${words} (${n}) Days'`;
  }

  const numMatch = text.match(/\b(\d+)\s*(?:-\s*)?days?\b/i);
  if (numMatch) return `${numMatch[1]}-Day`;

  const wordMatch = text.match(
    /\b(one|two|three|four|five|six|seven|eight|nine|ten|fifteen|twenty|thirty)\s+days?\b/i
  );
  if (wordMatch) {
    const key = wordMatch[1].toLowerCase();
    return `${wordMatch[1].charAt(0).toUpperCase() + key.slice(1)} (${wordNumMap[key]}) Days'`;
  }

  return '';
}

export function deriveConceptualSubject(rawSubject = '', bodyText = '', language = 'English') {
  const promptText = String(rawSubject || '').replace(/\s+/g, ' ').trim();
  const bodyClean = String(bodyText || '').replace(/\s+/g, ' ').trim();
  const primary = promptText || bodyClean;
  if (!primary) return '';

  const combined = `${promptText} ${bodyClean}`.trim();
  const lowerPrimary = primary.toLowerCase();
  const lowerCombined = combined.toLowerCase();
  const scope = extractScopeLabel(combined);
  const withScope = (base) => (scope ? `${base} — ${scope}` : base);

  const isLeave = /\b(leave|vacation|time off|ፈቃድ|boqonnaa)\b/i.test(lowerCombined);
  const isRequest = /\b(request|approval|approve|grant|permission|apply)\b/i.test(lowerCombined);
  const hasHandover = /\b(handover|continuity|delegate|acting|cover)\b/i.test(lowerCombined);
  const duration = extractLeaveDuration(combined);

  if (language === 'Amharic') {
    if (isLeave) {
      const durPrefix = duration ? `የ${duration.replace(/\s*\(.*?\)\s*Days'/, '')} ቀን ` : '';
      return isRequest
        ? `${durPrefix}የፈቃድ ጥያቄ እና የስራ ርክክብ`
        : `${durPrefix}የፈቃድ ማሳወቂያ እና የስራ ርክክብ`;
    }
  }

  if (language === 'Afaan Oromo') {
    if (isLeave) {
      return isRequest
        ? 'Gaaffii Hayyama Boqonnaa fi Dabarsa Hojii'
        : 'Beeksisa Boqonnaa fi Dabarsa Hojii';
    }
  }

  if (isLeave) {
    const core = isRequest
      ? `Request for ${duration || 'Leave'} Approval`
      : `Notice of ${duration || 'Temporary'} Leave`;
    return withScope(hasHandover ? `${core} & Handover Arrangements` : core);
  }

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
    if (lowerCombined.includes('delegate') || lowerCombined.includes('ውክልና') || lowerCombined.includes('ተወካይ')) {
      return delegateName ? `የጊዜያዊ ውክልና ማሳወቂያ (${delegateName})` : 'የጊዜያዊ ውክልና ማሳወቂያ';
    }
    if (lowerCombined.includes('discrepanc') || lowerCombined.includes('justification') || lowerCombined.includes('audit')) {
      return 'የልዩነት ማብራሪያ እና የማስተካከያ እርምጃ ሪፖርት';
    }
    if (lowerCombined.includes('leave') || lowerCombined.includes('absence') || lowerCombined.includes('ፈቃድ')) {
      return 'ከቢሮ ለጊዜው ስለመውጣት ማሳወቂያ';
    }
    if (lowerCombined.includes('loan') || lowerCombined.includes('mortgage') || lowerCombined.includes('ብድር')) {
      return 'የብድር ጥያቄ እና ክትትል';
    }
    if (lowerCombined.includes('security') || lowerCombined.includes('ደህንነት')) {
      return 'የአካባቢ ደህንነት ሁኔታ ማሳወቂያ';
    }
  }

  if (language === 'Afaan Oromo') {
    if (lowerCombined.includes('delegate') || lowerCombined.includes('bakka bu')) {
      return delegateName
        ? `Beeksisa Bakka Bu'ummaa Yeroo (${delegateName})`
        : "Beeksisa Bakka Bu'ummaa Yeroo";
    }
    if (lowerCombined.includes('discrepanc') || lowerCombined.includes('justification') || lowerCombined.includes('audit')) {
      return 'Ibsa Garaagarummaa fi Karoora Sirreeffamaa';
    }
    if (lowerCombined.includes('loan') || lowerCombined.includes('mortgage') || lowerCombined.includes('liqii')) {
      return 'Gaaffii fi Hordoffii Liqii';
    }
    if (lowerCombined.includes('security') || lowerCombined.includes('nageenya')) {
      return 'Haala Nageenya Naannoo Ilaalchisee';
    }
  }

  if (lowerCombined.includes('delegate') || lowerCombined.includes('delegating') || lowerCombined.includes('acting')) {
    const base = delegateName
      ? `Temporary Acting Delegation Notice (${delegateName})`
      : 'Temporary Acting Delegation Notice';
    return withScope(base);
  }

  if (
    lowerCombined.includes('discrepanc') ||
    lowerCombined.includes('justification') ||
    (lowerCombined.includes('audit') && lowerCombined.includes('corrective'))
  ) {
    return withScope('Formal Justification & Corrective Action Plan for Discrepancies');
  }

  if (lowerCombined.includes('out of office') || lowerCombined.includes('absence')) {
    return withScope(
      hasHandover
        ? 'Request for Temporary Absence & Continuity Plan'
        : 'Formal Notice of Temporary Absence'
    );
  }
  if (lowerCombined.includes('mortgage')) {
    return withScope('Mortgage Loan Follow-Up & Approval Request');
  }
  if (lowerCombined.includes('loan') || lowerCombined.includes('credit')) {
    return withScope('Credit Facility Review & Action Request');
  }
  if (lowerCombined.includes('security') || lowerCombined.includes('insecurity')) {
    return withScope('Urgent Security Assessment & Mitigation Update');
  }
  if (lowerCombined.includes('deposit') || lowerCombined.includes('mobilization')) {
    return withScope('Deposit Mobilization Performance & Target Update');
  }
  if (lowerCombined.includes('audit') || lowerCombined.includes('compliance')) {
    return withScope('Audit Findings Response & Compliance Action Update');
  }

  const stripped = primary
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
  const chosen = (filtered.length >= 3 ? filtered : words).slice(0, 7);

  const headline = chosen
    .map((w, idx) =>
      idx === 0 || w.length > 3 ? w.charAt(0).toUpperCase() + w.slice(1) : w.toLowerCase()
    )
    .join(' ');

  if (lowerPrimary.includes('request') && !headline.toLowerCase().startsWith('request')) {
    return withScope(`Request for ${headline}`);
  }

  return scope && !headline.toLowerCase().includes(scope.toLowerCase())
    ? `${headline} — ${scope}`
    : headline;
}

async function loadImageElement(src) {
  if (!src) return null;
  const img = new Image();
  img.crossOrigin = 'anonymous';
  try {
    await new Promise((resolve, reject) => {
      img.onload = resolve;
      img.onerror = reject;
      img.src = src;
    });
    if (img.decode) await img.decode().catch(() => {});
    return img.naturalWidth > 0 ? img : null;
  } catch {
    return null;
  }
}

function blobToDataUrl(blob) {
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onloadend = () =>
      resolve(typeof reader.result === 'string' ? reader.result : null);
    reader.onerror = () => resolve(null);
    reader.readAsDataURL(blob);
  });
}

async function loadAssetAsDataUrl(candidates = []) {
  for (const rawPath of candidates) {
    const urls = [rawPath];
    if (typeof window !== 'undefined' && rawPath.startsWith('/')) {
      urls.push(`${window.location.origin}${rawPath}`);
    }

    for (const url of urls) {
      try {
        const res = await fetch(url, { cache: 'force-cache', credentials: 'same-origin' });
        if (res.ok) {
          const blob = await res.blob();
          if (blob.size > 0) {
            const dataUrl = await blobToDataUrl(blob);
            if (dataUrl && dataUrl.startsWith('data:image/')) {
              const check = await loadImageElement(dataUrl);
              if (check) return dataUrl;
            }
          }
        }
      } catch {
        // Try next candidate
      }

      const img = await loadImageElement(url);
      if (img) return url;
    }
  }
  return null;
}

async function removeWhiteBackgroundToDataUrl(src, threshold = 235) {
  const img = await loadImageElement(src);
  if (!img) return src || null;

  try {
    const canvas = document.createElement('canvas');
    canvas.width = img.naturalWidth;
    canvas.height = img.naturalHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) return src;

    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, 0, 0);
    const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const data = imageData.data;

    for (let i = 0; i < data.length; i += 4) {
      if (data[i] >= threshold && data[i + 1] >= threshold && data[i + 2] >= threshold) {
        data[i + 3] = 0;
      }
    }

    ctx.putImageData(imageData, 0, 0);
    return canvas.toDataURL('image/png');
  } catch {
    return src;
  }
}

async function resolveBrandAssets({ includeStamp = true } = {}) {
  const logoData = await loadAssetAsDataUrl(LOGO_CANDIDATES);
  if (!includeStamp) {
    return { logoData, stampData: null };
  }
  const stampRaw = await loadAssetAsDataUrl(STAMP_CANDIDATES);
  const stampData = stampRaw ? await removeWhiteBackgroundToDataUrl(stampRaw) : null;
  return { logoData, stampData: stampData || stampRaw };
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
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return new Blob([bytes], { type: mime });
}

function drawFittedImage(ctx, img, x, y, maxW, maxH, alignRight = false) {
  if (!img || !img.naturalWidth || !img.naturalHeight) return;
  const ratio = Math.min(maxW / img.naturalWidth, maxH / img.naturalHeight);
  const w = img.naturalWidth * ratio;
  const h = img.naturalHeight * ratio;
  const drawX = alignRight ? x + (maxW - w) : x;
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, drawX, y, w, h);
}

function isCanvasMostlyBlank(ctx, w, h) {
  try {
    const sample = ctx.getImageData(0, 0, Math.min(w, 200), Math.min(h, 200)).data;
    for (let i = 0; i < sample.length; i += 16) {
      if (sample[i] < 245 || sample[i + 1] < 245 || sample[i + 2] < 245) {
        return false;
      }
    }
    return true;
  } catch {
    return false;
  }
}

async function renderDirectCanvasFallback(params, logoData, stampData) {
  const includeStamp = params.includeStamp !== false;
  const scale = 2;
  const canvas = document.createElement('canvas');
  canvas.width = A4_WIDTH_PX * scale;
  canvas.height = A4_HEIGHT_PX * scale;
  const ctx = canvas.getContext('2d');
  ctx.scale(scale, scale);

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, A4_WIDTH_PX, A4_HEIGHT_PX);

  const padX = 82;
  const padTop = 56;
  const contentW = A4_WIDTH_PX - padX * 2;
  let y = padTop;

  const logoImg = await loadImageElement(logoData);
  const stampImg = includeStamp ? await loadImageElement(stampData) : null;

  if (logoImg) {
    drawFittedImage(ctx, logoImg, A4_WIDTH_PX - padX - LOGO_MAX_W_PX, y, LOGO_MAX_W_PX, LOGO_MAX_H_PX, true);
    y += LOGO_MAX_H_PX + 14;
  }

  ctx.fillStyle = '#111827';
  ctx.textAlign = 'right';

  const drawRightMeta = (label, value) => {
    const valText = value || '—';
    const xRight = A4_WIDTH_PX - padX;
    ctx.font = '14px "Times New Roman", Georgia, serif';
    const valW = ctx.measureText(valText).width;
    ctx.font = 'bold 14px "Times New Roman", Georgia, serif';
    ctx.fillText(label, xRight - valW - 6, y);
    ctx.font = '14px "Times New Roman", Georgia, serif';
    ctx.fillText(valText, xRight, y);
    ctx.beginPath();
    ctx.moveTo(xRight - valW, y + 3);
    ctx.lineTo(xRight, y + 3);
    ctx.strokeStyle = '#111827';
    ctx.lineWidth = 1;
    ctx.stroke();
    y += 22;
  };

  drawRightMeta('Ref. No.:', params.refNo);
  drawRightMeta('Date:', params.dateStr);
  y += 12;

  ctx.textAlign = 'left';
  const isMemo = params.docType === 'Inter Office Memo';
  if (isMemo) {
    ctx.font = 'bold 15px "Times New Roman", Georgia, serif';
    ctx.fillText(`TO: ${params.recipientName || 'Concerned Staff'}`, padX, y);
    y += 22;
    ctx.fillText(
      `FROM: ${params.senderName}${params.senderTitle ? ` (${params.senderTitle})` : ''}`,
      padX,
      y
    );
    y += 28;
  } else {
    ctx.font = 'bold 15px "Times New Roman", Georgia, serif';
    ctx.fillText(params.recipientName || 'Concerned Official', padX, y);
    y += 20;
    if (params.recipientAddress) {
      ctx.font = '15px "Times New Roman", Georgia, serif';
      ctx.fillText(params.recipientAddress, padX, y);
      y += 24;
    }
  }

  if (params.subject) {
    ctx.font = 'bold 15px "Times New Roman", Georgia, serif';
    const prefix = 'Subject: ';
    ctx.fillText(prefix, padX, y);
    const prefixW = ctx.measureText(prefix).width;
    ctx.fillText(params.subject, padX + prefixW, y);
    const subjW = ctx.measureText(params.subject).width;
    ctx.beginPath();
    ctx.moveTo(padX + prefixW, y + 3);
    ctx.lineTo(padX + prefixW + subjW, y + 3);
    ctx.strokeStyle = '#111827';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    y += 30;
  }

  const cleanBody = sanitizeLetterBody(params.bodyText);
  const paras = cleanBody.split(/\n{2,}/).filter(Boolean);
  ctx.font = '15px "Times New Roman", Georgia, serif';

  for (const para of paras) {
    const words = para.split(/\s+/);
    let line = '';
    for (const word of words) {
      const test = line ? `${line} ${word}` : word;
      if (ctx.measureText(test).width > contentW && line) {
        ctx.fillText(line, padX, y);
        y += 24;
        line = word;
      } else {
        line = test;
      }
    }
    if (line) {
      ctx.fillText(line, padX, y);
      y += 34;
    }
  }

  y += 10;
  ctx.fillText('Sincerely,', padX, y);
  y += 8;

  if (includeStamp && stampImg) {
    drawFittedImage(ctx, stampImg, padX, y, 200, 76, false);
    y += 84;
  } else {
    y += 48;
  }

  ctx.font = 'bold 15px "Times New Roman", Georgia, serif';
  ctx.fillText(params.senderName || '', padX, y);
  y += 20;
  ctx.font = '15px "Times New Roman", Georgia, serif';
  if (params.senderTitle) {
    ctx.fillText(params.senderTitle, padX, y);
    y += 20;
  }
  if (params.senderBranch) {
    ctx.fillText(params.senderBranch, padX, y);
  }

  const footerY = A4_HEIGHT_PX - 48;
  ctx.beginPath();
  ctx.moveTo(padX, footerY - 12);
  ctx.lineTo(A4_WIDTH_PX - padX, footerY - 12);
  ctx.strokeStyle = '#9ca3af';
  ctx.lineWidth = 1;
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.font = '11px "Times New Roman", Georgia, serif';
  ctx.fillStyle = '#374151';
  ctx.fillText(params.footerText || '', A4_WIDTH_PX / 2, footerY);

  return canvas.toDataURL('image/png');
}

async function compositeAssetsOntoPng(
  pngDataUrl,
  params,
  logoData,
  stampData,
  { logoRect = null, stampRect = null } = {}
) {
  const includeStamp = params.includeStamp !== false;
  const [baseImg, logoImg, stampImg] = await Promise.all([
    loadImageElement(pngDataUrl),
    loadImageElement(logoData),
    includeStamp ? loadImageElement(stampData) : Promise.resolve(null),
  ]);

  if (!baseImg) {
    return await renderDirectCanvasFallback(params, logoData, stampData);
  }

  const canvas = document.createElement('canvas');
  canvas.width = baseImg.naturalWidth;
  canvas.height = baseImg.naturalHeight;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return await renderDirectCanvasFallback(params, logoData, stampData);
  }

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(baseImg, 0, 0);

  const scaleX = canvas.width / A4_WIDTH_PX;
  const scaleY = canvas.height / A4_HEIGHT_PX;

  if (logoImg && logoRect) {
    const slotW = logoRect.width * scaleX;
    const slotH = logoRect.height * scaleY;
    const ratio = Math.min(slotW / logoImg.naturalWidth, slotH / logoImg.naturalHeight);
    const drawW = logoImg.naturalWidth * ratio;
    const drawH = logoImg.naturalHeight * ratio;
    const drawX = (logoRect.left + logoRect.width) * scaleX - drawW;
    const drawY = logoRect.top * scaleY + (slotH - drawH) / 2;

    ctx.save();
    ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(logoRect.left * scaleX, logoRect.top * scaleY, slotW, slotH);
    ctx.drawImage(logoImg, drawX, drawY, drawW, drawH);
    ctx.restore();
  }

  if (includeStamp && stampImg) {
    const maxW = (stampRect?.width || 210) * scaleX;
    const maxH = (stampRect?.height || 76) * scaleY;
    const ratio = Math.min(maxW / stampImg.naturalWidth, maxH / stampImg.naturalHeight);
    const drawW = stampImg.naturalWidth * ratio;
    const drawH = stampImg.naturalHeight * ratio;
    const drawX = (stampRect?.left ?? 82) * scaleX;
    const drawY = (stampRect?.top ?? 745) * scaleY;

    ctx.save();
    ctx.globalCompositeOperation = 'multiply';
    ctx.drawImage(stampImg, drawX, drawY, drawW, drawH);
    ctx.restore();
  }

  if (isCanvasMostlyBlank(ctx, canvas.width, canvas.height)) {
    return await renderDirectCanvasFallback(params, logoData, stampData);
  }

  return canvas.toDataURL('image/png');
}

async function renderA4PngDataUrl(params) {
  const includeStamp = params.includeStamp !== false;
  const { logoData, stampData } = await resolveBrandAssets({ includeStamp });
  const cleanBody = sanitizeLetterBody(params.bodyText);
  const isMemo = params.docType === 'Inter Office Memo';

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
         <div><strong>TO:</strong> ${escapeHtml(params.recipientName || 'Concerned Staff')}</div>
         <div><strong>FROM:</strong> ${escapeHtml(params.senderName)}${params.senderTitle ? ` (${escapeHtml(params.senderTitle)})` : ''}</div>
       </div>`
    : `<div style="margin-bottom:18px;font-size:15px;line-height:1.4;">
         <div style="font-weight:700;">${escapeHtml(params.recipientName || 'Concerned Official')}</div>
         ${params.recipientAddress ? `<div>${escapeHtml(params.recipientAddress)}</div>` : ''}
       </div>`;

  const subjectHtml = params.subject
    ? `<div style="margin-bottom:18px;font-size:15px;font-weight:700;">Subject: <span style="text-decoration:underline;text-underline-offset:3px;">${escapeHtml(params.subject)}</span></div>`
    : '';

  const stampBlockHtml = includeStamp
    ? `<div data-stamp-slot="true" style="margin:4px 0;height:78px;width:210px;display:flex;align-items:center;">
         ${stampData ? `<img src="${escapeHtml(stampData)}" alt="Stamp and Signature" style="height:74px;width:auto;object-fit:contain;display:block;" />` : ''}
       </div>`
    : `<div style="height:44px;"></div>`;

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
          <div data-logo-slot="true" style="height:${LOGO_MAX_H_PX}px;max-width:${LOGO_MAX_W_PX}px;display:flex;align-items:center;justify-content:flex-end;">
            ${logoData ? `<img src="${escapeHtml(logoData)}" alt="Awash Bank" style="height:${LOGO_MAX_H_PX}px;width:auto;object-fit:contain;display:block;" />` : ''}
          </div>
          <div style="margin-top:12px;text-align:right;font-size:14px;line-height:1.55;">
            <div><strong>Ref. No.:</strong> <span style="text-decoration:underline;text-underline-offset:3px;">${escapeHtml(params.refNo || '—')}</span></div>
            <div><strong>Date:</strong> <span style="text-decoration:underline;text-underline-offset:3px;">${escapeHtml(params.dateStr || '—')}</span></div>
          </div>
        </div>
        ${recipientHtml}
        ${subjectHtml}
        <div style="font-size:15px;line-height:1.58;">${paragraphs}</div>
        <div style="margin-top:24px;font-size:15px;line-height:1.42;">
          <div>Sincerely,</div>
          ${stampBlockHtml}
          <div style="font-weight:700;">${escapeHtml(params.senderName)}</div>
          ${params.senderTitle ? `<div>${escapeHtml(params.senderTitle)}</div>` : ''}
          ${params.senderBranch ? `<div>${escapeHtml(params.senderBranch)}</div>` : ''}
        </div>
      </div>
      <div style="margin-top:28px;border-top:1px solid #9ca3af;padding-top:8px;text-align:center;font-size:11px;color:#374151;">
        ${escapeHtml(params.footerText || '')}
      </div>
    </div>
  `;

  document.body.appendChild(host);

  try {
    const pageEl = host.firstElementChild;
    const pageBox = pageEl.getBoundingClientRect();

    const toRelativeRect = (el) => {
      if (!el) return null;
      const box = el.getBoundingClientRect();
      return {
        left: box.left - pageBox.left,
        top: box.top - pageBox.top,
        width: box.width,
        height: box.height,
      };
    };

    const logoRect = toRelativeRect(pageEl.querySelector('[data-logo-slot="true"]'));
    const stampRect = includeStamp
      ? toRelativeRect(pageEl.querySelector('[data-stamp-slot="true"]'))
      : null;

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
    const rawDataUrl = await toPng(pageEl, {
      cacheBust: true,
      pixelRatio: 3,
      backgroundColor: '#ffffff',
      width: A4_WIDTH_PX,
      height: A4_HEIGHT_PX,
    });

    return await compositeAssetsOntoPng(rawDataUrl, params, logoData, stampData, {
      logoRect,
      stampRect,
    });
  } catch {
    return await renderDirectCanvasFallback(params, logoData, stampData);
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
  includeStamp = true,
  filename = 'awash-bank-letter.doc',
}) {
  const { logoData, stampData } = await resolveBrandAssets({ includeStamp });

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
      ? `<div class="recipient"><div><strong>TO:</strong> ${escapeHtml(recipientName || 'Concerned Staff')}</div><div><strong>FROM:</strong> ${escapeHtml(senderName)}${senderTitle ? ` (${escapeHtml(senderTitle)})` : ''}</div></div>`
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
  .logo-img { height: ${LOGO_WORD_PT}pt; width: auto; }
  .meta { margin-top: 8pt; font-size: 10pt; line-height: 1.45; }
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
        ${logoData ? `<img src="${escapeHtml(logoData)}" alt="Awash Bank" class="logo-img" />` : ''}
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
    ${includeStamp && stampData ? `<img src="${escapeHtml(stampData)}" alt="Stamp and Signature" class="stamp-img" />` : '<div style="height:36pt;"></div>'}
    <div style="font-weight:700;">${escapeHtml(senderName)}</div>
    ${senderTitle ? `<div>${escapeHtml(senderTitle)}</div>` : ''}
    ${senderBranch ? `<div>${escapeHtml(senderBranch)}</div>` : ''}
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
