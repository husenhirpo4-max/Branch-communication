const GEMINI_MODELS = [
  'gemini-2.5-flash',
  'gemini-2.5-flash-lite',
  'gemini-2.0-flash',
];

const POLLINATIONS_MODELS = [
  'openai',
  'openai-fast',
  'gemini',
];

const MAX_SUBJECT_LEN = 240;
const MAX_NOTE_LEN = 2000;
const RATE_LIMIT_WINDOW_MS = 60_000;
const RATE_LIMIT_MAX_REQUESTS = 20;

// Best-effort per-isolate rate limiter
const rateBuckets = new Map();

function jsonResponse(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json',
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
    },
  });
}

function stripMarkdownFences(text) {
  return String(text || '')
    .replace(/^```[a-zA-Z]*\n?/g, '')
    .replace(/\n?```$/g, '')
    .replace(/^(output|message|announcement|letter)\s*:\s*/i, '')
    .trim();
}

function normalizeText(value, maxLen = 500) {
  return String(value || '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLen);
}

function getClientIp(request) {
  return (
    request.headers.get('CF-Connecting-IP') ||
    request.headers.get('X-Forwarded-For')?.split(',')[0]?.trim() ||
    'unknown'
  );
}

function checkRateLimit(key) {
  const now = Date.now();
  const entry = rateBuckets.get(key);

  if (!entry || now - entry.windowStart >= RATE_LIMIT_WINDOW_MS) {
    rateBuckets.set(key, { windowStart: now, count: 1 });
    return { allowed: true, retryAfterSec: 0 };
  }

  if (entry.count >= RATE_LIMIT_MAX_REQUESTS) {
    const retryAfterSec = Math.max(
      1,
      Math.ceil((RATE_LIMIT_WINDOW_MS - (now - entry.windowStart)) / 1000)
    );
    return { allowed: false, retryAfterSec };
  }

  entry.count += 1;
  return { allowed: true, retryAfterSec: 0 };
}

function isRequestAuthorized(request, url, env) {
  const requiredToken = String(env.AI_ENDPOINT_TOKEN || '').trim();
  if (requiredToken) {
    const provided = String(request.headers.get('X-App-Token') || '').trim();
    if (provided !== requiredToken) {
      return { ok: false, status: 401, error: 'Unauthorized' };
    }
  }

  const origin = request.headers.get('Origin');
  const referer = request.headers.get('Referer');
  const allowedOrigins = String(env.ALLOWED_ORIGINS || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);

  if (origin) {
    const matchesSelf = origin === url.origin;
    const matchesAllowlist = allowedOrigins.includes(origin);
    if (!matchesSelf && !matchesAllowlist) {
      return { ok: false, status: 403, error: 'Forbidden origin' };
    }
  } else if (referer) {
    try {
      const refUrl = new URL(referer);
      const matchesSelf = refUrl.origin === url.origin;
      const matchesAllowlist = allowedOrigins.includes(refUrl.origin);
      if (!matchesSelf && !matchesAllowlist) {
        return { ok: false, status: 403, error: 'Forbidden referer' };
      }
    } catch {
      return { ok: false, status: 403, error: 'Invalid referer' };
    }
  }

  return { ok: true };
}

function buildAnnouncementPrompt(body) {
  const subject = normalizeText(body?.subject || body?.idea || '', MAX_SUBJECT_LEN);
  const optionalNote = normalizeText(body?.note || '', MAX_NOTE_LEN);

  return [
    'Write a clean, direct announcement based ONLY on the Subject.',
    'Strict rules:',
    '- Return ONLY the final announcement text (no markdown fences, no subject labels, no commentary, no sign-offs).',
    '- Do NOT add bank names, branches, regions, areas, cities, or "on behalf of ..." unless explicitly written in Subject or Optional Note.',
    '- Do NOT invent dates, times, venues, or extra context.',
    '- Keep it warm, natural, concise, and ready to post.',
    optionalNote
      ? `Optional Note (use only if directly aligned with Subject): ${optionalNote}`
      : '',
    `Subject: ${subject}`,
  ]
    .filter(Boolean)
    .join('\n');
}

function sanitizeAnnouncementOutput(text) {
  let out = stripMarkdownFences(text);
  out = out
    .replace(
      /^(?:warm\s+)?greetings?\s+from\s+[^\n.]+[.!]\s*(?:on\s+behalf\s+of\s+[^\n.]+[.!]\s*)?/i,
      ''
    )
    .replace(
      /^on\s+behalf\s+of\s+(?:the\s+)?[^\n,.]+(?:area|region|district|branch)[^\n.]*[.!]\s*/i,
      ''
    )
    .replace(/\n{3,}/g, '\n\n')
    .trim();
  return out;
}

function deriveFallbackSubject(idea) {
  const lower = String(idea || '').toLowerCase();
  if (/\b(expense|birr|etb|entertain|welfare|allowance)\b/.test(lower)) {
    return 'Request for Approval of Staff Welfare Expenditure';
  }
  if (/\b(audit|auditor)\b/.test(lower) && /\b(handover|handing|taking over|transition)\b/.test(lower)) {
    return 'Request for Auditor Assignment for Branch Handover';
  }
  if (/\b(audit|auditor)\b/.test(lower) && /\b(investigat|incident|discrepanc)\b/.test(lower)) {
    return 'Request for Auditor Assignment for Incident Investigation';
  }
  return 'Official Correspondence';
}

function sanitizeLetterBodyOnly(rawBody) {
  let text = String(rawBody || '')
    .replace(/\r\n/g, '\n')
    .replace(/^```[a-zA-Z]*\n?/g, '')
    .replace(/\n?```$/g, '')
    .trim();

  const lines = text.split('\n');
  const filtered = [];
  let skippingHeader = true;
  for (const line of lines) {
    const t = line.trim();
    if (skippingHeader) {
      if (
        !t ||
        /^(ref\.?\s*no\.?|date|to|from|subject|re)\s*:/i.test(t) ||
        /^(dear|hello|hi|greetings)\b/i.test(t)
      ) {
        continue;
      }
      skippingHeader = false;
    }
    if (/^(dear|hello|hi|greetings)\b[^\n]*,?\s*$/i.test(t)) continue;
    filtered.push(line);
  }

  text = filtered.join('\n').trim();
  text = text.replace(
    /\n+(?:sincerely|yours\s+(?:faithfully|truly)|regards|ከሰላምታ ጋር|nagaa wajjin),?\s*[\s\S]*$/i,
    ''
  );
  return text.replace(/\n{3,}/g, '\n\n').trim();
}

function parseLetterJson(rawText, fallbackIdea) {
  const cleaned = stripMarkdownFences(rawText);
  try {
    const parsed = JSON.parse(cleaned);
    const body = sanitizeLetterBodyOnly(parsed?.body || parsed?.text || '');
    const subject = normalizeText(parsed?.subject || '', 120)
      .replace(/^(subject|re)\s*:\s*/i, '')
      .replace(/[.!?]+$/g, '');
    if (body) {
      return {
        subject: subject || deriveFallbackSubject(fallbackIdea),
        body,
      };
    }
  } catch {
    // Fallback if model returned plain text
  }

  const body = sanitizeLetterBodyOnly(cleaned);
  return {
    subject: deriveFallbackSubject(fallbackIdea),
    body,
  };
}

function buildLetterPrompt(body) {
  const idea = normalizeText(
    body?.note || body?.subject || body?.idea || '',
    MAX_NOTE_LEN
  );
  const docType = normalizeText(body?.docType || 'Official Letter to Branch', 120);
  const language = normalizeText(body?.language || 'English', 60);
  const recipientName = normalizeText(body?.recipientName || '', 160);
  const recipientAddress = normalizeText(body?.recipientAddress || '', 160);
  const branchName = normalizeText(body?.branchName || '', 120);
  const managerName = normalizeText(body?.managerName || '', 120);
  const bodyParagraphs = body?.bodyParagraphs ?? 'Auto';
  const pageCount = body?.pageCount ?? 1;

  const paragraphRule =
    bodyParagraphs === 'Auto'
      ? 'Use 2 to 3 crisp, well-structured paragraphs.'
      : `Write EXACTLY ${bodyParagraphs} body paragraph(s).`;

  return [
    'You are an executive banking correspondence writer for Awash Bank (Ethiopia).',
    'The user gives a raw core idea/context describing what the letter should achieve. Do NOT copy raw wording, typos, or draft phrasing into the Subject.',
    'Return ONLY valid JSON with two keys: "subject" and "body" (no markdown fences).',
    '- "subject": Concise, formal, grammatically polished executive subject line (max 10 words, Title Case, no "Subject:" prefix).',
    `- "body": Formal letter body in ${language} for a ${docType}.`,
    '  * Do NOT include Ref. No., Date, TO/FROM, Recipient address, "Subject:", greeting ("Dear ..."), or sign-off ("Sincerely,").',
    '  * Use first-person singular ("I", "my", "me", "mine") for the single sender; fix grammar cleanly (e.g., "staff members" or "branch staff", never "staffs").',
    `  * ${paragraphRule} Target a clean fit for ${pageCount} A4 page(s).`,
    recipientName ? `Recipient: ${recipientName}` : '',
    recipientAddress ? `Recipient address: ${recipientAddress}` : '',
    branchName ? `Branch: ${branchName}` : '',
    managerName ? `Sender: ${managerName}` : '',
    `Core Idea & Context: ${idea}`,
  ]
    .filter(Boolean)
    .join('\n');
}

function buildPrompt(body) {
  if (String(body?.mode || '').toLowerCase() === 'letter') {
    return buildLetterPrompt(body);
  }
  return buildAnnouncementPrompt(body);
}

async function callGemini(apiKey, prompt, isLetter) {
  const errors = [];
  for (const model of GEMINI_MODELS) {
    try {
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(
          apiKey
        )}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{ parts: [{ text: prompt }] }],
            generationConfig: {
              temperature: isLetter ? 0.25 : 0.35,
              ...(isLetter ? { responseMimeType: 'application/json' } : {}),
            },
          }),
        }
      );
      if (res.ok) {
        const data = await res.json();
        const rawText =
          data?.candidates?.[0]?.content?.parts
            ?.map((p) => p?.text || '')
            .join('') || '';
        const text = stripMarkdownFences(rawText);
        if (text) return { ok: true, text, provider: 'gemini', model };
        errors.push(`${model}: empty response`);
      } else {
        const errText = await res.text().catch(() => '');
        errors.push(`${model} (${res.status}): ${errText.slice(0, 120)}`);
      }
    } catch (err) {
      errors.push(`${model}: ${String(err?.message || err)}`);
    }
  }
  return { ok: false, error: errors.join(' | ') };
}

