export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (url.pathname === '/api/generate-announcement' && request.method === 'POST') {
      try {
        const body = await request.json();
        const idea = String(body?.idea || '').trim();

        if (!idea) {
          return new Response(JSON.stringify({ error: 'Idea is required' }), {
            status: 400,
            headers: { 'Content-Type': 'application/json' },
          });
        }

        const apiKey = env.GEMINI_API_KEY;
        if (!apiKey) {
          return new Response(JSON.stringify({ error: 'GEMINI_API_KEY not configured in Worker secrets' }), {
            status: 500,
            headers: { 'Content-Type': 'application/json' },
          });
        }

        const prompt = [
          'Rewrite the following branch announcement idea into a clean, polite, professional message.',
          'Follow this exact structure and tone:',
          'Dear All,',
          '',
          '<clear announcement sentence(s)>',
          '',
          'Your presence and punctuality are highly appreciated.',
          '',
          'Thank you.',
          'Do not add markdown code fences, subject lines, or extra headers.',
          `Idea: ${idea}`,
        ].join('\n');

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
