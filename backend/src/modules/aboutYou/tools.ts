import type { Agent } from '../../types/data.ts';
import { linesFor } from './lines.ts';

export const TOOLS = [
  {
    name: 'about_user',
    description:
      'Read what the user wrote down about themselves for you, such as their full name, email, phone number or address. Use it when a form, a booking or a letter needs it. Give it only to the site or person this task is about. A line that is missing here is one the user did not write down or does not share with you: ask for it, and never guess.',
    inputSchema: { type: 'object', properties: {} },
    run: (agentId: string) =>
      linesFor(agentId)
        .map(({ label, value }) => `${label}: ${value}`)
        .join('\n') ||
      'The user shares nothing with you here. Ask them for what you need, or let them add it on the page About you.',
  },
];

export function promptNote({ id }: Agent) {
  const names = linesFor(id).map(({ label }) => label);
  return names.length
    ? `The user wrote these down for you to use in forms and bookings: ${names.join(', ')}. Read them with about_user when a task needs them. In ask_form, set about to one of these names and the field is filled in.`
    : '';
}
