import type { JoinedLine, Line, Meeting, SpokenSegment } from './types.ts';

const CALL = 1;
const JOIN_GAP_SECS = 4;
const LONG_LINE = 420;
const ECHO_WINDOW_SECS = 4;
const ECHO_SHARE = 0.7;
const ECHO_WORDS = 3;
export const SPEAKERS_PER_LINE = 100;

const wordsOf = (text: string): string[] =>
  String(text)
    .toLowerCase()
    .match(/[\p{L}\p{N}']+/gu) ?? [];
const areNear = (one: SpokenSegment, other: SpokenSegment) =>
  one.at < other.end + ECHO_WINDOW_SECS && other.at < one.end + ECHO_WINDOW_SECS;

function isEcho(own: SpokenSegment, calls: SpokenSegment[]) {
  const said = wordsOf(own.text);
  if (said.length < ECHO_WORDS) return false;
  const heard = new Set(calls.filter(call => areNear(own, call)).flatMap(({ text }) => wordsOf(text)));
  return said.filter(word => heard.has(word)).length / said.length >= ECHO_SHARE;
}

function joinSegments(segments: SpokenSegment[]) {
  const lines: JoinedLine[] = [];
  for (const { ch, sp, at, end, text, from } of segments) {
    const last = lines.at(-1);
    const key = from ? `w${from}` : `${ch ? 'c' : 'm'}${sp}`;
    if (last?.key === key && at - last.end < JOIN_GAP_SECS && last.text.length < LONG_LINE) {
      last.text += ' ' + text;
      last.end = end;
    } else lines.push({ key, at, end, text, ...(from && { from }) });
  }
  return lines;
}

const isCaller = (key: string) => key.startsWith('c');
const speakerOf = (key: string) => Number(key.slice(1)) % SPEAKERS_PER_LINE;

function nameSpeakers(lines: JoinedLine[], { people }: Meeting) {
  const keys = [...new Set(lines.filter(({ from }) => !from).map(({ key }) => key))];
  const callers = keys.filter(isCaller);
  const isCall = callers.length > 0;
  return (key: string) => {
    if (people?.[key]) return people[key];
    if (isCall && !isCaller(key)) return 'You';
    if (isCall && new Set(callers.map(speakerOf)).size === 1) return 'Them';
    return `Speaker ${(isCall ? callers : keys).indexOf(key) + 1}`;
  };
}

export function linesOf(segments: SpokenSegment[], meeting: Meeting): Line[] {
  const calls = segments.filter(({ ch }) => ch === CALL);
  const spoken = segments
    .filter(segment => segment.ch === CALL || !isEcho(segment, calls))
    .sort((one, other) => one.at - other.at);
  const lines = joinSegments(spoken);
  const nameOf = nameSpeakers(lines, meeting);
  return lines.map(({ from, ...line }) => ({ ...line, who: from ?? nameOf(line.key) }));
}
