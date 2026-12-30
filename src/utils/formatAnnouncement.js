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
    .trim();
}

function extractSubjectAudience(subject = '') {
  const lower = subject.toLowerCase();

  if (/\b(branch managers?|all managers|managers?)\b/.test(lower)) {
    return {
      isManager: true,
      greeting: 'Dear All Managers,',
      newYearGreeting: 'Happy New Year, Dear Managers!',
      group: 'your respective teams',
      closing: 'Your commitment and leadership are highly expected.',
    };
  }

  if (/\b(supervisors?|team leads?|leads?)\b/.test(lower)) {
    return {
      isManager: false,
      greeting: 'Dear Team Leads,',
      newYearGreeting: 'Happy New Year, Dear Team Leads!',
      group: 'your teams',
      closing: 'Your coordination and support are highly appreciated.',
    };
  }

  return {
    isManager: false,
    greeting: 'Dear All,',
    newYearGreeting: 'Happy New Year, Dear Colleagues!',
    group: 'all concerned staff members',
    closing: 'Your cooperation and support are highly appreciated.',
  };
}

function fallbackFromSubject(subject = '', rawNote = '') {
  const subj = normalizeWhitespace(subject);
  const note = normalizeWhitespace(rawNote);
  const primary = subj || note;
  if (!primary) return '';

  const aud = extractSubjectAudience(primary);
  const lower = primary.toLowerCase();

  if (/\b(new year|happy new year|eid|christmas|holiday|greetings?)\b/.test(lower)) {
    const occasion = /eid/i.test(lower)
      ? 'Eid Mubarak'
      : /christmas/i.test(lower)
        ? 'Merry Christmas'
        : 'Happy New Year';
    const opener = /\bnew year\b/.test(lower)
      ? aud.newYearGreeting
      : `${occasion}, ${aud.greeting.replace(',', '!')}`;

    return [
      opener,
      `Wishing you all a prosperous, successful, and rewarding ${
        /\bnew year\b/.test(lower) ? 'New Year' : stripTrailingPunctuation(primary)
      } filled with good health, renewed energy, and remarkable achievements.`,
      'May this bring us stronger teamwork, greater commitment, and outstanding performance as we work together toward achieving our organizational goals.',
      'Wishing you and your families all the best!',
      `${occasion}!`,
    ].join('\n\n');
  }

  if (/\b(campaign|mobilization|target|targets|drive)\b/.test(lower)) {
    const detail = note
      ? ` Additional details: ${toSentenceCase(stripTrailingPunctuation(note))}.`
      : '';
    return [
      aud.greeting,
      `Please be prepared for ${toSentenceCase(stripTrailingPunctuation(primary))}. Ensure that ${aud.group} are well organized, adequately prepared, and ready to actively participate in achieving our targets.${detail}`,
      'Let us start strong, work together, and deliver outstanding results.',
      aud.closing,
      'Thank you.',
    ].join('\n\n');
  }

  if (/\b(meeting|briefing|session|assembly|zoom|teams)\b/.test(lower)) {
    const detail = note ? ` ${toSentenceCase(stripTrailingPunctuation(note))}.` : '';
    return [
      aud.greeting,
      `Please be informed regarding ${stripTrailingPunctuation(primary)}. All concerned staff members are expected to attend on time.${detail}`,
      'Your presence and punctuality are highly appreciated.',
      'Thank you.',
    ].join('\n\n');
  }

  const extra = note ? ` ${toSentenceCase(stripTrailingPunctuation(note))}.` : '';
  return [
    aud.greeting,
    `Please take note of the following regarding ${stripTrailingPunctuation(primary)}.${extra}`,
    aud.closing,
    'Thank you.',
  ].join('\n\n');
}

function buildSubjectDrivenPrompt(rawInput, subject) {
  const cleanSubject = normalizeWhitespace(subject);
  const cleanNote = normalizeWhitespace(rawInput);

  return [
    'You are an executive communications writer for Awash Bank.',
    'PRIMARY RULE: Base the entire message strictly on the SUBJECT line. Treat it as the source of truth for the audience, occasion, topic, and intent.',
    'OPTIONAL CONTEXT RULE: Only incorporate the Short Note if it adds concrete details (like a time, date, or amount) that do not contradict the Subject. If the Short Note is empty or conflicts with the Subject, ignore it.',
    'OUTPUT RULES:',
    '- Return ONLY the final message text (no markdown fences, no commentary, no labels).',
    '- Match the greeting and closing tone to the Subject (e.g., celebratory sign-off for holidays/New Year, action-oriented sign-off for campaigns/meetings).',
    '- Keep paragraphs clean and well-spaced.',
    '',
    'Example (Subject-driven holiday greeting):',
    'Subject: "Happy new year all managers"',
    'Short note: ""',
    'Output:',
    'Happy New Year, Dear Managers!',
    '',
    'Wishing you all a prosperous, successful, and rewarding New Year filled with good health, renewed energy, and remarkable achievements.',
    '',
    'May this new year bring us stronger teamwork, greater commitment, and outstanding performance as we work together toward achieving our organizational goals.',
    '',
    'Wishing you and your families a wonderful New Year!',
    '',
    'Happy New Year!',
    '',
    'Now generate the message for:',
    `Subject: "${cleanSubject || cleanNote}"`,
    `Short note (optional context only): "${cleanSubject ? cleanNote : ''}"`,
  ].join('\n');
}

async function generateWithGemini(rawInput, subject, apiKey) {
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(apiKey)}`;

  const res = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [{ parts: [{ text: buildSubjectDrivenPrompt(rawInput, subject) }] }],
      generationConfig: { temperature: 0.25 },
    }),
  });

  if (!res.ok) throw new Error(`Gemini error ${res.status}`);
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
  if (apiKey) headers.Authorization = `Bearer ${apiKey}`;

  const res = await fetch('https://text.pollinations.ai/openai/chat/completions', {
    method: 'POST',
    headers,
    body: JSON.stringify({
      model: 'openai',
      temperature: 0.25,
      messages: [
        {
          role: 'system',
          content:
            'You write Awash Bank announcements strictly derived from the Subject line. Return only the final message.',
        },
        { role: 'user', content: buildSubjectDrivenPrompt(rawInput, subject) },
      ],
    }),
  });

  if (!res.ok) throw new Error(`Pollinations error ${res.status}`);
  const data = await res.json();
  const cleaned = cleanModelOutput(data?.choices?.[0]?.message?.content || '');
  if (!cleaned) throw new Error('Empty Pollinations response');
  return cleaned;
}

export async function formatAnnouncementMessage(rawInput = '', options = {}) {
  const subject = normalizeWhitespace(options.subject || '');
  const raw = normalizeWhitespace(rawInput);
  if (!subject && !raw) return '';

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
      // Fall through to local fallback
    }
  }

  return fallbackFromSubject(subject, raw);
}
