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

function jsonResponse(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json',
      'Cache-Control': 'no-store',
    },
  });
}

function stripMarkdownFences(text) {
  return String(text || '')
    .replace(/^```[a-zA-Z]*\n?/g, '')
    .replace(/\n?```$/g, '')
    .replace(/^(output|message|announcement)\s*:\s*/i, '')
    .trim();
}

function normalizeText(value) {
  return String(value || '').replace(/\s+/g, ' ').trim();
}

function buildPrompt(body) {
  const subject = normalizeText(body?.subject || body?.idea || '');
  const optionalNote = normalizeText(body?.note || '');
  const branchName = normalizeText(body?.branchName || '');
  const managerName = normalizeText(body?.managerName || '');

  return [
    'You are an executive banking communications writer for Awash Bank.',
    'PRIMARY RULE: Treat the Subject as the main prompt and source of truth for audience, occasion, tone, and intent.',
    'OPTIONAL CONTEXT RULE: Only include concrete details from Optional Note (such as dates, times, venues, targets, or instructions) if they fit the Subject without contradicting it. If empty or conflicting, ignore it.',
    'Output rules:',
    '- Return ONLY the final announcement text (no markdown fences, no subject labels, no commentary, no signatures).',
    '- Write warm, polished, grammatically flawless, conceptual paragraphs separated by blank lines.',
    '- Adapt the greeting and closing naturally to the occasion (e.g., celebratory for New Year/holidays, welcoming for meetings/onboarding, action-oriented for campaigns/directives).',
    '- Never paste the raw Subject awkwardly into a robotic line like "Please be informed regarding [Subject]".',
    '',
    'Style reference 1 (Welcome to meeting):',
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
    'Style reference 2 (New Year):',
    'Subject: "Happy new year all managers"',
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
    branchName ? `Branch: ${branchName}` : '',
    managerName ? `Sender: ${managerName}` : '',
    `Subject: ${subject}`,
    `Optional Note: ${optionalNote}`,
  ]
    .filter(Boolean)
    .join('\n');
}

async function callGemini(apiKey, prompt) {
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
            generationConfig: { temperature: 0.4 },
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
        errors.push(`${model} (${res.status}): ${errText.slice(0, 160)}`);
      }
    } catch (err) {
      errors.push(`${model}: ${String(err?.message || err)}`);
    }
  }
  return { ok: false, error: errors.join(' | ') };
}

async function callPollinations(apiKey, prompt) {
  const errors = [];
  const headers = {
    'Content-Type': 'application/json',
    ...(apiKey ? { Authorization: `Bearer ${apiKey}` } : {}),
  };

  for (const model of POLLINATIONS_MODELS) {
    try {
      const res = await fetch('https://gen.pollinations.ai/v1/chat/completions', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          model,
          messages: [
            {
              role: 'system',
              content:
                'You are an executive banking communications writer for Awash Bank. Output clean plain text only without markdown fences.',
            },
            { role: 'user', content: prompt },
          ],
          temperature: 0.4,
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
        errors.push(`${model} (${res.status}): ${errText.slice(0, 160)}`);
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

    if (url.pathname === '/api/ai-status' && request.method === 'GET') {
      return jsonResponse({
        ok: true,
        hasGeminiKey: Boolean(geminiKey),
        geminiKeySource: env.GEMINI_API_KEY
          ? 'GEMINI_API_KEY'
          : env.GOOGLE_API_KEY
          ? 'GOOGLE_API_KEY'
          : 'none',
        hasPollinationsKey: Boolean(pollinationsKey),
        pollinationsKeySource: pollinationsKey ? 'POLLINATIONS_API_KEY' : 'none',
        providers: ['gemini', 'pollinations', 'local'],
        geminiModels: GEMINI_MODELS,
        pollinationsModels: POLLINATIONS_MODELS,
      });
    }

    if (url.pathname === '/api/generate-announcement' && request.method === 'POST') {
      try {
        const body = await request.json().catch(() => ({}));
        const subject = normalizeText(body?.subject || '');
        const note = normalizeText(body?.note || '');
        const idea = normalizeText(body?.idea || subject || note);

        if (!idea) {
          return jsonResponse({ error: 'Subject or idea is required' }, 400);
        }

        const prompt = buildPrompt({ ...body, subject: subject || idea, note });
        const preferred = String(body?.preferredProvider || 'auto').toLowerCase();
        const errors = [];

        const runGemini = async () => {
          if (!geminiKey) {
            errors.push('gemini: missing GEMINI_API_KEY in env');
            return null;
          }
          const out = await callGemini(geminiKey, prompt);
          if (out.ok) return out;
          errors.push(`gemini: ${out.error}`);
          return null;
        };

        const runPollinations = async () => {
          if (!pollinationsKey) {
            errors.push('pollinations: missing POLLINATIONS_API_KEY in env');
            return null;
          }
          const out = await callPollinations(pollinationsKey, prompt);
          if (out.ok) return out;
          errors.push(`pollinations: ${out.error}`);
          return null;
        };

        const order =
          preferred === 'pollinations'
            ? [runPollinations, runGemini]
            : [runGemini, runPollinations];

        for (const fn of order) {
          const result = await fn();
          if (result) {
            return jsonResponse(
              {
                text: result.text,
                source: result.provider,
                model: result.model,
              },
              200
            );
          }
        }

        return jsonResponse(
          {
            error: `AI providers failed: ${errors.join(' || ')}`,
            hasGeminiKey: Boolean(geminiKey),
            hasPollinationsKey: Boolean(pollinationsKey),
          },
          502
        );
      } catch (err) {
        return jsonResponse({ error: String(err?.message || err) }, 500);
      }
    }

    if (env.ASSETS) {
      return env.ASSETS.fetch(request);
    }

    return new Response('Not found', { status: 404 });
  },
};
