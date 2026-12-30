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

function cleanModelOutput(text = '') {
  return text
    .replace(/^```[a-z]*\n?/i, '')
    .replace(/\n?```$/i, '')
    .replace(/^(output|message|announcement)\s*:\s*/i, '')
    .trim();
}

function buildAiPrompt(subject = '', optionalNote = '') {
  const cleanSubject = normalizeWhitespace(subject);
  const cleanNote = normalizeWhitespace(optionalNote);

  return [
    'You are an executive communications writer for Awash Bank.',
    'Treat the SUBJECT line as the primary prompt. Write a natural, warm, grammatically flawless message that captures the exact spirit and intent of the Subject.',
    'If Optional Context has concrete details (time, date, venue, agenda, or targets) that fit the Subject, weave them in smoothly. If empty or unrelated, ignore it.',
    'Rules:',
    '- Return ONLY the final message text (no markdown fences, no labels, no quotes).',
    '- Never paste the raw Subject awkwardly into a robotic sentence like "Please be informed regarding [Subject]".',
    '- Match the greeting, warmth, and closing to the occasion.',
    '',
    'Example 1 (Welcome to meeting):',
    'Subject: "Welcome all branch managers to meeting"',
    'Output:',
    'Dear All Branch Managers,',
    '',
    'You are all warmly welcome to today’s meeting. Your presence, active participation, and valuable contributions are highly appreciated.',
    '',
    'Let us have a productive and fruitful discussion focused on our priorities, challenges, and strategies for achieving better results.',
    '',
    'Once again, welcome everyone!',
    '',
    'Example 2 (Warm welcome):',
    'Subject: "Welcome all branch managers"',
    'Output:',
    'A Warm Welcome to All Branch Managers!',
    '',
    'Dear All,',
    '',
    'You are all warmly welcome. We are delighted to have you here. Let us continue working together with strong commitment, teamwork, accountability, and a shared vision of achieving outstanding results.',
    '',
    'Wishing everyone a productive and successful engagement!',
    '',
    'Welcome aboard!',
    '',
    'Now generate for:',
    `Subject: "${cleanSubject || cleanNote}"`,
    `Optional Context: "${cleanSubject ? cleanNote : ''}"`,
  ].join('\n');
}

