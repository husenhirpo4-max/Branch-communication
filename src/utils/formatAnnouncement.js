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

function localFallback(subject = '', note = '', options = {}) {
  const cleanSubject = normalizeWhitespace(subject);
  const cleanNote = normalizeWhitespace(note);
  const primary = cleanSubject || cleanNote;
  if (!primary) return '';

  const branch = normalizeWhitespace(options.branchName || 'Arsi Negele');
  const lower = primary.toLowerCase();

  // Letter-specific fallback when API is unreachable (never hijacks to audit-findings template)
  if (options.mode === 'letter' || options.docType) {
    const topic = stripTrailingPunctuation(cleanSubject || cleanNote);
    const isIncidentInvestigation =
      /\b(incident|investigat|fraud|discrepanc|shortage|loss)\b/.test(lower) &&
      /\b(audit|auditor)\b/.test(lower);

    if (isIncidentInvestigation) {
      return [
        `I am writing to bring to your attention a matter regarding ${topic}, which requires independent review and verification in line with Awash Bank policies and internal controls.`,
        `I kindly request your office to assign an auditor to examine the relevant transactions, records, documents, and operational procedures surrounding this matter, establish the facts, and identify any control gaps or procedural irregularities.`,
        `I am ready to provide all necessary documents, explanations, and supporting information to facilitate the review, and I assure you of my full cooperation throughout the process.`,
        `I look forward to your timely confirmation and guidance for appropriate follow-up action.`,
      ].join('\n\n');
    }

    const noteSentence =
      cleanSubject && cleanNote && cleanNote.toLowerCase() !== cleanSubject.toLowerCase()
        ? ` Additional context: ${toSentenceCase(stripTrailingPunctuation(cleanNote))}.`
        : '';

    return [
      `I am writing regarding ${topic} for ${branch} Branch.${noteSentence}`,
      `I kindly request your review of this matter and appropriate guidance or action in accordance with Awash Bank procedures.`,
      `Thank you for your continued support and cooperation.`,
    ].join('\n\n');
  }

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

export async function formatAnnouncementMessage(rawInput = '', options = {}) {
  const subject = normalizeWhitespace(options.subject || '');
  const note = normalizeWhitespace(rawInput);
  const idea = subject || note;

  if (!idea) return '';

  const endpoint = options.endpoint || DEFAULT_ENDPOINT;
  const timeoutMs = options.timeoutMs || DEFAULT_TIMEOUT_MS;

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
          note,
          idea,
          branchName: normalizeWhitespace(options.branchName || ''),
          managerName: normalizeWhitespace(options.managerName || ''),
          preferredProvider: options.preferredProvider || 'auto',
        }),
      },
      timeoutMs
    );

    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data?.text) {
      throw new Error(data?.error || `Request failed (${res.status})`);
    }

    return cleanModelOutput(data.text);
  } catch (err) {
    if (options.throwOnError) throw err;
    return localFallback(subject, note, options);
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
  if (cleanedFallback) {
    return cleanedFallback.slice(0, 120);
  }

  const rawBody = String(body || '');
  const explicitSubjectLine = rawBody.match(/^\s*(?:subject|re)\s*:\s*(.+)$/im);
  if (explicitSubjectLine?.[1]) {
    const cleanedLine = cleanSubjectCandidate(explicitSubjectLine[1]);
    if (cleanedLine) return cleanedLine.slice(0, 120);
  }

  const firstSentence = rawBody
    .replace(/^(?:dear\s+[^,\n]+,?|to\s*:[^\n]*|from\s*:[^\n]*|sincerely,?)[\s\r\n]*/gim, '')
    .split(/[\r\n.!?]+/)
    .map((line) => line.trim())
    .find(Boolean);

  if (firstSentence) {
    return cleanSubjectCandidate(firstSentence).slice(0, 120);
  }

  return branchName
    ? `Official Correspondence — ${branchName} Branch`
    : 'Official Correspondence';
}
