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
    return localFallback(subject, note);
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

function condenseToConceptualSubject(text = '', fallbackSubject = '') {
  const combined = `${fallbackSubject} ${text}`.toLowerCase();

  if (/\b(audit|auditor)\b/.test(combined) && /\b(handover|handing|taking over|transition)\b/.test(combined)) {
    return 'Request for Auditor Assignment for Branch Handover';
  }
  if (/\b(handover|handing|taking over|transition)\b/.test(combined)) {
    return 'Request for Branch Handover Coordination';
  }
  if (/\b(leave|vacation|time off)\b/.test(combined) && /\b(request|approval|approve)\b/.test(combined)) {
    return 'Request for Leave Approval';
  }
  if (/\b(delegate|delegating|acting)\b/.test(combined)) {
    return 'Temporary Acting Delegation Notice';
  }
  if (/\b(discrepanc|justification)\b/.test(combined)) {
    return 'Formal Justification and Corrective Action';
  }
  if (/\baudit\b/.test(combined) && /\b(response|findings)\b/.test(combined)) {
    return 'Audit Findings Response and Compliance';
  }

  const cleanedFallback = cleanSubjectCandidate(fallbackSubject);
  if (cleanedFallback) {
    const words = cleanedFallback.split(/\s+/);
    if (words.length <= 9) {
      return cleanedFallback.slice(0, 80);
    }
    const verbMatch = cleanedFallback.match(
      /\b(request(?:\s+for)?|approval\s+of|confirmation\s+of|update\s+on|notice\s+(?:of|for)|report\s+on)\b[\s\S]*$/i
    );
    const core = verbMatch ? verbMatch[0] : words.slice(0, 8).join(' ');
    return core.replace(/[.!?]+$/g, '').trim().slice(0, 80);
  }

  return '';
}

export function deriveLetterSubject({
  body = '',
  fallbackSubject = '',
  branchName = 'Arsi Negele',
} = {}) {
  const rawBody = String(body || '');
  const conceptual = condenseToConceptualSubject(rawBody, fallbackSubject);
  if (conceptual) return conceptual;

  const explicitSubjectLine = rawBody.match(/^\s*(?:subject|re)\s*:\s*(.+)$/im);
  if (explicitSubjectLine?.[1]) {
    return cleanSubjectCandidate(explicitSubjectLine[1]).slice(0, 80);
  }

  const firstSentence = rawBody
    .replace(/^(?:dear\s+[^,\n]+,?|to\s*:[^\n]*|from\s*:[^\n]*|sincerely,?)[\s\r\n]*/gim, '')
    .split(/[\r\n.!?]+/)
    .map((line) => line.trim())
    .find(Boolean);

  if (firstSentence) {
    return firstSentence.split(/\s+/).slice(0, 8).join(' ').slice(0, 80);
  }

  return branchName ? `Official Correspondence — ${branchName} Branch` : 'Official Correspondence';
}
