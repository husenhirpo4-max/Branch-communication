export const DOC_TYPES = {
  OFFICIAL_LETTER: 'Official Letter to Branch',
  INTER_OFFICE_MEMO: 'Inter Office Memo',
};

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
- Start directly with a concise opening line or salutation if needed, then ${paragraphRule}
- Use crisp, authoritative inter-bank / internal banking terminology (action items, compliance, verification, turnaround, accountability).
- Do NOT include a closing sign-off or sender signature block (the letterhead footer/sign-off is rendered separately).`
      : `Write the body of an Official Letter to Branch for Awash Bank:
- Do NOT repeat Ref. No., Date, recipient address block, or Subject: line (the letterhead already prints them).
- Start with a formal banking salutation appropriate for ${language} (e.g., "Dear Sir/Madam," or recipient title).
- ${paragraphRule} ${pageRule}
- Do NOT include "Sincerely," "Yours faithfully," or any signature/sender block (the letterhead renders the stamp and sender details separately).`;

  return `You are a senior banking correspondence officer at Awash Bank (Ethiopia).
Write the document in ${language}.
Strict rules:
- Do NOT invent facts, dates, account numbers, or amounts not provided in the subject.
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

  // Remove leading echoed metadata/subject lines before the salutation or first paragraph
  const lines = text.split('\n');
  const cleanedLines = [];
  let skippingHeaderBlock = true;

  for (const line of lines) {
    const trimmed = line.trim();
    if (skippingHeaderBlock) {
      if (
        !trimmed ||
        /^(ref\.?\s*no\.?|date|to|from|subject|re)\s*:/i.test(trimmed) ||
        /^awash\s*bank/i.test(trimmed)
      ) {
        continue;
      }
      skippingHeaderBlock = false;
    }
    cleanedLines.push(line);
  }

  text = cleanedLines.join('\n').trim();

  // Strip trailing sign-off / sender blocks across EN, Amharic, and Afaan Oromo
  text = text.replace(
    /\n+(?:sincerely|yours\s+(?:faithfully|truly)|regards|ከሰላምታ ጋር|nagaa wajjin),?\s*[\s\S]*$/i,
    ''
  );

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
      `Please review the matter in accordance with Awash Bank operational procedures, verify compliance requirements, and confirm action taken at your earliest convenience.`,
    ].join('\n');
  } else {
    raw = [
      `Dear ${payload.recipientName || 'Concerned Official'},`,
      '',
      `We write on behalf of ${payload.senderBranch} regarding ${payload.subject}.`,
      '',
      `Kindly review this matter and provide the necessary guidance or action in line with Awash Bank policies.`,
    ].join('\n');
  }

  const { body, subject } = extractAiResult(raw);
  const sanitizedBody = sanitizeLetterBody(body);

  if (raw && typeof raw === 'object') {
    return { body: sanitizedBody, subject };
  }
  return sanitizedBody;
}
