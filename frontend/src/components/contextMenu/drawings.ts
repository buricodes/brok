export type IconMotion =
  | 'beat'
  | 'draw'
  | 'fly'
  | 'hop'
  | 'left'
  | 'look'
  | 'right'
  | 'shake'
  | 'spin'
  | 'squeeze'
  | 'stamp'
  | 'twinkle'
  | 'write';

interface IconDrawing {
  lines: string;
  motion: IconMotion;
}

const DRAWINGS = {
  open: {
    lines: 'M14 4h6v6 M20 4l-9 9 M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5',
    motion: 'fly',
  },
  copy: {
    lines:
      'M9 9h10a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H9a1 1 0 0 1-1-1V10a1 1 0 0 1 1-1z M5 15H4a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v1',
    motion: 'hop',
  },
  send: { lines: 'M21 3 10 14 M21 3l-7 18-4-7-7-4z', motion: 'fly' },
  reply: { lines: 'M9 14 4 9l5-5 M4 9h10.5a5.5 5.5 0 0 1 0 11H11', motion: 'left' },
  speak: { lines: 'M11 5 6 9H3v6h3l5 4z M15.5 8.5a5 5 0 0 1 0 7 M18.5 5.5a9 9 0 0 1 0 13', motion: 'beat' },
  pin: { lines: 'M9 4h6l-1 6 3 3v2H7v-2l3-3z M12 15v5', motion: 'stamp' },
  chat: {
    lines: 'M5 5h14a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1h-7l-4 4v-4H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1z',
    motion: 'hop',
  },
  check: { lines: 'M5 12.5 10 17.5 19.5 7', motion: 'draw' },
  tick: { lines: 'M12 3a9 9 0 1 1 0 18 9 9 0 0 1 0-18z M8.5 12l2.5 2.5 4.5-5', motion: 'draw' },
  edit: { lines: 'M4 20l1-4L16.5 4.5a2.1 2.1 0 0 1 3 3L8 19z M13.5 7.5l3 3', motion: 'write' },
  search: { lines: 'M11 4a7 7 0 1 1 0 14 7 7 0 0 1 0-14z M16 16l4.5 4.5', motion: 'look' },
  folder: {
    lines: 'M3 7a2 2 0 0 1 2-2h4l2 2.5h8a2 2 0 0 1 2 2V17a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z',
    motion: 'hop',
  },
  trash: { lines: 'M4 7h16 M9 7V4h6v3 M6 7l1 13h10l1-13', motion: 'shake' },
  screen: {
    lines: 'M5 4h14a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z M8 20h8 M12 16v4',
    motion: 'hop',
  },
  stop: { lines: 'M8 7h8a1 1 0 0 1 1 1v8a1 1 0 0 1-1 1H8a1 1 0 0 1-1-1V8a1 1 0 0 1 1-1z', motion: 'shake' },
  pause: { lines: 'M9 6v12 M15 6v12', motion: 'beat' },
  play: { lines: 'M8 5.5v13l10.5-6.5z', motion: 'right' },
  fresh: { lines: 'M20 11a8 8 0 1 0-2.3 6.2 M20 5v6h-6', motion: 'spin' },
  hide: {
    lines: 'M3.5 10c2.2 3 5.2 4.5 8.5 4.5s6.3-1.5 8.5-4.5 M12 14.5V18 M6.8 13.2 5 16.2 M17.2 13.2l1.8 3',
    motion: 'draw',
  },
  info: { lines: 'M12 3a9 9 0 1 1 0 18 9 9 0 0 1 0-18z M12 11v6 M12 7.5v.5', motion: 'beat' },
  clock: { lines: 'M12 3a9 9 0 1 1 0 18 9 9 0 0 1 0-18z M12 7v5l3 2', motion: 'spin' },
  spark: {
    lines:
      'M12 3l1.9 5.6a2.5 2.5 0 0 0 1.5 1.5L21 12l-5.6 1.9a2.5 2.5 0 0 0-1.5 1.5L12 21l-1.9-5.6a2.5 2.5 0 0 0-1.5-1.5L3 12l5.6-1.9a2.5 2.5 0 0 0 1.5-1.5z',
    motion: 'twinkle',
  },
  less: { lines: 'M4 12h5 M15 12h5 M6.5 9 9.5 12l-3 3 M17.5 9l-3 3 3 3', motion: 'squeeze' },
  lang: {
    lines: 'M4 6h9 M8.5 4v2 M11 6c-.8 3.6-3.3 6.4-7 8 M6 9c1.2 2.2 3 3.8 5.5 4.8 M12 20l4-9 4 9 M13.4 17h5.2',
    motion: 'draw',
  },
  mic: {
    lines: 'M12 3a3 3 0 0 1 3 3v5a3 3 0 0 1-6 0V6a3 3 0 0 1 3-3z M5 11a7 7 0 0 0 14 0 M12 18v3',
    motion: 'beat',
  },
  point: { lines: 'M4 3l7 17 2.5-7L21 10.5z', motion: 'left' },
  thumb: {
    lines:
      'M7 11l4-7c1.6 0 2.6 1.2 2.2 2.8L12.5 10H18a2 2 0 0 1 2 2.4l-1.3 6A2 2 0 0 1 16.7 20H7z M7 11H4v9h3',
    motion: 'stamp',
  },
  cut: {
    lines:
      'M6 4a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5z M6 15a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5z M8 8l12 9 M8 16 20 7',
    motion: 'shake',
  },
  paste: {
    lines: 'M8 5H6a1 1 0 0 0-1 1v14a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V6a1 1 0 0 0-1-1h-2 M9 3h6v4H9z',
    motion: 'stamp',
  },
} satisfies Record<string, IconDrawing>;

export type MenuIconName = keyof typeof DRAWINGS;

const isKnown = (name: string): name is MenuIconName => Object.hasOwn(DRAWINGS, name);

export const drawingOf = (name = ''): IconDrawing => DRAWINGS[isKnown(name) ? name : 'spark'];
