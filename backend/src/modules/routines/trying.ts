import * as Email from '../email/index.ts';
import * as Conditions from './conditions.ts';
import type { Mail } from './types.ts';

export const knownAddresses = () => Email.writtenTo().catch(() => null) as Promise<Set<string> | null>;

export async function tryWhen({ when: given, account }: { when?: unknown; account?: string }) {
  const when = Conditions.clean(given);
  const known = await knownAddresses();
  const emails: Mail[] = await Email.latest(account);
  return {
    when,
    knows: !!known?.size,
    list: emails.map(email => ({
      id: email.id,
      from: email.from,
      subject: email.subject,
      at: +new Date(email.at),
      file: email.file === true,
      hit: Conditions.mail(when, email, known),
    })),
  };
}
