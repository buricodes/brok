import type { LoginAsk, SavedLogin } from '@shared/askCards.ts';

export function titleOf({ status, name }: LoginAsk, botName: string) {
  const titles: Record<LoginAsk['status'], string> = {
    ask: `May I sign in at ${name}?`,
    typing: `Signing in at ${name}`,
    in: `Signed in at ${name}`,
    code: `${name} wants a code`,
    no: 'I will leave it',
    gone: `${botName} asked to sign in at ${name}`,
  };
  return titles[status];
}

function signedInNote({ auto, always, user }: LoginAsk, botName: string) {
  if (auto) return `As ${user}. You let ${botName} do this without asking.`;
  if (always)
    return `From now on ${botName} signs in here without asking. You can change that in Settings, Logins.`;
  return `Just this once. ${botName} asks again next time.`;
}

export function noteOf(ask: LoginAsk, botName: string) {
  const notes: Record<LoginAsk['status'], string> = {
    ask: ask.why,
    typing: 'Brok is typing it now',
    in: signedInNote(ask, botName),
    code: `The login worked. Type the code on ${botName}’s computer.`,
    no: '',
    gone: 'No longer needed.',
  };
  return notes[ask.status];
}

export function historyOf({ used, at }: SavedLogin) {
  if (used) return 'Used here before';
  return `Saved ${new Date(at).toLocaleDateString('en-GB', { day: 'numeric', month: 'long' })}`;
}

export function chosenLogin({ options, pick }: LoginAsk, picked: string) {
  const isThere = (id: string) => options.some(option => option.id === id);
  if (isThere(picked)) return picked;
  return isThere(pick) ? pick : (options[0]?.id ?? '');
}
