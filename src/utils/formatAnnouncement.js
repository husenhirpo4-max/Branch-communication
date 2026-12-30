const normalizeWhitespace = (text = '') =>
  text.replace(/\s+/g, ' ').trim();

const stripTrailingPunctuation = (text = '') =>
  text.replace(/[.!?\s]+$/g, '').trim();

const toSentenceCase = (text = '') => {
  const clean = normalizeWhitespace(text);
  if (!clean) return '';
  return clean.charAt(0).toUpperCase() + clean.slice(1);
};

function fallbackFormatAnnouncement(rawInput = '') {
  const raw = normalizeWhitespace(rawInput);
  if (!raw) return '';

  const lower = raw.toLowerCase();
  const isManager = /\b(branch managers?|all managers|managers)\b/.test(lower);

  if (/\b(campaign|mobilization|target|targets|drive)\b/.test(lower)) {
    const timeframe = /\bnext month\b/.test(lower)
      ? 'upcoming month’s campaign'
      : 'upcoming campaign';

    return [
      isManager ? 'Dear All Managers,' : 'Dear All,',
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

  if (/\b(meeting|briefing|session|assembly|zoom|teams)\b/.test(lower)) {
    const timePhrase = /\btomorrow\s+morning\b/i.test(raw)
      ? 'a meeting tomorrow morning'
      : /\btomorrow\b/i.test(raw)
        ? 'a meeting tomorrow'
        : 'a meeting';

    return [
      isManager ? 'Dear All Managers,' : 'Dear All,',
      `Please be informed that there will be ${timePhrase}. All concerned staff members are expected to attend on time.`,
      'Your presence and punctuality are highly appreciated.',
      'Thank you.',
    ].join('\n\n');
  }

  const cleaned = stripTrailingPunctuation(raw);
  return [
    isManager ? 'Dear All Managers,' : 'Dear All,',
    `Please be informed regarding the following update: ${toSentenceCase(cleaned)}.`,
    'Your cooperation and support are highly appreciated.',
    'Thank you.',
  ].join('\n\n');
}

function buildPrompt(rawInput) {
  return [
    'Rewrite the following raw internal bank note into a clear, formal, executive announcement for Awash Bank.',
    'Keep the exact meaning, audience, and tone. Do not add markdown fences or commentary—return only the final message.',
    'Match this structure when appropriate: greeting, concise body paragraph(s), expectation/closing line, and "Thank you.".',
    `Raw note: "${rawInput}"`,
  ].join('\n');
}

function getEnvValue(keys = []) {
  const viteEnv = typeof import.meta !== 'undefined' && import.meta.env ? import.meta.env : {};
  const procEnv = typeof process !== 'undefined' && process.env ? process.env : {};

  for (const key of keys) {
    if (viteEnv[key]) return String(viteEnv[key]).trim();
    if (procEnv[key]) return String(procEnv[key]).trim();
  }
  return '';
}

async function generateWithGemini(rawInput, apiKey) {
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(apiKey)}`;

  const res = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [{ parts: [{ text: buildPrompt(rawInput) }] }],
      generationConfig: { temperature: 0.35 },
    }),
  });

  if (!res.ok) {
    throw new Error(`Gemini request failed (${res.status})`);
  }

  const data = await res.json();
  const text = data?.candidates?.[0]?.content?.parts
    ?.map((p) => p?.text || '')
    .join('')
    .trim();

  if (!text) throw new Error('Empty Gemini response');
  return text;
}

async function generateWithPollinations(rawInput, apiKey) {
  const headers = { 'Content-Type': 'application/json' };
  if (apiKey) {
    headers.Authorization = `Bearer ${apiKey}`;
  }

  const res = await fetch('https://text.pollinations.ai/openai/chat/completions', {
    method: 'POST',
    headers,
    body: JSON.stringify({
      model: 'openai',
      temperature: 0.35,
      messages: [
        {
          role: 'system',
          content: 'You write formal, concise bank announcements. Return only the final message.',
        },
        { role: 'user', content: buildPrompt(rawInput) },
      ],
    }),
  });

  if (!res.ok) {
    throw new Error(`Pollinations request failed (${res.status})`);
  }

  const data = await res.json();
  const text = data?.choices?.[0]?.message?.content?.trim();
  if (!text) throw new Error('Empty Pollinations response');
  return text;
}

export async function formatAnnouncementMessage(rawInput = '', options = {}) {
  const raw = normalizeWhitespace(rawInput);
  if (!raw) return '';

  const geminiKey =
    options.geminiApiKey ||
    getEnvValue(['VITE_GEMINI_API_KEY', 'GEMINI_API_KEY']);

  const pollinationsKey =
    options.pollinationsApiKey ||
    getEnvValue(['VITE_POLLINATIONS_API_KEY', 'POLLINATIONS_API_KEY']);

  if (geminiKey) {
    try {
      return await generateWithGemini(raw, geminiKey);
    } catch {
      // Fall through to Pollinations
    }
  }

  if (pollinationsKey) {
    try {
      return await generateWithPollinations(raw, pollinationsKey);
    } catch {
      // Fall through to local formatter
    }
  }

  return fallbackFormatAnnouncement(raw);
}
