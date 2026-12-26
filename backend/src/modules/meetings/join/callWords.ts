export const CONTROLS = {
  clear: [
    '^continue without (microphone|audio|camera)',
    '^(got it|dismiss|not now)$',
    '^(only necessary cookies|reject all|decline all)$',
  ],
  open: ['^join from (your|this) browser', '^continue on this browser', '^launch meeting in browser'],
  join: ['^ask to join$', '^join now$', '^join( meeting)?$'],
  leave: ['^leave( call| meeting)?$', '^hang up'],
  chat: ['^chat with everyone', '^open (the )?chat( panel)?', '^(show )?(chat|conversation)$'],
  send: ['^send( a)?( message)?( to everyone)?$'],
};
export const FIELDS = {
  name: ['your name', 'enter your name', 'type your name'],
  write: ['^send a message', '^type (a )?(new )?message'],
};

const REFUSALS: [RegExp, string][] = [
  [
    /denied your request|not allowed to join|host has removed you|been removed from/i,
    'The host did not let Brok in',
  ],
  [/no one responded to your request/i, 'Nobody let Brok in'],
  [/you can't join this (video )?call|unable to join this meeting/i, 'This call does not take guests'],
  [
    /not a robot|verify (that )?you('re| are) (a )?human/i,
    'The call asked for a check that only a person may do',
  ],
  [
    /(only )?signed.in users|sign in to join (this )?meeting/i,
    'This call only takes people who are signed in',
  ],
  [
    /meeting (id|link) (is )?(not valid|invalid)|check your meeting code|invalid meeting/i,
    'The link does not work any more',
  ],
  [
    /(enter|wrong|incorrect) (the )?(meeting )?passcode/i,
    'The call wants a passcode that is not in the link',
  ],
];
const OVER =
  /you left the (meeting|call)|(call|meeting) (has|was) (been )?ended|you've been removed|removed you from the meeting|return(ing)? to home screen/i;
const WAITING =
  /asking to (be let in|join)|when someone lets you in|let you in (soon|shortly)|should let you in|waiting for the host|let(ting)? them know you're here|please wait until/i;

export const refusalIn = (words: string) => REFUSALS.find(([pattern]) => pattern.test(words))?.[1] ?? '';
export const isOver = (words: string) => OVER.test(words);
export const isWaiting = (words: string) => WAITING.test(words);
