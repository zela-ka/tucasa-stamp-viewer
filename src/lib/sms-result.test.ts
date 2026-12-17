import { describe, expect, it } from 'vitest';
import { smsResult } from '../../supabase/functions/group-sms/result';
describe('SMS provider outcomes', () => {
  it('identifies insufficient NextSMS credits', () => {
    expect(smsResult(true, { messages: [{ status: { description: 'Not enough credits', groupId: 5 } }] })).toMatchObject({ status: 'failed', insufficientCredits: true });
  });
  it('does not report an absent response as a confirmed failure', () => {
    expect(smsResult(false, null).status).toBe('sending');
  });
  it('acceptance requires a message id and accepted group', () => {
    expect(smsResult(true, { messages: [{ messageId: 'abc', status: { groupId: 1 } }] }).status).toBe('accepted');
    expect(smsResult(true, { messages: [{ status: { groupId: 1 } }] }).status).toBe('sending');
  });
  it('HTTP errors cannot count as acceptance', () => {
    expect(smsResult(false, { messages: [{ messageId: 'abc', status: { groupId: 1 } }] }).status).toBe('sending');
  });
});