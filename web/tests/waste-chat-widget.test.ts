import { describe, expect, it } from 'vitest';
import {
  SAMPLE_STAFF_CONTACT,
  SAMPLE_SUGGESTED_QUESTIONS,
  buildSampleWasteReply,
} from '@/lib/waste-chat-sample';

describe('WasteChatWidget sample responder', () => {
  it('provides sample suggested questions and staff contact details', () => {
    expect(SAMPLE_SUGGESTED_QUESTIONS.length).toBeGreaterThanOrEqual(3);
    expect(SAMPLE_STAFF_CONTACT.phone).toBeTruthy();
    expect(SAMPLE_STAFF_CONTACT.email).toContain('.example');
  });

  it('answers pickup, recycling, bulky-item, and fallback queries cleanly', () => {
    expect(buildSampleWasteReply('When is weekly trash pickup?')).toContain('07:00');
    expect(buildSampleWasteReply('How do I book bulky-item collection?')).toContain('48 hours');
    expect(buildSampleWasteReply('What can go in the recycling bin?')).toContain('blue bin');
    expect(buildSampleWasteReply('Unrelated question')).toContain(SAMPLE_STAFF_CONTACT.phone);
  });
});
