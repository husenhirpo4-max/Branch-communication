const DEFAULT_ENDPOINT = '/api/generate-announcement';
const DEFAULT_TIMEOUT_MS = 15000;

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
    .replace(/^(output|message|announcement|letter)\s*:\s*/i, '')
    .trim();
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

function deriveConceptualFallbackSubject(text = '') {
  const lower = String(text || '').toLowerCase();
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

function localFallback(subject = '', note = '', options = {}) {
  const cleanSubject = normalizeWhitespace(subject);
  const cleanNote = normalizeWhitespace(note);
  const primary = cleanSubject || cleanNote;
  if (!primary) return '';

  const branch = normalizeWhitespace(options.branchName || 'Arsi Negele');
  const lower = primary.toLowerCase();
  const isExpand = Boolean(options.expand);

  if (options.mode === 'letter' || options.docType) {
    const topic = stripTrailingPunctuation(cleanNote || cleanSubject);
    const isExpense = /\b(expense|birr|etb|entertain|welfare)\b/.test(lower);

    if (isExpense) {
      return [
        `I am submitting for your approval an expenditure request based on the following branch requirement: ${topic}.`,
        `I kindly request your authorization to proceed in accordance with Awash Bank’s expense approval procedures and supporting documentation standards, and I will ensure full accounting and record-keeping upon approval.`,
      ].join('\n\n');
    }

    return [
      `I am writing regarding ${topic} for ${branch} Branch.`,
      `I kindly request your review of this matter and appropriate guidance or action in line with Awash Bank policies.`,
    ].join('\n\n');
  }

  const aud = extractAudience(primary);
  const noteBlock =
    cleanSubject && cleanNote && !isExpand
      ? `\n\n${toSentenceCase(stripTrailingPunctuation(cleanNote))}.`
      : '';

  if (/\b(birthday|b-day)\b/.test(lower)) {
    const nameMatch = primary.match(/\bto\s+([A-Za-z][A-Za-z\s'-]{1,30})/i);
    const targetName = nameMatch ? toSentenceCase(nameMatch[1].trim()) : 'you';
    if (isExpand) {
      return [
        `Happy birthday, ${targetName}! Today is a wonderful milestone to celebrate not only another year of life, but also the warmth, energy, and character you bring to everyone around you.`,
        `May this new chapter open doors to bold opportunities, steady health, lasting peace, and achievements that exceed your expectations. May every challenge turn into momentum and every goal feel closer within reach.`,
        `Here’s to memorable moments with family and friends, renewed inspiration, and a year overflowing with gratitude and joy.`,
      ].join('\n\n');
    }
    return `Happy birthday, ${targetName}! Wishing you a fantastic day filled with happiness, health, and great memories.`;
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

    if (isExpand) {
      return [
        salutation,
        `As we step into a fresh cycle, may this season mark a decisive leap forward—bringing clarity of vision, resilient leadership, and meaningful momentum across every initiative you guide.${noteBlock}`,
        `May your teams stay energized, united, and accountable, turning everyday execution into lasting impact and measurable excellence.`,
        `Wishing you and your loved ones vitality, peace, and prosperity in every week ahead.`,
      ].join('\n\n');
    }

    return [
      salutation,
      `Wishing you all a prosperous, successful, and rewarding ${
        isNewYear ? 'New Year' : stripTrailingPunctuation(primary)
      } filled with good health, renewed energy, and remarkable achievements.${noteBlock}`,
      'May this bring us stronger teamwork, greater commitment, and outstanding performance.',
    ].join('\n\n');
  }

  if (isExpand) {
    return [
      aud.greeting,
      `Building on ${stripTrailingPunctuation(primary)}, let’s treat this as an opportunity to elevate standards, sharpen coordination, and deliver stronger outcomes.${noteBlock}`,
      `Beyond the immediate update, focus on clear ownership, timely follow-through, and open communication so no priority slips through the cracks.`,
      aud.closing,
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

export async function formatAnnouncementMessage(rawInput = '', options = {}) {
  const subject = normalizeWhitespace(options.subject || '');
  const note = String(rawInput || '').trim();
  const idea = subject || normalizeWhitespace(note);

  if (!idea) return '';

  const endpoint = options.endpoint || DEFAULT_ENDPOINT;
  const timeoutMs = options.timeoutMs || DEFAULT_TIMEOUT_MS;
  const isExpand = Boolean(options.expand);
  const expandLevel = Number(options.expandLevel || (isExpand ? 1 : 0));

  const headers = { 'Content-Type': 'application/json' };
  if (options.appToken) {
    headers['X-App-Token'] = String(options.appToken).trim();
  }

  try {
    const res = await fetchWithTimeout(
      endpoint,
      {
        method: 'POST',
        headers,
        body: JSON.stringify({
          mode: options.mode || 'announcement',
          docType: options.docType || '',
          language: options.language || 'English',
          recipientName: normalizeWhitespace(options.recipientName || ''),
          recipientAddress: normalizeWhitespace(options.recipientAddress || ''),
          bodyParagraphs: options.bodyParagraphs ?? 'Auto',
          pageCount: options.pageCount ?? 1,
          subject,
          note: note.slice(0, 2000),
          previousDraft: isExpand ? note.slice(0, 2000) : '',
          expand: isExpand,
          expandLevel,
          idea,
          branchName: normalizeWhitespace(options.branchName || ''),
          managerName: normalizeWhitespace(options.managerName || ''),
          preferredProvider: options.preferredProvider || 'auto',
        }),
      },
      timeoutMs
    );

    const data = await res.json().catch(() => ({}));
    if (!res.ok || (!data?.text && !data?.body)) {
      throw new Error(data?.error || `Request failed (${res.status})`);
    }

    if (options.mode === 'letter') {
      return {
        subject: normalizeWhitespace(data.subject || ''),
        body: cleanModelOutput(data.body || data.text || ''),
      };
    }

    return cleanModelOutput(data.text || data.body || '');
  } catch (err) {
    if (options.throwOnError) throw err;
    const fallbackBody = localFallback(subject, note, options);
    if (options.mode === 'letter') {
      return {
        subject: deriveConceptualFallbackSubject(note || subject),
        body: fallbackBody,
      };
    }
    return fallbackBody;
  }
}

function cleanSubjectCandidate(value = '') {
  return String(value || '')
    .replace(/^(?:subject|re)\s*:\s*/i, '')
    .replace(/^(?:Official Letter|Inter Office Memo)\s*\([^)]+\)\s*:\s*/i, '')
    .replace(/\s*[—–-]\s*[A-Za-z\s]+\s+Branch$/i, '')
    .replace(/[.!?]+$/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function deriveLetterSubject({
  body = '',
  fallbackSubject = '',
  branchName = 'Arsi Negele',
} = {}) {
  const cleanedFallback = cleanSubjectCandidate(fallbackSubject);
  const wordCount = cleanedFallback ? cleanedFallback.split(/\s+/).length : 0;

  if (
    cleanedFallback &&
    wordCount <= 11 &&
    !/\b(to be used|our staffs|i am writing|we write)\b/i.test(cleanedFallback)
  ) {
    return cleanedFallback.slice(0, 100);
  }

  const rawBody = String(body || '');
  const conceptual = deriveConceptualFallbackSubject(`${cleanedFallback} ${rawBody}`);
  if (conceptual && conceptual !== 'Official Correspondence') {
    return conceptual;
  }

  return branchName
    ? `Official Correspondence — ${branchName} Branch`
    : 'Official Correspondence';
}
