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
    'Treat the SUBJECT below as the primary prompt. Write a polished, grammatically flawless, conceptual, and context-appropriate announcement.',
    'If Optional Context is provided and adds concrete details (dates, times, targets, locations, or instructions) that fit the Subject, weave them in naturally. If it is empty or conflicts with the Subject, ignore it.',
    'Formatting rules:',
    '- Return ONLY the final message text (no markdown fences, no labels, no explanations).',
    '- Adapt the greeting, body depth, and closing to the actual intent of the Subject (celebratory for holidays/welcomes, action-oriented for campaigns/meetings, formal for directives).',
    '- Keep paragraphs clean and separated by blank lines.',
    '',
    `Subject Prompt: "${cleanSubject || cleanNote}"`,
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
      generationConfig: { temperature: 0.45 },
    }),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`Gemini ${res.status}: ${errText.slice(0, 140)}`);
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
      temperature: 0.45,
      messages: [
        {
          role: 'system',
          content:
            'You are an executive communications writer for Awash Bank. Generate a grammatically flawless, conceptual announcement from the Subject prompt. Return only the final message.',
        },
        { role: 'user', content: buildAiPrompt(subject, optionalNote) },
      ],
    }),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`Pollinations ${res.status}: ${errText.slice(0, 140)}`);
  }

  const data = await res.json();
  const cleaned = cleanModelOutput(data?.choices?.[0]?.message?.content || '');
  if (!cleaned) throw new Error('Empty Pollinations response');
  return cleaned;
}

function emergencyFallback(subject = '', optionalNote = '') {
  const primary = normalizeWhitespace(subject || optionalNote);
  if (!primary) return '';

  const lower = primary.toLowerCase();
  const isManagers = /\b(managers?|branch managers?)\b/.test(lower);
  const greeting = isManagers ? 'Dear All Managers,' : 'Dear All,';
  const noteLine =
    subject && optionalNote
      ? ` ${toSentenceCase(stripTrailingPunctuation(optionalNote))}.`
      : '';

  return [
    `${toSentenceCase(stripTrailingPunctuation(primary))}`,
    greeting,
    `Please take note of this announcement regarding ${stripTrailingPunctuation(primary)}.${noteLine}`,
    isManagers
      ? 'Your leadership, alignment, and commitment are highly appreciated.'
      : 'Your cooperation and support are highly appreciated.',
    'Thank you.',
  ].join('\n\n');
}

export async function formatAnnouncementMessage(rawInput = '', options = {}) {
  const subject = normalizeWhitespace(options.subject || '');
  const optionalNote = normalizeWhitespace(rawInput);
  if (!subject && !optionalNote) return '';

  const geminiKey =
    options.geminiApiKey ||
    getEnvValue(['VITE_GEMINI_API_KEY', 'GEMINI_API_KEY']);
  const pollinationsKey =
    options.pollinationsApiKey ||
    getEnvValue(['VITE_POLLINATIONS_API_KEY', 'POLLINATIONS_API_KEY']);

  const failures = [];

  if (geminiKey) {
    try {
      return await generateWithGemini(subject, optionalNote, geminiKey);
    } catch (err) {
      failures.push(err?.message || 'Gemini failed');
    }
  } else {
    failures.push('Missing VITE_GEMINI_API_KEY');
  }

  if (pollinationsKey) {
    try {
      return await generateWithPollinations(subject, optionalNote, pollinationsKey);
    } catch (err) {
      failures.push(err?.message || 'Pollinations failed');
    }
  } else {
    failures.push('Missing VITE_POLLINATIONS_API_KEY');
  }

  if (options.throwOnError) {
    throw new Error(failures.join(' | '));
  }

  return emergencyFallback(subject, optionalNote);
}
