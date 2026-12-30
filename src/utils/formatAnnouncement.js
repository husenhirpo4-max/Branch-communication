const DEFAULT_ENDPOINT = '/api/generate-announcement';
const DEFAULT_TIMEOUT_MS = 12000;

const normalizeWhitespace = (text = '') =>
  String(text || '').replace(/\s+/g, ' ').trim();

const stripTrailingPunctuation = (text = '') =>
  normalizeWhitespace(text).replace(/[.!?\s]+$/g, '').trim();

const toSentenceCase = (text = '') => {
  const clean = normalizeWhitespace(text);
  if (!clean) return '';
  return clean.charAt(0).toUpperCase() + clean.slice(1);
};

function cleanModelOutput(text = '') {
  return String(text || '')
    .replace(/^```[a-zA-Z]*\n?/g, '')
    .replace(/\n?```$/g, '')
    .replace(/^(output|message|announcement)\s*:\s*/i, '')
    .trim();
}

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

function extractAudience(primary = '') {
  const lower = primary.toLowerCase();

  if (/\b(branch managers?|all managers|managers?)\b/.test(lower)) {
    return {
      isManagers: true,
      greeting: 'Dear All Branch Managers,',
      managerGreeting: 'Dear All Managers,',
      group: 'your respective teams',
      closing: 'Your leadership, alignment, and commitment are highly appreciated.',
    };
  }

  if (/\b(supervisors?|team leads?|leads?)\b/.test(lower)) {
    return {
      isManagers: false,
      greeting: 'Dear Team Leads,',
      managerGreeting: 'Dear Team Leads,',
      group: 'your teams',
      closing: 'Your coordination and leadership are highly appreciated.',
    };
  }

  return {
    isManagers: false,
    greeting: 'Dear All,',
    managerGreeting: 'Dear All,',
    group: 'all concerned staff members',
    closing: 'Your cooperation and support are highly appreciated.',
  };
}

function localFallback(subject = '', note = '') {
  const cleanSubject = normalizeWhitespace(subject);
  const cleanNote = normalizeWhitespace(note);
  const primary = cleanSubject || cleanNote;
  if (!primary) return '';

  const lower = primary.toLowerCase();
  const aud = extractAudience(primary);
  const noteBlock =
    cleanSubject && cleanNote
      ? `\n\n${toSentenceCase(stripTrailingPunctuation(cleanNote))}.`
      : '';

  if (
    /\b(welcome|onboard)\b/.test(lower) &&
    /\b(meeting|briefing|session|assembly)\b/.test(lower)
  ) {
    return [
      aud.greeting,
      `You are all warmly welcome to today’s meeting. Your presence, active participation, and valuable contributions are highly appreciated.${noteBlock}`,
      'Let us have a productive and fruitful discussion focused on our priorities, challenges, and strategies for achieving better results.',
      'Once again, welcome everyone!',
    ].join('\n\n');
  }

  if (/\b(welcome|onboard|onboarding|join|joined)\b/.test(lower)) {
    return [
      aud.isManagers
        ? 'A Warm Welcome to All Branch Managers!'
        : `A Warm Welcome to ${toSentenceCase(stripTrailingPunctuation(primary))}!`,
      'Dear All,',
      `You are all warmly welcome. We are delighted to have you here. Let us continue working together with strong commitment, teamwork, accountability, and a shared vision of achieving outstanding results.${noteBlock}`,
      'Wishing everyone a productive and successful engagement!',
      'Welcome aboard!',
    ].join('\n\n');
  }

  if (/\b(new year|happy new year|eid|christmas|holiday|greetings?)\b/.test(lower)) {
    const isNewYear = /\bnew year\b/.test(lower);
    const occasion = /eid/i.test(lower)
      ? 'Eid Mubarak'
      : /christmas/i.test(lower)
        ? 'Merry Christmas'
        : 'Happy New Year';
    const salutation = isNewYear
      ? aud.isManagers
        ? 'Happy New Year, Dear Managers!'
        : 'Happy New Year, Dear Colleagues!'
      : `${occasion}, ${aud.greeting.replace(',', '!')}`;

    return [
      salutation,
      `Wishing you all a prosperous, successful, and rewarding ${
        isNewYear ? 'New Year' : stripTrailingPunctuation(primary)
      } filled with good health, renewed energy, and remarkable achievements.${noteBlock}`,
      'May this bring us stronger teamwork, greater commitment, and outstanding performance as we work together toward achieving our organizational goals.',
      'Wishing you and your families a wonderful New Year!',
      `${occasion}!`,
    ].join('\n\n');
  }

  if (/\b(campaign|mobilization|target|targets|drive)\b/.test(lower)) {
    return [
      aud.managerGreeting,
      `Please be prepared for ${toSentenceCase(stripTrailingPunctuation(primary))}. Ensure that ${aud.group} are well organized, adequately prepared, and ready to actively participate in achieving our targets.${noteBlock}`,
      'Let us start strong, work together, and deliver outstanding results.',
      aud.closing,
      'Thank you.',
    ].join('\n\n');
  }

  if (/\b(meeting|briefing|session|assembly|zoom|teams)\b/.test(lower)) {
    return [
      aud.managerGreeting,
      `Please be informed regarding ${stripTrailingPunctuation(primary)}. All concerned participants are expected to attend on time.${noteBlock}`,
      'Your presence and punctuality are highly appreciated.',
      'Thank you.',
    ].join('\n\n');
  }

  return [
    aud.greeting,
    `We are sharing this announcement regarding ${stripTrailingPunctuation(primary)}.${noteBlock}`,
    aud.closing,
    'Thank you.',
  ].join('\n\n');
}