async function callPollinations(apiKey, prompt, isLetter) {
  const errors = [];
  const headers = {
    'Content-Type': 'application/json',
    ...(apiKey ? { Authorization: `Bearer ${apiKey}` } : {}),
  };

  const systemContent = isLetter
    ? 'You are a senior banking correspondence officer at Awash Bank. Return valid JSON {"subject":"...","body":"..."} only.'
    : 'You write short, direct announcements strictly from the given Subject. Never add bank names, areas, branches, or sign-offs unless explicitly requested.';

  for (const model of POLLINATIONS_MODELS) {
    try {
      const res = await fetch('https://gen.pollinations.ai/v1/chat/completions', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          model,
          messages: [
            { role: 'system', content: systemContent },
            { role: 'user', content: prompt },
          ],
          temperature: isLetter ? 0.25 : 0.35,
        }),
      });
      if (res.ok) {
        const data = await res.json();
        const rawText = data?.choices?.[0]?.message?.content || '';
        const text = stripMarkdownFences(rawText);
        if (text) return { ok: true, text, provider: 'pollinations', model };
        errors.push(`${model}: empty response`);
      } else {
        const errText = await res.text().catch(() => '');
        errors.push(`${model} (${res.status}): ${errText.slice(0, 120)}`);
      }
    } catch (err) {
      errors.push(`${model}: ${String(err?.message || err)}`);
    }
  }
  return { ok: false, error: errors.join(' | ') };
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const geminiKey = String(env.GEMINI_API_KEY || env.GOOGLE_API_KEY || '').trim();
    const pollinationsKey = String(env.POLLINATIONS_API_KEY || '').trim();

    if (url.pathname === '/api/generate-announcement') {
      if (request.method !== 'POST') {
        return jsonResponse({ error: 'Method not allowed' }, 405);
      }

      const auth = isRequestAuthorized(request, url, env);
      if (!auth.ok) {
        return jsonResponse({ error: auth.error }, auth.status);
      }

      const ip = getClientIp(request);
      const rate = checkRateLimit(`gen:${ip}`);
      if (!rate.allowed) {
        return new Response(JSON.stringify({ error: 'Rate limit exceeded' }), {
          status: 429,
          headers: {
            'Content-Type': 'application/json',
            'Retry-After': String(rate.retryAfterSec),
            'Cache-Control': 'no-store',
            'X-Content-Type-Options': 'nosniff',
          },
        });
      }

      try {
        const body = await request.json().catch(() => null);
        if (!body || typeof body !== 'object') {
          return jsonResponse({ error: 'Invalid JSON body' }, 400);
        }

        const subject = normalizeText(body.subject || '', MAX_SUBJECT_LEN);
        const note = normalizeText(body.note || '', MAX_NOTE_LEN);
        const idea = normalizeText(body.idea || subject || note, MAX_SUBJECT_LEN);

        if (!idea) {
          return jsonResponse({ error: 'Subject or idea is required' }, 400);
        }

        const isLetter = String(body.mode || '').toLowerCase() === 'letter';
        const prompt = buildPrompt({ ...body, subject: subject || idea, note });
        const preferred = String(body.preferredProvider || 'auto').toLowerCase();

        const runGemini = async () => {
          if (!geminiKey) return null;
          const out = await callGemini(geminiKey, prompt, isLetter);
          return out.ok ? out : null;
        };

        const runPollinations = async () => {
          if (!pollinationsKey) return null;
          const out = await callPollinations(pollinationsKey, prompt, isLetter);
          return out.ok ? out : null;
        };

        const order =
          preferred === 'pollinations'
            ? [runPollinations, runGemini]
            : [runGemini, runPollinations];

        for (const fn of order) {
          const result = await fn();
          if (result) {
            if (isLetter) {
              const letter = parseLetterJson(result.text, idea);
              return jsonResponse(
                { subject: letter.subject, body: letter.body, text: letter.body },
                200
              );
            }
            const cleanAnnouncement = sanitizeAnnouncementOutput(result.text);
            return jsonResponse({ text: cleanAnnouncement }, 200);
          }
        }

        return jsonResponse({ error: 'AI generation unavailable' }, 502);
      } catch {
        return jsonResponse({ error: 'Internal generation error' }, 500);
      }
    }

    if (env.ASSETS) {
      return env.ASSETS.fetch(request);
    }

    return new Response('Not found', { status: 404 });
  },
};
