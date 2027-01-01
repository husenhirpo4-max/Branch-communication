const LOGO_PATH = '/banks/awash-bank.png';

async function waitForImages(container) {
  if (!container) return;
  const imgs = Array.from(container.querySelectorAll('img'));
  await Promise.all(
    imgs.map((img) => {
      if (img.complete && img.naturalWidth > 0) return Promise.resolve();
      return new Promise((resolve) => {
        const done = () => resolve();
        img.addEventListener('load', done, { once: true });
        img.addEventListener('error', done, { once: true });
      });
    })
  );
}

export async function exportElementToPng(element, filename = 'awash-bank-letter.png') {
  if (!element) throw new Error('Preview element not found.');
  await waitForImages(element);
  const { toPng } = await import('html-to-image');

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
}

function escapeHtml(value = '') {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function exportLetterToWord({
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
  const logoUrl = `${origin}${LOGO_PATH}`;

  const paragraphs = String(bodyText || '')
    .split(/\n{2,}/)
    .map((block) => block.trim())
    .filter(Boolean)
    .map(
      (block) =>
        `<p style="margin:0 0 11pt 0;line-height:1.55;text-align:justify;">${escapeHtml(block).replace(/\n/g, '<br/>')}</p>`
    )
    .join('');

  const html = `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8" />
<title>${escapeHtml(title)}</title>
<style>
  @page { size: A4; margin: 18mm 22mm 20mm 22mm; }
  body {
    font-family: "Times New Roman", Georgia, serif;
    color: #111827;
    font-size: 11.5pt;
    margin: 0;
  }
  .header-table {
    width: 100%;
    border-collapse: collapse;
    margin-bottom: 18pt;
  }
  .logo-img {
    height: 62pt;
    width: auto;
  }
  .meta {
    margin-top: 6pt;
    font-size: 10.5pt;
    line-height: 1.5;
    color: #111827;
  }
  .meta u {
    text-underline-offset: 2px;
  }
  .recipient {
    margin-bottom: 14pt;
    font-size: 11.5pt;
    line-height: 1.35;
  }
  .subject {
    margin: 0 0 14pt 0;
    font-size: 11.5pt;
    font-weight: 700;
    text-decoration: underline;
    text-underline-offset: 3px;
  }
  .signoff {
    margin-top: 22pt;
    font-size: 11.5pt;
    line-height: 1.45;
  }
  .footer {
    margin-top: 36pt;
    padding-top: 6pt;
    border-top: 0.75pt solid #6b7280;
    text-align: center;
    font-size: 8.5pt;
    color: #374151;
  }
</style>
</head>
<body>
  <table class="header-table">
    <tr>
      <td align="right" valign="top">
        <img src="${escapeHtml(logoUrl)}" alt="Awash Bank" class="logo-img" />
        <div class="meta">
          <div><strong>Ref. No.:</strong> <u>${escapeHtml(refNo)}</u></div>
          <div><strong>Date:</strong> <u>${escapeHtml(dateStr)}</u></div>
        </div>
      </td>
    </tr>
  </table>

  ${
    docType === 'Inter Office Memo'
      ? `<div class="recipient"><strong>TO:</strong> ${escapeHtml(recipientName || 'Concerned Staff')}<br/><strong>FROM:</strong> ${escapeHtml(senderName)} (${escapeHtml(senderTitle)})</div>`
      : `<div class="recipient"><strong>${escapeHtml(recipientName || 'Concerned Official')}</strong>${recipientAddress ? `<br/>${escapeHtml(recipientAddress)}` : ''}</div>`
  }

  ${subject ? `<div class="subject">Subject: ${escapeHtml(subject)}</div>` : ''}

  ${paragraphs}

  <div class="signoff">
    <div>Sincerely,</div>
    <div style="height:36pt;"></div>
    <div><strong>${escapeHtml(senderName)}</strong></div>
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
