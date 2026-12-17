export const unknownDetail = 'No confirmation from NextSMS; not automatically resent.';
export const legacyUnknownDetail = 'Jibu halijapatikana; hatujarudia ili kuzuia ujumbe maradufu';
export function smsResult(ok: boolean, body: any): { status: string; detail: string; insufficientCredits: boolean } {
  const message = body?.messages?.[0];
  const description = message?.status?.description ?? body?.requestError?.serviceException?.text;
  const insufficientCredits = typeof description === 'string' && /not enough credits/i.test(description);
  if (ok && message?.messageId && [1, 3].includes(message.status?.groupId)) {
    return { status: 'accepted', detail: 'Accepted by NextSMS; phone delivery is not confirmed.', insufficientCredits: false };
  }
  if (description) return { status: 'failed', detail: 'Rejected by NextSMS.', insufficientCredits };
  return { status: 'sending', detail: unknownDetail, insufficientCredits: false };
}