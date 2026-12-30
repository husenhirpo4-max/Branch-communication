const normalizeWhitespace = (text = '') =>
  text.replace(/\s+/g, ' ').trim();

const stripTrailingPunctuation = (text = '') =>
  text.replace(/[.!?\s]+$/g, '').trim();

const toSentenceCase = (text = '') => {
  const clean = normalizeWhitespace(text);
  if (!clean) return '';
  return clean.charAt(0).toUpperCase() + clean.slice(1);
};

function getEnvValue(keys = []) {
  const viteEnv =
    typeof import.meta !== 'undefined' && import.meta.env ? import.meta.env : {};
  const procEnv =
    typeof process !== 'undefined' && process.env ? process.env : {};

  for (const key of keys) {
    if (viteEnv[key]) return String(viteEnv[key]).trim();
    if (procEnv[key]) return String(procEnv[key]).trim();
  }
  return '';
}

function fallbackFormatAnnouncement(rawInput = '', subject = '') {
  const raw = normalizeWhitespace(rawInput);
  const subj = normalizeWhitespace(subject);
  const combined = `${subj} ${raw}`.toLowerCase();
  const isManager = /\b(branch managers?|all managers|managers)\b/.test(combined);
  const greeting = isManager ? 'Dear All Managers,' : 'Dear All,';

  if (!raw && !subj) return '';

  if (/\b(campaign|mobilization|target|targets|drive)\b/.test(combined)) {
    const timeframe = /\bnext month\b/.test(combined)
      ? 'upcoming month’s campaign'
      : 'upcoming campaign';

    return [
      greeting,
      `Please be prepared for the ${timeframe}. Ensure that ${
        isManager ? 'your respective teams' : 'all concerned staff members'
      } are well organized, adequately prepared, and ready to actively participate in achieving our campaign targets.`,
      'Let us start strong, work together, and deliver outstanding results.',
      isManager
        ? 'Your commitment and leadership are highly expected.'
        : 'Your cooperation and support are highly appreciated.',
      'Thank you.',
    ].join('\n\n');
  }

  if (/\b(meeting|briefing|session|assembly|zoom|teams)\b/.test(combined)) {
    const timePhrase = /\btomorrow\s+morning\b/i.test(combined)
      ? 'a meeting tomorrow morning'
      : /\btomorrow\s+afternoon\b/i.test(combined)
        ? 'a meeting tomorrow afternoon'
        : /\btomorrow\b/i.test(combined)
          ? 'a meeting tomorrow'
          : 'a meeting';

    return [
      greeting,
      `Please be informed that there will be ${timePhrase}. All concerned staff members are expected to attend on time.`,
      'Your presence and punctuality are highly appreciated.',
      'Thank you.',
    ].join('\n\n');
  }

  const bodyLine = subj && raw
    ? `Regarding ${stripTrailingPunctuation(subj)}: ${toSentenceCase(stripTrailingPunctuation(raw))}.`
    : `Please be informed regarding ${toSentenceCase(stripTrailingPunctuation(raw || subj))}.`;

  return [
    greeting,
    bodyLine,
    'Kindly take note and act accordingly. Your cooperation and support are highly appreciated.',
    'Thank you.',
  ].join('\n\n');
}

function cleanModelOutput(text = '') {
  return text
    .replace(/^```[a-z]*\n?/i, '')
    .replace(/\n?```$/i, '')
    .trim();
}

function buildPrompt(rawInput, subject) {
  const subjectLine = subject ? `Subject: "${subject}"` : 'Subject: (none provided)';
  return [
    'You are writing an official internal announcement for Awash Bank.',
    'Convert the short note and subject into a polished, executive, grammatically flawless announcement.',
    'Rules:',
    '- Return ONLY the final announcement text (no markdown fences, no explanations, no extra labels).',
    '- Start with an appropriate greeting (e.g., "Dear All Managers," or "Dear All,").',
    '- Keep paragraphs concise and well-spaced.',
    '- End with an appropriate expectation line and "Thank you.".',
    subjectLine,
    `Short note: "${rawInput}"`,
  ].join('\n');
}

async function generateWithGemini(rawInput, subject, apiKey) {
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(apiKey)}`;

  const res = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [{ parts: [{ text: buildPrompt(rawInput, subject) }] }],
      generationConfig: { temperature: 0.3 },
    }),
  });

  if (!res.ok) {
    throw new Error(`Gemini error ${res.status}`);
  }

  const data = await res.json();
  const text = data?.candidates?.[0]?.content?.parts
    ?.map((p) => p?.text || '')
    .join('');
  const cleaned = cleanModelOutput(text);
  if (!cleaned) throw new Error('Empty Gemini response');
  return cleaned;
}

async function generateWithPollinations(rawInput, subject, apiKey) {
  const headers = { 'Content-Type': 'application/json' };
  if (apiKey) {
    headers.Authorization = `Bearer ${apiKey}`;
  }

  const res = await fetch('https://text.pollinations.ai/openai/chat/completions', {
    method: 'POST',
    headers,
    body: JSON.stringify({
      model: 'openai',
      temperature: 0.3,
      messages: [
        {
          role: 'system',
          content: 'You write formal, executive bank announcements. Return only the final message.',
        },
        { role: 'user', content: buildPrompt(rawInput, subject) },
      ],
    }),
  });

  if (!res.ok) {
    throw new Error(`Pollinations error ${res.status}`);
  }

  const data = await res.json();
  const cleaned = cleanModelOutput(data?.choices?.[0]?.message?.content || '');
  if (!cleaned) throw new Error('Empty Pollinations response');
  return cleaned;
}

export async function formatAnnouncementMessage(rawInput = '', options = {}) {
  const raw = normalizeWhitespace(rawInput);
  const subject = normalizeWhitespace(options.subject || '');
  if (!raw && !subject) return '';

  const geminiKey =
    options.geminiApiKey ||
    getEnvValue(['VITE_GEMINI_API_KEY', 'GEMINI_API_KEY']);

  const pollinationsKey =
    options.pollinationsApiKey ||
    getEnvValue(['VITE_POLLINATIONS_API_KEY', 'POLLINATIONS_API_KEY']);

  if (geminiKey) {
    try {
      return await generateWithGemini(raw, subject, geminiKey);
    } catch {
      // Fall through to Pollinations
    }
  }

  if (pollinationsKey) {
    try {
      return await generateWithPollinations(raw, subject, pollinationsKey);
    } catch {
      // Fall through to deterministic fallback
    }
  }

  return fallbackFormatAnnouncement(raw, subject);
}
