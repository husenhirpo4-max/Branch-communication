import { sanitizeLetterBody } from './letterGenerator';

const LOGO_PATH = '/banks/awash-bank.png';
const STAMP_PATH = '/banks/stamp.PNG';

async function fetchAsDataUrl(path) {
  try {
    const res = await fetch(path, { cache: 'no-store' });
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

async function prepareImagesForExport(container) {
  if (!container) return [];
  const imgs = Array.from(container.querySelectorAll('img'));
  const restores = [];

  await Promise.all(
    imgs.map(async (img) => {
      const src = img.getAttribute('src') || '';
      if (!src || src.startsWith('data:')) {
        if (img.decode) await img.decode().catch(() => {});
        return;
      }

      const dataUrl = await fetchAsDataUrl(src);
      if (dataUrl) {
        restores.push([img, src]);
        img.setAttribute('src', dataUrl);
        img.style.display = '';
      }

      if (!img.complete) {
        await new Promise((resolve) => {
          img.addEventListener('load', resolve, { once: true });
          img.addEventListener('error', resolve, { once: true });
        });
      }
      if (img.decode) await img.decode().catch(() => {});
    })
  );

  return restores;
}

export async function exportElementToPng(element, filename = 'awash-bank-letter.png') {
  if (!element) throw new Error('Preview element not found.');
  const { toPng } = await import('html-to-image');

  const restores = await prepareImagesForExport(element);
  try {
    const dataUrl = await toPng(element, {
      cacheBust: true,
      pixelRatio: 3,
      backgroundColor: '#ffffff',
      width: element.scrollWidth,
      height: element.scrollHeight,
      style: {
        transform: 'none',
        margin: '0',
      },
    });

    const link = document.createElement('a');
    link.download = filename;
    link.href = dataUrl;
    link.click();
  } finally {
    for (const [img, originalSrc] of restores) {
      img.setAttribute('src', originalSrc);
    }
  }
}

function escapeHtml(value = '') {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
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
  const logoData = (await fetchAsDataUrl(LOGO_PATH)) || `${origin}${LOGO_PATH}`;
  const stampData = (await fetchAsDataUrl(STAMP_PATH)) || `${origin}${STAMP_PATH}`;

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
