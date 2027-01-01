export async function exportElementToPng(element, filename = 'awash-letter.png') {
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

export function exportLetterToWord({
  title = 'Awash Bank Letter',
  refNo,
  dateStr,
  docType,
  bodyText,
  senderName,
  senderTitle,
  senderBranch,
  filename = 'awash-bank-letter.doc',
}) {
  const safeParagraphs = String(bodyText || '')
    .split(/\n{2,}/)
    .map((p) => `<p style="margin:0 0 12pt 0;line-height:1.55;">${p.replace(/\n/g, '<br/>')}</p>`)
    .join('');

  const html = `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8" />
<title>${title}</title>
<style>
  @page { size: A4; margin: 22mm 22mm 22mm 22mm; }
  body { font-family: Calibri, Arial, sans-serif; color: #111827; font-size: 11pt; }
  .brand { color: #26399A; font-weight: 700; font-size: 16pt; border-bottom: 2px solid #E65100; padding-bottom: 6pt; margin-bottom: 14pt; }
  .meta { font-size: 9.5pt; color: #4b5563; margin-bottom: 14pt; }
</style>
</head>
<body>
  <div class="brand">Awash Bank — ${docType}</div>
  <div class="meta">Ref. No.: ${refNo} &nbsp;|&nbsp; Date: ${dateStr}</div>
  ${safeParagraphs}
  <div style="margin-top:24pt;">
    <strong>${senderName}</strong><br/>
    ${senderTitle}<br/>
    ${senderBranch}
  </div>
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
