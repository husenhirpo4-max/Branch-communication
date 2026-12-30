export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (url.pathname === '/api/generate-announcement' && request.method === 'POST') {
      try {
        const body = await request.json();
        const idea = String(body?.idea || '').trim();
        const branchName = String(body?.branchName || '').trim();
        const managerName = String(body?.managerName || '').trim();

        if (!idea) {
          return new Response(JSON.stringify({ error: 'Idea is required' }), {
            status: 400,
            headers: { 'Content-Type': 'application/json' },
          });
        }

        const apiKey = env.GEMINI_API_KEY;
        if (!apiKey) {
          return new Response(JSON.stringify({ error: 'GEMINI_API_KEY not configured' }), {
            status: 500,
            headers: { 'Content-Type': 'application/json' },
          });
        }

        const prompt = [
          'You are a senior banking communications specialist at Awash Bank.',
          'Turn the following raw idea into a clear, concise, authoritative, and polished branch announcement.',
          'Keep it ready to post in a mobile branch feed. Do not include markdown code fences.',
          branchName ? `Branch: ${branchName}` : '',
          managerName ? `Issued by: ${managerName}` : '',
          `Idea: ${idea}`,
        ]
          .filter(Boolean)
          .join('\n');

        const geminiRes = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(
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

        if (!geminiRes.ok) {
          const errText = await geminiRes.text();
          return new Response(JSON.stringify({ error: 'Gemini API failed', detail: errText }), {
            status: 502,
            headers: { 'Content-Type': 'application/json' },
          });
        }

        const data = await geminiRes.json();
        const text =
          data?.candidates?.[0]?.content?.parts
            ?.map((p) => p?.text || '')
            .join('')
            .trim() || '';

        return new Response(JSON.stringify({ text, source: 'gemini' }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      } catch (err) {
        return new Response(JSON.stringify({ error: String(err?.message || err) }), {
          status: 500,
          headers: { 'Content-Type': 'application/json' },
        });
      }
    }

    if (env.ASSETS) {
      return env.ASSETS.fetch(request);
    }

    return new Response('Not found', { status: 404 });
  },
};
