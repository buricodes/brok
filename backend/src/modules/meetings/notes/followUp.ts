import { haiku } from '../../memory/index.ts';
import { getMeeting, saveMeetings } from '../repository.ts';
import type { Mail } from '../types.ts';
import { PLAIN, QUICK, fence, plain, readJson, withoutDashes } from './words.ts';

const SYSTEM = `You draft a short follow up email the user can send after a meeting. ${PLAIN} Write as the user, first person, warm and brief, 3 to 6 sentences: what was agreed, who does what by when. No subject line in the body, no sign off name. Reply with JSON only: {"subject":"...","body":"..."}`;

export async function followUp(id: string): Promise<Mail> {
  const meeting = getMeeting(id);
  const { notes, title, people } = meeting;
  if (!notes) throw new Error('The notes are not ready yet');
  const sections = notes.sections.map(
    section => `${section.title}\n${section.rows.map(({ text }) => '- ' + text).join('\n')}`,
  );
  const names = Object.values(people).join(', ') || 'others';
  const question = `${title}, with ${names}\n\n${fence(sections.join('\n\n'))}`;
  const written: { subject?: unknown; body?: unknown } = readJson(await haiku(SYSTEM, question, QUICK));
  meeting.mail = {
    subject: plain(written.subject),
    body: withoutDashes(written.body || '').trim(),
    to: '',
  };
  saveMeetings();
  return meeting.mail;
}