async function generateWithGemini(subject, optionalNote, apiKey) {
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(apiKey)}`;

  const res = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [{ parts: [{ text: buildAiPrompt(subject, optionalNote) }] }],
      generationConfig: { temperature: 0.4 },
    }),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`Gemini ${res.status}: ${errText.slice(0, 120)}`);
  }

  const data = await res.json();
  const text = data?.candidates?.[0]?.content?.parts
    ?.map((p) => p?.text || '')
    .join('');
  const cleaned = cleanModelOutput(text);
  if (!cleaned) throw new Error('Empty Gemini response');
  return cleaned;
}

async function generateWithPollinations(subject, optionalNote, apiKey) {
  const headers = { 'Content-Type': 'application/json' };
  if (apiKey) headers.Authorization = `Bearer ${apiKey}`;

  const res = await fetch('https://text.pollinations.ai/openai/chat/completions', {
    method: 'POST',
    headers,
    body: JSON.stringify({
      model: 'openai',
      temperature: 0.4,
      messages: [
        {
          role: 'system',
          content:
            'You write warm, executive, grammatically flawless announcements for Awash Bank from the Subject prompt. Return only the final message.',
        },
        { role: 'user', content: buildAiPrompt(subject, optionalNote) },
      ],
    }),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`Pollinations ${res.status}: ${errText.slice(0, 120)}`);
  }

  const data = await res.json();
  const cleaned = cleanModelOutput(data?.choices?.[0]?.message?.content || '');
  if (!cleaned) throw new Error('Empty Pollinations response');
  return cleaned;
}

function fallbackFromSubject(subject = '', optionalNote = '') {
  const primary = normalizeWhitespace(subject || optionalNote);
  if (!primary) return '';

  const lower = primary.toLowerCase();
  const isManagers = /\b(branch managers?|all managers|managers?)\b/.test(lower);
  const greeting = isManagers ? 'Dear All Branch Managers,' : 'Dear All,';
  const noteLine =
    subject && optionalNote
      ? `\n\n${toSentenceCase(stripTrailingPunctuation(optionalNote))}.`
      : '';

  // Welcome + meeting
  if (/\b(welcome|onboard)\b/.test(lower) && /\b(meeting|briefing|session|assembly)\b/.test(lower)) {
    return [
      greeting,
      `You are all warmly welcome to today’s meeting. Your presence, active participation, and valuable contributions are highly appreciated.${noteLine}`,
      'Let us have a productive and fruitful discussion focused on our priorities, challenges, and strategies for achieving better results.',
      'Once again, welcome everyone!',
    ].join('\n\n');
  }

  // General welcome
  if (/\b(welcome|onboard|onboarding|join|joined)\b/.test(lower)) {
    const title = isManagers
      ? 'A Warm Welcome to All Branch Managers!'
      : `A Warm Welcome to ${toSentenceCase(stripTrailingPunctuation(primary))}!`;

    return [
      title,
      'Dear All,',
      `You are all warmly welcome. We are delighted to have you here. Let us continue working together with strong commitment, teamwork, accountability, and a shared vision of achieving outstanding results.${noteLine}`,
      'Wishing everyone a productive and successful engagement!',
      'Welcome aboard!',
    ].join('\n\n');
  }

  // New Year / holiday greetings
  if (/\b(new year|happy new year|eid|christmas|holiday|greetings?)\b/.test(lower)) {
    const occasion = /eid/i.test(lower)
      ? 'Eid Mubarak'
      : /christmas/i.test(lower)
        ? 'Merry Christmas'
        : 'Happy New Year';
    const opener = /\bnew year\b/.test(lower)
      ? isManagers
        ? 'Happy New Year, Dear Managers!'
        : 'Happy New Year, Dear Colleagues!'
      : `${occasion}, ${greeting.replace(',', '!')}`;

    return [
      opener,
      `Wishing you all a prosperous, successful, and rewarding New Year filled with good health, renewed energy, and remarkable achievements.${noteLine}`,
      'May this new year bring us stronger teamwork, greater commitment, and outstanding performance as we work together toward achieving our organizational goals.',
      'Wishing you and your families a wonderful New Year!',
      `${occasion}!`,
    ].join('\n\n');
  }

  return [
    greeting,
    `We are sharing this update regarding ${stripTrailingPunctuation(primary)}.${noteLine}`,
    isManagers
      ? 'Your leadership, alignment, and commitment are highly appreciated.'
      : 'Your cooperation and support are highly appreciated.',
    'Thank you.',
  ].join('\n\n');
}

export async function formatAnnouncementMessage(rawInput = '', options = {}) {
  const subject = normalizeWhitespace(options.subject || '');
  const optionalNote = normalizeWhitespace(rawInput);
  if (!subject && !optionalNote) {
    return options.returnMeta ? { text: '', source: 'none', errors: [] } : '';
  }

  const geminiKey =
    options.geminiApiKey ||
    getEnvValue(['VITE_GEMINI_API_KEY', 'GEMINI_API_KEY']);
  const pollinationsKey =
    options.pollinationsApiKey ||
    getEnvValue(['VITE_POLLINATIONS_API_KEY', 'POLLINATIONS_API_KEY']);

  const errors = [];

  if (geminiKey) {
    try {
      const text = await generateWithGemini(subject, optionalNote, geminiKey);
      return options.returnMeta ? { text, source: 'gemini', errors } : text;
    } catch (err) {
      errors.push(err?.message || 'Gemini failed');
    }
  } else {
    errors.push('Missing VITE_GEMINI_API_KEY');
  }

  if (pollinationsKey) {
    try {
      const text = await generateWithPollinations(subject, optionalNote, pollinationsKey);
      return options.returnMeta ? { text, source: 'pollinations', errors } : text;
    } catch (err) {
      errors.push(err?.message || 'Pollinations failed');
    }
  } else {
    errors.push('Missing VITE_POLLINATIONS_API_KEY');
  }

  if (options.throwOnError) {
    throw new Error(errors.join(' | '));
  }

  const text = fallbackFromSubject(subject, optionalNote);
  return options.returnMeta ? { text, source: 'fallback', errors } : text;
}
