const GEMINI_API_KEY =
  import.meta.env.VITE_GEMINI_API_KEY ||
  import.meta.env.NEXT_PUBLIC_GEMINI_API_KEY ||
  '';

export async function generateAnnouncementFromIdea({ idea, branchName, managerName }) {
  const cleanIdea = String(idea || '').trim();
  if (!cleanIdea) {
    throw new Error('Please write an idea for the announcement first.');
  }

  // 1. Try Cloudflare Worker secret-backed endpoint first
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
        return { text: String(data.text).trim(), source: data.source || 'gemini' };
      }
    }
  } catch {
    // Fall through to client key or local draft
  }

  // 2. Optional direct client key fallback (if configured at build time)
  if (GEMINI_API_KEY) {
    try {
      const prompt = [
        'You are a senior banking communications specialist at Awash Bank.',
        'Turn the following raw idea into a clear, concise, authoritative, and polished branch announcement.',
        'Keep it ready to post in a mobile branch feed. Do not include markdown code fences.',
        branchName ? `Branch: ${branchName}` : '',
        managerName ? `Issued by: ${managerName}` : '',
        `Idea: ${cleanIdea}`,
      ]
        .filter(Boolean)
        .join('\n');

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
      // Fall through to local structured polish
    }
  }

  const formatted = cleanIdea.charAt(0).toUpperCase() + cleanIdea.slice(1);
  const hasPeriod = /[.!?]$/.test(formatted);
  const polished = [
    `Official Branch Announcement — ${branchName || 'Awash Bank Branch'}`,
    `${formatted}${hasPeriod ? '' : '.'}`,
    'All team members are requested to take note and execute promptly.',
    managerName ? `— ${managerName}` : '',
  ]
    .filter(Boolean)
    .join('\n\n');

  return { text: polished, source: 'fallback' };
}
