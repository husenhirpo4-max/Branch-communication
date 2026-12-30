const GEMINI_API_KEY =
  import.meta.env.VITE_GEMINI_API_KEY ||
  import.meta.env.NEXT_PUBLIC_GEMINI_API_KEY ||
  '';

const POLLINATIONS_API_KEY =
  import.meta.env.VITE_POLLINATIONS_API_KEY || '';

const CLIENT_GEMINI_MODELS = [
  'gemini-2.5-flash',
  'gemini-2.5-flash-lite',
  'gemini-2.0-flash',
];

function detectGreeting(idea) {
  const lower = String(idea || '').toLowerCase();
  if (/\b(all\s+managers|managers|branch\s+managers|regional\s+managers)\b/.test(lower)) {
    return 'Dear All Managers,';
  }
  if (/\b(team\s+leads?|supervisors?)\b/.test(lower)) {
    return 'Dear Team Leads,';
  }
  if (/\b(staff|colleagues|team)\b/.test(lower)) {
    return 'Dear All Staff,';
  }
  return 'Dear All,';
}

function stripMarkdownFences(text) {
  return String(text || '')
    .replace(/^```[a-zA-Z]*\n?/g, '')
    .replace(/\n?```$/g, '')
    .trim();
}

export function buildConceptualDraft(idea) {
  const raw = String(idea || '').trim();
  const lower = raw.toLowerCase();
  const greeting = detectGreeting(raw);

  if (
    lower.includes('campaign') &&
    (lower.includes('manager') || lower.includes('ready') || lower.includes('prepared'))
  ) {
    const timePhrase =
      lower.includes('next month') || lower.includes('upcoming month')
        ? "upcoming month's campaign"
        : lower.includes('tomorrow')
        ? "tomorrow's campaign"
        : 'the upcoming campaign';
    return [
      greeting,
      `Please be prepared for the ${timePhrase}. Ensure that your respective teams are well organized, adequately prepared, and ready to actively participate in achieving our campaign targets.`,
      'Let us start strong, work together, and deliver outstanding results.',
      'Your commitment and leadership are highly expected.',
      'Thank you.',
    ].join('\n\n');
  }

  if (
    lower.includes('deposit') &&
    (lower.includes('competition') || lower.includes('target') || lower.includes('mobilization'))
  ) {
    return [
      greeting,
      'Please be prepared for the upcoming deposit mobilization competition. Ensure that all teams are well organized, focused on customer outreach, and ready to achieve our branch targets.',
      'Let us maintain strong discipline, collaborate across desks, and deliver outstanding results.',
      'Your commitment and teamwork are highly appreciated.',
      'Thank you.',
    ].join('\n\n');
  }

  if (lower.includes('meeting') && (lower.includes('tomorrow') || lower.includes('morning'))) {
    const timing = lower.includes('tomorrow morning') ? 'tomorrow morning' : 'tomorrow';
    return [
      greeting,
      `Please be informed that there will be a meeting ${timing}. All concerned staff members are expected to attend on time.`,
      'Your presence and punctuality are highly appreciated.',
      'Thank you.',
    ].join('\n\n');
  }

  const cleaned = raw
    .replace(/^dear\s+(all(\s+managers)?|managers|team|staff)[,:\s-]*/i, '')
    .replace(/^every\s*body\s+(just\s+)?(have\s+to\s+be\s+informed\s+(as|that)\s+)?/i, '')
    .replace(/^please\s+inform\s+(everyone|all(\s+managers)?|managers)?\s*/i, '')
    .trim();

  const normalized = cleaned
    .replace(/\bnext month\b/gi, "the upcoming month's")
    .replace(/\bready for\b/gi, 'prepared for')
    .replace(/[.!?]+$/, '');

  const lowerBody = normalized ? normalized.charAt(0).toLowerCase() + normalized.slice(1) : '';
  const body = lowerBody
    ? `Please be informed regarding ${lowerBody}. All concerned staff members are expected to stay focused, coordinate smoothly, and execute promptly.`
    : 'Please be informed of the latest branch update. All concerned staff members are expected to take note and act promptly.';

  return [
    greeting,
    body,
    'Your presence and punctuality are highly appreciated.',
    'Thank you.',
  ].join('\n\n');
}

function buildPrompt({ idea, branchName, managerName }) {
  return [
    'You are an executive banking communications writer for Awash Bank.',
    'Rewrite the user idea into a polished, conceptual, professional announcement.',
    'Rules:',
    '- Match the salutation to the audience in the idea (e.g., "Dear All Managers," if managers are mentioned; otherwise "Dear All,").',
    '- Write 2 to 3 concise, well-structured paragraphs with clear leadership/action expectations.',
    '- End with a closing expectation line and "Thank you.".',
    '- Do NOT copy raw grammar mistakes from the idea.',
    '- Do NOT add markdown code fences, subject lines, or signatures.',
    branchName ? `Branch: ${branchName}` : '',
    managerName ? `Sender: ${managerName}` : '',
    `Idea: ${idea}`,
  ]
    .filter(Boolean)
    .join('\n');
}

export async function fetchAiStatus() {
  try {
    const res = await fetch('/api/ai-status', { cache: 'no-store' });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

export async function generateAnnouncementFromIdea({
  idea,
  branchName,
  managerName,
  preferredProvider = 'auto',
}) {
  const cleanIdea = String(idea || '').trim();
  if (!cleanIdea) {
    throw new Error('Please write an idea for the announcement first.');
  }

  const prompt = buildPrompt({ idea: cleanIdea, branchName, managerName });
  let workerError = '';

  // 1. Primary server-side Worker router (Gemini -> Pollinations)
  try {
    const workerRes = await fetch('/api/generate-announcement', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        idea: cleanIdea,
        prompt,
        branchName: branchName || '',
        managerName: managerName || '',
        preferredProvider,
      }),
    });

    if (workerRes.ok) {
      const data = await workerRes.json();
      const text = stripMarkdownFences(data?.text);
      if (text) {
        return {
          text,
          source: data.source || 'worker',
          model: data.model || '',
        };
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

  // 2. Optional client-side Gemini fallback
  if (GEMINI_API_KEY) {
    for (const model of CLIENT_GEMINI_MODELS) {
      try {
        const res = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(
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
          const text = stripMarkdownFences(
            data?.candidates?.[0]?.content?.parts?.map((p) => p?.text || '').join('')
          );
          if (text) return { text, source: 'gemini-client', model };
        }
      } catch {
        // continue
      }
    }
  }

  // 3. Optional client-side Pollinations fallback
  if (POLLINATIONS_API_KEY) {
    try {
      const res = await fetch('https://gen.pollinations.ai/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${POLLINATIONS_API_KEY}`,
        },
        body: JSON.stringify({
          model: 'openai',
          messages: [
            { role: 'system', content: 'Write clean executive banking announcements.' },
            { role: 'user', content: prompt },
          ],
        }),
      });
      if (res.ok) {
        const data = await res.json();
        const text = stripMarkdownFences(data?.choices?.[0]?.message?.content || '');
        if (text) return { text, source: 'pollinations-client', model: 'openai' };
      }
    } catch {
      // continue
    }
  }

  return {
    text: buildConceptualDraft(cleanIdea),
    source: 'fallback',
    reason: workerError || 'Gemini and Pollinations unavailable.',
  };
}
