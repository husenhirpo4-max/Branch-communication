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
      ? `Format as an Inter Office Memo for Awash Bank:
- Header block with TO: ${recipientName || '[Recipient]'}, FROM: ${senderName} (${senderTitle}, ${senderBranch}), DATE: ${dateStr}, REF: ${refNo}, SUBJECT: ${subject}.
- Use crisp, authoritative inter-bank / internal banking terminology (action items, compliance, verification, turnaround, accountability).
- ${paragraphRule}
- End with a brief sign-off block (no external street salutation like "Dear Sir/Madam" unless needed).`
      : `Format as an Official Letter to Branch for Awash Bank:
- Include Ref. No. (${refNo}), Date (${dateStr}), Recipient block (${recipientName || '[Concerned Officer / Branch Manager]'}${recipientAddress ? `, ${recipientAddress}` : ''}).
- Include a bold SUBJECT line matching: ${subject}.
- Formal salutation, ${paragraphRule} ${pageRule}
- Formal banking closing and signature block for ${senderName}, ${senderTitle}, ${senderBranch}.`;

  return `You are a senior banking correspondence officer at Awash Bank (Ethiopia).
Write the document in ${language}.
Strict rules:
- Do NOT invent facts, dates, account numbers, or amounts not provided in the subject.
- Use formal, accurate banking language.
- Return ONLY the document body text (no markdown fences or commentary).

${formatInstructions}

Subject / Facts:
${subject}`;
}

export async function generateLetterWithAI(payload, callAiFn) {
  const prompt = buildLetterPrompt(payload);
  if (typeof callAiFn === 'function') {
    return await callAiFn({ prompt, ...payload });
  }
  // Fallback deterministic draft if no AI transport is wired yet
  if (payload.docType === DOC_TYPES.INTER_OFFICE_MEMO) {
    return [
      `TO: ${payload.recipientName || 'Concerned Staff'}`,
      `FROM: ${payload.senderName} — ${payload.senderTitle} (${payload.senderBranch})`,
      `DATE: ${payload.dateStr} | REF: ${payload.refNo}`,
      `SUBJECT: ${payload.subject}`,
      '',
      `This inter-office memorandum is issued regarding ${payload.subject}. Please review the matter in accordance with Awash Bank operational procedures and confirm completion/feedback at your earliest convenience.`,
      '',
      `Regards,\n${payload.senderName}\n${payload.senderTitle}`,
    ].join('\n');
  }

  return [
    `Dear ${payload.recipientName || 'Concerned Official'},`,
    '',
    `RE: ${payload.subject}`,
    '',
    `With reference to the above subject, we formally submit this correspondence regarding ${payload.subject}. Kindly review and take the necessary action in line with Awash Bank policies.`,
    '',
    `Sincerely,\n${payload.senderName}\n${payload.senderTitle}, ${payload.senderBranch}`,
  ].join('\n');
}
