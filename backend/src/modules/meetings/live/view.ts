import { describeVisit } from '../join/visitNow.ts';
import { linesOf } from '../lines.ts';
import { current } from './current.ts';

export function view(lastLines = 0) {
  const live = current();
  if (!live) return null;
  const { meeting, paused, mic, call, hears, host, trouble = '', channels, recorder } = live;
  const lines = linesOf([...live.segments, ...Object.values(live.unfinished).flat()], meeting);
  const from = lastLines ? Math.max(0, lines.length - lastLines) : 0;
  return {
    id: meeting.id,
    title: meeting.title,
    kind: meeting.kind,
    app: meeting.app,
    at: meeting.at,
    secs: meeting.secs,
    marks: meeting.marks,
    pad: meeting.pad,
    paused,
    mic,
    call,
    hears,
    host,
    visit: host === 'visit' ? describeVisit() : null,
    trouble,
    channels,
    recorder: recorder?.readyState === WebSocket.OPEN,
    from,
    total: lines.length,
    lines: lines.slice(from),
  };
}
