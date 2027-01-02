export const DOC_TYPES = {
  OFFICIAL_LETTER: 'Official Letter to Branch',
  INTER_OFFICE_MEMO: 'Inter Office Memo',
};

function toSingularFirstPerson(text = '') {
  return String(text || '')
    .replace(/\bwe\s+may\b/gi, (m) => (m[0] === 'W' ? 'I may' : 'I may'))
    .replace(/\bwe\s+can\b/gi, () => 'I can')
    .replace(/\bwe\s+will\b/gi, () => 'I will')
    .replace(/\bwe\s+would\b/gi, () => 'I would')
    .replace(/\bwe\s+have\b/gi, () => 'I have')
    .replace(/\bwe\s+are\b/gi, () => 'I am')
    .replace(/\bwe\s+look\b/gi, () => 'I look')
    .replace(/\bwe\b/g, 'I')
    .replace(/\bWe\b/g, 'I')
    .replace(/\bours\b/gi, (m) => (m[0] === 'O' ? 'Mine' : 'mine'))
    .replace(/\bour\b/gi, (m) => (m[0] === 'O' ? 'My' : 'my'))
    .replace(/\bus\b/gi, (m) => (m[0] === 'U' ? 'Me' : 'me'));
}

export function buildLetterPrompt({
  docType,
  language,
  refNo,
  dateStr,
  senderName,
  senderTitle,
  senderBranch,
  recipientName,
  recipientAddress,
  subject,
  bodyParagraphs,
  pageCount,
}) {
  const paragraphRule =
    bodyParagraphs === 'Auto'
      ? 'Use a concise, well-structured number of body paragraphs appropriate for the content.'
      : `Write EXACTLY ${bodyParagraphs} body paragraph(s).`;

  const pageRule =
    typeof pageCount === 'number'
      ? `Target a length that fits cleanly on ${pageCount} A4 page(s).`
      : 'Target a clean A4 layout length.';

  const formatInstructions =
    docType === DOC_TYPES.INTER_OFFICE_MEMO
      ? `Write the body of an Inter Office Memo for Awash Bank:
- Do NOT repeat Ref. No., Date, TO, FROM, or SUBJECT headers (the letterhead already prints them).
- Do NOT include any salutation or greeting line (no "Dear ...", no "Hello ...").
- Start directly with the first body paragraph using ${paragraphRule}
- Use first-person singular ("I", "my", "me", "mine") for the sender (${senderName || 'the writer'}); NEVER use "we", "us", or "our".
- Use crisp, authoritative internal banking terminology (action items, compliance, verification, turnaround, accountability).
- Do NOT include a closing sign-off or sender signature block (the letterhead footer/sign-off is rendered separately).`
      : `Write the body of an Official Letter to Branch for Awash Bank:
- Do NOT repeat Ref. No., Date, recipient address block, or Subject: line (the letterhead already prints them).
- Do NOT include any salutation or greeting line (no "Dear Audit Supervisor...", no "Dear Sir/Madam,").
- Start directly with the opening body paragraph.
- Use first-person singular ("I", "my", "me", "mine") for the sender (${senderName || 'the writer'}); NEVER use "we", "us", or "our".
- ${paragraphRule} ${pageRule}
- Do NOT include "Sincerely," "Yours faithfully," or any signature/sender block (the letterhead renders the stamp and sender details separately).`;

  return `You are a senior banking correspondence officer at Awash Bank (Ethiopia).
Write the document in ${language}.
Strict rules:
- Do NOT invent facts, dates, account numbers, or amounts not provided in the subject.
- Use first-person singular ("I", "my", "me", "mine") representing the single officer on the profile (${senderName || 'Sender'}).
- Never include salutations such as "Dear ..." or recipient/city greetings.
- Use formal, accurate banking language.
- Return ONLY the body text (no markdown fences, no commentary, no duplicate headers, no duplicate sign-offs).
- Context only (do not repeat): Ref ${refNo}, Date ${dateStr}, Recipient ${recipientName || 'Concerned Officer'}${recipientAddress ? `, ${recipientAddress}` : ''}, Sender ${senderName} (${senderTitle}, ${senderBranch}).

${formatInstructions}

Subject / Facts:
${subject}`;
}

export function sanitizeLetterBody(rawText = '') {
  let text = String(rawText || '')
    .replace(/\r\n/g, '\n')
    .replace(/```[\s\S]*?```/g, (block) => block.replace(/```[a-z]*\n?/gi, '').replace(/```/g, ''))
    .trim();

  if (!text) return '';

  // Remove leading echoed metadata/subject/greeting lines before the body text
  const lines = text.split('\n');
  const cleanedLines = [];
  let skippingHeaderBlock = true;

  for (const line of lines) {
    const trimmed = line.trim();
    if (skippingHeaderBlock) {
      if (
        !trimmed ||
        /^(ref\.?\s*no\.?|date|to|from|subject|re)\s*:/i.test(trimmed) ||
        /^awash\s*bank/i.test(trimmed) ||
        /^(dear|hello|hi|greetings)\b/i.test(trimmed)
      ) {
        continue;
      }
      skippingHeaderBlock = false;
    }
    if (/^(dear|hello|hi|greetings)\b[^\n]*,?\s*$/i.test(trimmed)) {
      continue;
    }
    cleanedLines.push(line);
  }

  text = cleanedLines.join('\n').trim();

  // Strip trailing sign-off / sender blocks across EN, Amharic, and Afaan Oromo
  text = text.replace(
    /\n+(?:sincerely|yours\s+(?:faithfully|truly)|regards|ከሰላምታ ጋር|nagaa wajjin),?\s*[\s\S]*$/i,
    ''
  );

  // Enforce first-person singular for single-user profile correspondence
  text = toSingularFirstPerson(text);

  // Normalize excessive blank lines into clean paragraph breaks
  text = text.replace(/\n{3,}/g, '\n\n').trim();
  return text;
}

function extractAiResult(raw) {
  if (raw && typeof raw === 'object') {
    return {
      body: raw.body ?? raw.text ?? '',
      subject: raw.subject ?? '',
    };
  }
  return {
    body: raw ?? '',
    subject: '',
  };
}

export async function generateLetterWithAI(payload, callAiFn) {
  const prompt = buildLetterPrompt(payload);
  let raw = '';

  if (typeof callAiFn === 'function') {
    raw = await callAiFn({ prompt, ...payload });
  } else if (payload.docType === DOC_TYPES.INTER_OFFICE_MEMO) {
    raw = [
      `This inter-office memorandum is issued regarding ${payload.subject}.`,
      '',
      `I request that you review this matter in accordance with Awash Bank operational procedures, verify compliance requirements, and confirm action taken at your earliest convenience.`,
    ].join('\n');
  } else {
    raw = [
      `I am writing on behalf of ${payload.senderBranch} regarding ${payload.subject}.`,
      '',
      `I kindly request your review of this matter and the necessary guidance or action in line with Awash Bank policies.`,
    ].join('\n');
  }

  const { body, subject } = extractAiResult(raw);
  const sanitizedBody = sanitizeLetterBody(body);

  if (raw && typeof raw === 'object') {
    return { body: sanitizedBody, subject };
  }
  return sanitizedBody;
}
