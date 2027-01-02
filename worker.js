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

async function runProviderChain({
  geminiKey,
  pollinationsKey,
  preferred,
  systemPrompt,
  userPrompt,
  temperature,
  jsonMode,
}) {
  const headers = {
    'Content-Type': 'application/json',
    ...(pollinationsKey ? { Authorization: `Bearer ${pollinationsKey}` } : {}),
  };

  const runGemini = async () => {
    if (!geminiKey) return null;
    for (const model of GEMINI_MODELS) {
      try {
        const res = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(
            geminiKey
          )}`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              systemInstruction: { parts: [{ text: systemPrompt }] },
              contents: [{ parts: [{ text: userPrompt }] }],
              generationConfig: {
                temperature,
                ...(jsonMode ? { responseMimeType: 'application/json' } : {}),
              },
            }),
          }
        );
        if (!res.ok) continue;
        const data = await res.json();
        const rawText =
          data?.candidates?.[0]?.content?.parts
            ?.map((p) => p?.text || '')
            .join('') || '';
        const text = stripMarkdownFences(rawText);
        if (text) return text;
      } catch {
        // try next model
      }
    }
    return null;
  };

  const runPollinations = async () => {
    if (!pollinationsKey) return null;
    for (const model of POLLINATIONS_MODELS) {
      try {
        const res = await fetch('https://gen.pollinations.ai/v1/chat/completions', {
          method: 'POST',
          headers,
          body: JSON.stringify({
            model,
            messages: [
              { role: 'system', content: systemPrompt },
              { role: 'user', content: userPrompt },
            ],
            temperature,
          }),
        });
        if (!res.ok) continue;
        const data = await res.json();
        const rawText = data?.choices?.[0]?.message?.content || '';
        const text = stripMarkdownFences(rawText);
        if (text) return text;
      } catch {
        // try next model
      }
    }
    return null;
  };

  const order =
    preferred === 'pollinations'
      ? [runPollinations, runGemini]
      : [runGemini, runPollinations];

  for (const fn of order) {
    const out = await fn();
    if (out) return out;
  }
  return null;
}

// ============================================================================
// COMMAND 1: ANNOUNCEMENTS (Standalone — no bank/area/letter framing)
// ============================================================================
function sanitizeAnnouncement(text) {
  return stripMarkdownFences(text)
    .replace(/^(output|message|announcement)\s*:\s*/i, '')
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
}

async function handleAnnouncementCommand(body, env, preferred) {
  const subject = normalizeText(body.subject || body.idea || '', MAX_SUBJECT_LEN);
  const note = normalizeText(body.note || '', MAX_NOTE_LEN);
  const previousDraft = normalizeText(body.previousDraft || '', MAX_NOTE_LEN);
  const isExpand = Boolean(body.expand && previousDraft);
  const expandLevel = Math.min(4, Math.max(1, Number(body.expandLevel || 1)));

  if (!subject && !note && !previousDraft) {
    return jsonResponse({ error: 'Subject or idea is required' }, 400);
  }

  const systemPrompt = isExpand
    ? [
        'You rewrite and expand an existing announcement draft into a stronger, broader, more vivid version.',
        'Add richer ideas, deeper appreciation/impact, and 2-3 well-paced paragraphs while staying faithful to the Subject.',
        'Never mention any bank, branch, area, region, or "on behalf of" unless explicitly typed in the Subject or draft.',
        'Never add subject headers, markdown fences, or signature blocks.',
      ].join(' ')
    : [
        'You write short, direct announcements for the exact audience named in the Subject.',
        'Never mention any bank, branch, area, region, or "on behalf of" unless explicitly typed in the Subject or Optional Note.',
        'Never add subject headers, markdown fences, or signature blocks.',
      ].join(' ');

  const userPrompt = isExpand
    ? [
        `Subject: ${subject || previousDraft}`,
        `Expansion round: ${expandLevel}`,
        `Current draft to make stronger, broader, and more impactful:\n${previousDraft}`,
        'Instructions: Keep the core message, elevate the voice, introduce broader themes/angles, and avoid repeating the exact opening sentence.',
      ].join('\n\n')
    : [
        `Subject: ${subject || note}`,
        note && note.toLowerCase() !== subject.toLowerCase()
          ? `Optional Note (use only if directly aligned): ${note}`
          : '',
      ]
        .filter(Boolean)
        .join('\n');

  const raw = await runProviderChain({
    geminiKey: String(env.GEMINI_API_KEY || env.GOOGLE_API_KEY || '').trim(),
    pollinationsKey: String(env.POLLINATIONS_API_KEY || '').trim(),
    preferred,
    systemPrompt,
    userPrompt,
    temperature: isExpand ? 0.75 : 0.35,
    jsonMode: false,
  });

  if (!raw) return jsonResponse({ error: 'AI generation unavailable' }, 502);
  return jsonResponse({ text: sanitizeAnnouncement(raw) }, 200);
}

// ============================================================================
// COMMAND 2: LETTERS (Standalone — formal Awash Bank correspondence + JSON)
// ============================================================================
function deriveLetterFallbackSubject(idea) {
  const lower = String(idea || '').toLowerCase();
  if (/\b(expense|birr|etb|entertain|welfare|allowance)\b/.test(lower)) {
    return 'Request for Approval of Staff Welfare Expenditure';
  }
  if (/\b(audit|auditor)\b/.test(lower) && /\b(handover|handing|transition)\b/.test(lower)) {
    return 'Request for Auditor Assignment for Branch Handover';
  }
  if (/\b(audit|auditor)\b/.test(lower) && /\b(investigat|incident|discrepanc)\b/.test(lower)) {
    return 'Request for Auditor Assignment for Incident Investigation';
  }
  return 'Official Correspondence';
}

function sanitizeLetterBody(rawBody) {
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

function parseLetterPayload(rawText, fallbackIdea) {
  const cleaned = stripMarkdownFences(rawText);
  try {
    const parsed = JSON.parse(cleaned);
    const body = sanitizeLetterBody(parsed?.body || parsed?.text || '');
    const subject = normalizeText(parsed?.subject || '', 120)
      .replace(/^(subject|re)\s*:\s*/i, '')
      .replace(/[.!?]+$/g, '');
    if (body) {
      return {
        subject: subject || deriveLetterFallbackSubject(fallbackIdea),
        body,
      };
    }
  } catch {
    // Fallback to plain text if JSON parsing fails
  }

  return {
    subject: deriveLetterFallbackSubject(fallbackIdea),
    body: sanitizeLetterBody(cleaned),
  };
}

async function handleLetterCommand(body, env, preferred) {
  const idea = normalizeText(body.note || body.subject || body.idea || '', MAX_NOTE_LEN);
  if (!idea) {
    return jsonResponse({ error: 'Core idea or context is required' }, 400);
  }

  const docType = normalizeText(body.docType || 'Official Letter to Branch', 120);
  const language = normalizeText(body.language || 'English', 60);
  const recipientName = normalizeText(body.recipientName || '', 160);
  const recipientAddress = normalizeText(body.recipientAddress || '', 160);
  const branchName = normalizeText(body.branchName || '', 120);
  const managerName = normalizeText(body.managerName || '', 120);
  const bodyParagraphs = body.bodyParagraphs ?? 'Auto';
  const pageCount = body.pageCount ?? 1;

  const paragraphRule =
    bodyParagraphs === 'Auto'
      ? 'Use 2 to 3 crisp, well-structured paragraphs.'
      : `Write EXACTLY ${bodyParagraphs} body paragraph(s).`;

  const systemPrompt = [
    'You are a senior banking correspondence officer at Awash Bank (Ethiopia).',
    'Return ONLY valid JSON {"subject":"...","body":"..."} with no markdown fences.',
    'Never copy raw draft typos or phrasing into "subject".',
  ].join(' ');

  const userPrompt = [
    `Document Type: ${docType}`,
    `Language: ${language}`,
    recipientName ? `Recipient: ${recipientName}` : '',
    recipientAddress ? `Recipient Address: ${recipientAddress}` : '',
    branchName ? `Branch: ${branchName}` : '',
    managerName ? `Sender: ${managerName}` : '',
    `Core Idea & Context: ${idea}`,
    'Rules:',
    '- "subject": Concise, formal, Title Case subject line (max 10 words, no "Subject:" prefix).',
    '- "body": Formal letter paragraphs only; NO Ref. No., Date, TO/FROM, Subject:, greeting ("Dear ..."), or sign-off ("Sincerely,").',
    '- Use first-person singular ("I", "my", "me", "mine"); fix grammar cleanly (e.g., "staff members" or "branch staff", never "staffs").',
    `- ${paragraphRule} Target a clean fit for ${pageCount} A4 page(s).`,
  ]
    .filter(Boolean)
    .join('\n');

  const raw = await runProviderChain({
    geminiKey: String(env.GEMINI_API_KEY || env.GOOGLE_API_KEY || '').trim(),
    pollinationsKey: String(env.POLLINATIONS_API_KEY || '').trim(),
    preferred,
    systemPrompt,
    userPrompt,
    temperature: 0.25,
    jsonMode: true,
  });

  if (!raw) return jsonResponse({ error: 'AI generation unavailable' }, 502);
  const letter = parseLetterPayload(raw, idea);
  return jsonResponse(
    { subject: letter.subject, body: letter.body, text: letter.body },
    200
  );
}

// ============================================================================
// ENTRYPOINT
// ============================================================================
export default {
  async fetch(request, env) {
    const url = new URL(request.url);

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

        const preferred = String(body.preferredProvider || 'auto').toLowerCase();
        const mode = String(body.mode || 'announcement').toLowerCase();

        if (mode === 'letter') {
          return await handleLetterCommand(body, env, preferred);
        }
        return await handleAnnouncementCommand(body, env, preferred);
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
