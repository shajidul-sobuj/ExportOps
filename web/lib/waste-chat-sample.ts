export const SAMPLE_SUGGESTED_QUESTIONS = [
  'When is weekly trash pickup?',
  'How do I book bulky-item collection?',
  'What can go in the recycling bin?',
] as const;

export const SAMPLE_STAFF_CONTACT = {
  city: 'City of Northbrook (sample)',
  phone: '555-0148',
  hours: 'Mon–Fri, 08:30–17:00',
  email: 'waste-desk@northbrook.example',
} as const;

/**
 * Deterministic sample responder for the fictional City of Northbrook waste disposal page.
 * All copy is sample content.
 */
export function buildSampleWasteReply(question: string): string {
  const q = question.toLowerCase();
  if (q.includes('bulky') || q.includes('furniture') || q.includes('mattress') || q.includes('appliance')) {
    return `Sample answer: Bulky items in Northbrook are collected on the 1st and 3rd Wednesday by appointment. Call a staff member at ${SAMPLE_STAFF_CONTACT.phone} (${SAMPLE_STAFF_CONTACT.hours}) at least 48 hours ahead.`;
  }
  if (q.includes('recycl') || q.includes('plastic') || q.includes('paper') || q.includes('glass') || q.includes('cardboard')) {
    return 'Sample answer: Place clean paper, flattened cardboard, metal cans, and rinsed glass or plastic bottles (#1 and #2) loose in the blue bin. Plastic bags and food waste go in regular trash.';
  }
  if (q.includes('schedule') || q.includes('pickup') || q.includes('when') || q.includes('day') || q.includes('holiday')) {
    return 'Sample answer: Northbrook household trash is collected once a week by district (North: Mon, Central: Tue, South: Thu) starting at 07:00. Place bins at the curb by 06:30. Holiday pickups shift one day later.';
  }
  if (q.includes('hazard') || q.includes('batter') || q.includes('paint') || q.includes('chemical')) {
    return `Sample answer: Batteries, paint, and electronics cannot go in curbside bins. Bring them to the Northbrook Drop-off Depot (sample) on Saturdays 09:00–14:00, or call staff at ${SAMPLE_STAFF_CONTACT.phone}.`;
  }
  return `Sample automated answer: I could not find an exact match for that question. For verified guidance, contact the ${SAMPLE_STAFF_CONTACT.city} Waste Desk at ${SAMPLE_STAFF_CONTACT.phone} (${SAMPLE_STAFF_CONTACT.hours}) or ${SAMPLE_STAFF_CONTACT.email}.`;
}
