import { toBlob } from 'html-to-image';

export async function exportElementToGallery(element, filename = 'commitments-report.png') {
  if (!element) {
    throw new Error('Nothing to capture.');
  }

  // Wait for fonts and layout frames before snapshotting
  if (document.fonts?.ready) {
    await document.fonts.ready;
  }
  await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));

  const blob = await toBlob(element, {
    cacheBust: true,
    pixelRatio: 3,
    backgroundColor: '#ffffff',
    filter: (node) => node?.dataset?.captureHide !== 'true',
    style: {
      maxHeight: 'none',
      overflow: 'visible',
    },
  });

  if (!blob) {
    throw new Error('Failed to generate PNG image.');
  }

  const file = new File([blob], filename, { type: 'image/png' });

  // iOS Safari & Android Chrome: opens native share sheet with "Save Image" / Gallery options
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

  // Desktop / fallback browser download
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
}
