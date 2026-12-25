import { Fault } from '../../webRead/index.ts';

const SIGN_IN = /(^|[/._-])(log-?in|sign-?in|signin|sso|auth|oauth2?|account\/begin)([/._?-]|$)/i;
const REFUSING = [401, 403, 429, 503];
const WALL_LENGTH = 1500;
const WALL_WORDS =
  /(verify (that )?you are (a )?human|checking your browser|enable javascript and cookies|unusual traffic|are you a robot|access denied|just a moment)/i;

const isSignIn = (link: string) => SIGN_IN.test(new URL(link).pathname);

export const isGone = (status: number) => status === 404 || status === 410;
export const isBlocked = (status: number, text: string) =>
  REFUSING.includes(status) || (text.length < WALL_LENGTH && WALL_WORDS.test(text));
export const wasSentToSignIn = (from: string, to: string) => isSignIn(to) && !isSignIn(from);

export const goneFault = () => new Fault('gone', 'The page is not there any more.');
export const blockedFault = () => new Fault('blocked', 'The site does not let Brok look at this page.');
export const signInFault = () => new Fault('signin', 'The page wants you to sign in.');
export const lostFault = () => new Fault('lost', 'The part it watched is not on the page any more.');
