const NOTES = { name: 'Notes', bundleId: 'com.apple.Notes', pid: 10 };
const PICTURE = {
  jpeg: Buffer.from('a picture').toString('base64'),
  width: 100,
  height: 80,
  originX: 10,
  originY: 20,
  perPixel: 2,
};

const item = (n, role, label, more = {}) => ({ n, role, label, x: 100, y: 40 * n, w: 80, h: 20, ...more });

const SCREEN = {
  title: 'Groceries',
  menus: ['File', 'Edit'],
  window: { x: 0, y: 0, w: 800, h: 600 },
  hidden: 2,
  items: [
    { role: 'StaticText', label: 'Buy bread today', x: 100, y: 10, w: 200, h: 20 },
    item(1, 'Button', 'New note'),
    item(2, 'TextArea', 'Body', { value: 'milk', focused: true }),
    item(3, 'Button', 'Send'),
    item(4, 'TextField', 'Title', { secure: false }),
    item(5, 'Button', 'Off button', { off: true }),
    item(6, 'CheckBox', 'Studio Light', { place: 'panel', selected: true }),
    item(7, 'MenuBarItem', 'Wi‑Fi', { place: 'menu bar' }),
  ],
};

export function fakeHands() {
  const hands = {
    app: { ...NOTES },
    screen: structuredClone(SCREEN),
    focused: { role: 'TextArea', label: 'Body' },
    under: { role: 'Button', label: 'New note' },
    asked: [],
    instead: {},
  };
  const itemNumbered = n => hands.screen.items.find(one => one.n === n);
  const answers = {
    begin: () => ({ ok: true }),
    see: () => ({
      ...hands.screen,
      ...hands.app,
      app: hands.app.name,
      running: ['Notes', 'Brave'],
    }),
    live: ({ n, x }) => ({
      app: hands.app,
      offLimits: false,
      focused: hands.focused,
      target: n === undefined ? null : { role: itemNumbered(n)?.role, label: itemNumbered(n)?.label },
      under: x === undefined ? null : hands.under,
    }),
    shot: () => PICTURE,
    pointed: () => ({ app: 'Notes', under: null, during: [] }),
    touched: () => ({}),
  };
  hands.answer = ({ op, args = {} }) => {
    hands.asked.push([op, args]);
    const instead = hands.instead[op];
    return (instead?.(args) ?? answers[op]?.(args)) || { ok: true };
  };
  return hands;
}
