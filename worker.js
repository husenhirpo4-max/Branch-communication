const MODELS = [
  'gemini-2.5-flash',
  'gemini-2.5-flash-lite',
  'gemini-2.0-flash',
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
    .trim();
}

function buildPrompt(body, idea) {
  const provided = String(body?.prompt || '').trim();
  if (provided) return provided;
  const branchName = String(body?.branchName || '').trim();
  const managerName = String(body?.managerName || '').trim();
  return [
    'You are an executive banking communications writer for Awash Bank.',
    'Rewrite the user idea into a polished, conceptual, professional announcement.',
    'Rules:',
    '- Match the salutation to the audience in the idea (e.g. "Dear All Managers," if managers are mentioned; otherwise "Dear All,").',
    '- Write 2 to 3 clear, concise paragraphs with strong leadership/action expectations.',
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

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const apiKey = (env.GEMINI_API_KEY || env.GOOGLE_API_KEY || '').trim();

    if (url.pathname === '/api/ai-status' && request.method === 'GET') {
      return jsonResponse({
        ok: true,
        hasGeminiKey: Boolean(apiKey),
        keySource: env.GEMINI_API_KEY
          ? 'GEMINI_API_KEY'
          : env.GOOGLE_API_KEY
          ? 'GOOGLE_API_KEY'
          : 'none',
        models: MODELS,
      });
    }

    if (url.pathname === '/api/generate-announcement' && request.method === 'POST') {
      try {
        const body = await request.json().catch(() => ({}));
        const idea = String(body?.idea || '').trim();

        if (!idea) {
          return jsonResponse({ error: 'Idea is required' }, 400);
        }

        if (!apiKey) {
          return jsonResponse(
            {
              error:
                'Worker is running without GEMINI_API_KEY in env. Check Cloudflare Worker Settings -> Variables and secrets (and Version/Environment bindings).',
            },
            500
          );
        }

        const prompt = buildPrompt(body, idea);
        const errors = [];

        for (const model of MODELS) {
          const geminiRes = await fetch(
            `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(
              apiKey
            )}`,
            {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                contents: [{ parts: [{ text: prompt }] }],
              }),
            }
          );

          if (geminiRes.ok) {
            const data = await geminiRes.json();
            const rawText =
              data?.candidates?.[0]?.content?.parts
                ?.map((p) => p?.text || '')
                .join('') || '';
            const text = stripMarkdownFences(rawText);

            if (text) {
              return jsonResponse({ text, source: 'gemini', model }, 200);
            }
            errors.push(`${model}: empty response`);
          } else {
            const errText = await geminiRes.text().catch(() => '');
            errors.push(`${model} (${geminiRes.status}): ${errText.slice(0, 180)}`);
          }
        }

        return jsonResponse(
          { error: `Gemini API failed across models: ${errors.join(' | ')}` },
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
