export const SOURCES: Record<string, number> = { user: 1, automation: 2, agent: 3, group: 4, other: 5 };
const FROM_BROK = ['[Brok reflection]', '[Brok handover]', '[Brok system] You were just created'];

export function sourceOf(text: string, isFresh: boolean) {
  if (isFresh) return 'automation';
  if (text.startsWith('[Task from your fellow Bot')) return 'agent';
  return FROM_BROK.some(opening => text.startsWith(opening)) ? 'other' : 'user';
}
