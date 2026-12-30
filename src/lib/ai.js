const GEMINI_API_KEY =
  import.meta.env.VITE_GEMINI_API_KEY ||
  import.meta.env.NEXT_PUBLIC_GEMINI_API_KEY ||
  '';

function buildExampleStyleDraft(idea) {
  const raw = String(idea || '').trim();
  const lower = raw.toLowerCase();

  let bodySentence;
  if (lower.includes('meeting') && lower.includes('tomorrow morning')) {
    bodySentence =
      'Please be informed that there will be a meeting tomorrow morning. All concerned staff members are expected to attend on time.';
  } else {
    const cleaned = raw
      .replace(/^every\s*body\s+have\s+to\s+be\s+informed\s+(as|that)\s+/i, '')
      .replace(/^please\s+inform\s+(everyone|all)?\s*/i, '')
      .trim();
    const sentence = cleaned.charAt(0).toLowerCase() + cleaned.slice(1);
    const noDot = sentence.replace(/[.!?]+$/, '');
    bodySentence = `Please be informed that ${noDot}. All concerned staff members are expected to take note and act accordingly.`;
  }

  return [
    'Dear All,',
    bodySentence,
    'Your presence and punctuality are highly appreciated.',
    'Thank you.',
  ].join('\n\n');
}

export async function generateAnnouncementFromIdea({ idea, branchName, managerName }) {
  const cleanIdea = String(idea || '').trim();
  if (!cleanIdea) {
    throw new Error('Please write an idea for the announcement first.');
  }

  let workerError = '';

  // 1. Cloudflare Worker secret-backed endpoint (/api/generate-announcement)
  try {
    const workerRes = await fetch('/api/generate-announcement', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        idea: cleanIdea,
        branchName: branchName || '',
        managerName: managerName || '',
      }),
    });

    if (workerRes.ok) {
      const data = await workerRes.json();
      if (data?.text) {
        return { text: String(data.text).trim(), source: 'gemini' };
      }
      workerError = 'Worker returned empty AI response.';
    } else {
      const errJson = await workerRes.json().catch(() => ({}));
      workerError =
        errJson?.error ||
        (workerRes.status === 404
          ? 'Worker /api/generate-announcement route not deployed yet.'
          : `Worker AI error (${workerRes.status}).`);
    }
  } catch {
    workerError = 'Could not reach /api/generate-announcement on Worker.';
  }

  // 2. Optional direct client key (if configured at build time)
  if (GEMINI_API_KEY) {
    try {
      const prompt = [
        'Rewrite the following branch announcement idea into a clean, polite, professional message.',
        'Follow this exact structure and tone:',
        'Dear All,',
        '',
        '<clear announcement sentence(s)>',
        '',
        'Your presence and punctuality are highly appreciated.',
        '',
        'Thank you.',
        'Do not add markdown code fences or extra headers.',
        `Idea: ${cleanIdea}`,
      ].join('\n');

      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(
          GEMINI_API_KEY
        )}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{ parts: [{ text: prompt }] }],
          }),
        }
      );

      if (res.ok) {
        const data = await res.json();
        const text =
          data?.candidates?.[0]?.content?.parts
            ?.map((p) => p?.text || '')
            .join('')
            .trim() || '';
        if (text) {
          return { text, source: 'gemini' };
        }
      }
    } catch {
      // Fall through to structured local draft
    }
  }

  return {
    text: buildExampleStyleDraft(cleanIdea),
    source: 'fallback',
    reason: workerError || 'Gemini API unavailable.',
  };
}