async function fetchWithTimeout(url, init = {}, timeoutMs = DEFAULT_TIMEOUT_MS) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

async function callWorkerEndpoint(endpoint, payload, timeoutMs) {
  const res = await fetchWithTimeout(
    endpoint,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    },
    timeoutMs
  );

  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data?.text) {
    throw new Error(data?.error || `Worker route error ${res.status}`);
  }

  return {
    text: cleanModelOutput(data.text),
    source: data.source || 'worker',
    model: data.model || null,
    errors: Array.isArray(data.errors) ? data.errors : [],
  };
}

function buildDirectPrompt(subject, note) {
  return [
    'You are an executive communications writer for Awash Bank.',
    'Treat the SUBJECT as the primary prompt. Write a warm, grammatically flawless, conceptual announcement.',
    'Only include Optional Note details if they add concrete facts without contradicting the Subject.',
    'Return ONLY the final announcement text (no markdown fences, no labels, no signatures).',
    `Subject: "${subject}"`,
    `Optional Note: "${note}"`,
  ].join('\n');
}

async function tryDirectClientProviders(subject, note, options, errors) {
  const geminiKey =
    options.geminiApiKey || getEnvValue(['VITE_GEMINI_API_KEY']);
  const pollinationsKey =
    options.pollinationsApiKey || getEnvValue(['VITE_POLLINATIONS_API_KEY']);

  if (geminiKey) {
    try {
      const res = await fetchWithTimeout(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(geminiKey)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{ parts: [{ text: buildDirectPrompt(subject, note) }] }],
            generationConfig: { temperature: 0.4 },
          }),
        },
        options.timeoutMs || DEFAULT_TIMEOUT_MS
      );
      if (!res.ok) throw new Error(`Gemini ${res.status}`);
      const data = await res.json();
      const text = cleanModelOutput(
        data?.candidates?.[0]?.content?.parts?.map((p) => p?.text || '').join('')
      );
      if (text) return { text, source: 'gemini-direct', model: 'gemini-2.5-flash' };
      errors.push('gemini-direct: empty response');
    } catch (err) {
      errors.push(`gemini-direct: ${err?.message || 'failed'}`);
    }
  }

  if (pollinationsKey) {
    try {
      const res = await fetchWithTimeout(
        'https://text.pollinations.ai/openai/chat/completions',
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${pollinationsKey}`,
          },
          body: JSON.stringify({
            model: 'openai',
            temperature: 0.4,
            messages: [
              {
                role: 'system',
                content: 'You write executive announcements for Awash Bank. Return only plain text.',
              },
              { role: 'user', content: buildDirectPrompt(subject, note) },
            ],
          }),
        },
        options.timeoutMs || DEFAULT_TIMEOUT_MS
      );
      if (!res.ok) throw new Error(`Pollinations ${res.status}`);
      const data = await res.json();
      const text = cleanModelOutput(data?.choices?.[0]?.message?.content || '');
      if (text) return { text, source: 'pollinations-direct', model: 'openai' };
      errors.push('pollinations-direct: empty response');
    } catch (err) {
      errors.push(`pollinations-direct: ${err?.message || 'failed'}`);
    }
  }

  return null;
}

export async function formatAnnouncementMessage(rawInput = '', options = {}) {
  const subject = normalizeWhitespace(options.subject || '');
  const note = normalizeWhitespace(rawInput);
  const idea = subject || note;

  if (!idea) {
    return options.returnMeta
      ? { text: '', source: 'none', model: null, errors: [] }
      : '';
  }

  const endpoint = options.endpoint || DEFAULT_ENDPOINT;
  const timeoutMs = options.timeoutMs || DEFAULT_TIMEOUT_MS;
  const errors = [];

  const payload = {
    subject,
    note,
    idea,
    branchName: normalizeWhitespace(options.branchName || ''),
    managerName: normalizeWhitespace(options.managerName || ''),
    preferredProvider: options.preferredProvider || 'auto',
  };

  try {
    const result = await callWorkerEndpoint(endpoint, payload, timeoutMs);
    if (result.text) {
      return options.returnMeta ? result : result.text;
    }
    errors.push('Worker returned empty text');
  } catch (err) {
    errors.push(err?.message || 'Worker endpoint unreachable');
  }

  if (options.allowDirectClientFallback) {
    const direct = await tryDirectClientProviders(subject, note, options, errors);
    if (direct) {
      const result = { ...direct, errors };
      return options.returnMeta ? result : result.text;
    }
  }

  if (options.throwOnError) {
    throw new Error(errors.join(' | '));
  }

  const text = localFallback(subject, note);
  return options.returnMeta
    ? { text, source: 'fallback', model: null, errors }
    : text;
}
