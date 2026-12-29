import { tell } from '../state/post.ts';

const SEND_EVERY_MS = 250;

let turn = '';
let latest = '';
let sent = '';
let isConfirmed = false;
let timer: ReturnType<typeof setTimeout> | undefined;

function send() {
  timer = undefined;
  if (!turn || (latest === sent && isConfirmed)) return;
  isConfirmed = latest === sent;
  sent = latest;
  void tell('/brok/mac/early', { turn, said: latest });
  timer = setTimeout(send, SEND_EVERY_MS);
}

export function newTurn() {
  clearTimeout(timer);
  timer = undefined;
  turn = crypto.randomUUID();
  latest = '';
  sent = '';
  isConfirmed = false;
}

export function startEarly(said: string) {
  latest = said;
  if (!timer) send();
}

export function dropEarly() {
  clearTimeout(timer);
  timer = undefined;
  if (turn && sent) void tell('/brok/mac/early/drop', { turn });
  turn = '';
}
