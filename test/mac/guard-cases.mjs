const APPS = {
  Notes: { name: 'Notes', bundleId: 'com.apple.Notes' },
  Mail: { name: 'Mail', bundleId: 'com.apple.mail' },
  Slack: { name: 'Slack', bundleId: 'com.tinyspeck.slackmacgap' },
  Terminal: { name: 'Terminal', bundleId: 'com.apple.Terminal' },
  Settings: { name: 'System Settings', bundleId: 'com.apple.systempreferences' },
  Finder: { name: 'Finder', bundleId: 'com.apple.finder' },
  'an unknown app': undefined,
};

const PROMPT = 'me@mac brok % ls -la';
const FIELDS = {
  'nothing focused': undefined,
  'a plain field': { role: 'TextField', label: 'Name' },
  'a message box': { role: 'TextArea', label: 'Message' },
  'a search field': { role: 'SearchField', label: 'Search messages' },
  'a password box': { role: 'TextField', label: 'Password', secure: true },
  'secret typing': { role: 'TextField', label: 'Code', secureInput: true },
  'a Send button': { role: 'Button', label: 'Send' },
  'a Cancel button': { role: 'Button', label: 'Cancel' },
  'a form with Delete': { role: 'TextField', label: 'Name', defaultButton: 'Delete' },
  'a form with Save': { role: 'TextField', label: 'Title', defaultButton: 'Save' },
  'a terminal panel': { role: 'TextArea', label: 'Terminal 1' },
  'our own line': { role: 'TextArea', label: 'shell', tail: `old\n${PROMPT}` },
  'a line with more on it': { role: 'TextArea', label: 'shell', tail: 'me@mac brok % rm x; ls -la' },
};

const HISTORIES = {
  'at the start': {},
  'after typing': { typed: true },
  'after a command': { typed: true, line: 'ls -la' },
};

const LABELS = [
  '',
  'Send',
  'Resend',
  'Send feedback to the makers of this app right now please',
  'Delete',
  'View order',
  'Sort by payment',
  'Place order',
  'Cancel subscription',
  'Cancel',
  'Reply',
  'Save',
  'OK',
  'Buy now',
  'Share',
  'Post',
  'Pay with card',
  'Log out',
  'Clear history',
  'Clear',
  'Bin',
  'Stop',
  'Turn off Wi‑Fi',
  'Wi‑Fi',
];
const ROLES = ['Button', 'Link', 'Row', 'CheckBox', 'Slider', 'MenuItem', 'TextField', undefined];
const PLACES = [undefined, 'panel', 'menu bar'];

const TARGETS = [
  undefined,
  '',
  '  ',
  'Notes',
  'https://example.com',
  'https://example.com:8799/x',
  'http://localhost:8799/brok/app',
  'http://127.0.0.1:8800',
  'localhost:8798',
  'mailto:sam@example.com',
  'file:///Users/sam/a.txt',
  'facetime://sam',
  'javascript:alert(1)',
  'x-apple.systempreferences:com.apple.preference.security',
  'folder/file.txt',
  '~/file.txt',
  '/Applications/Notes.app',
  '/Applications/Notes.app/',
  '/tmp/setup.sh',
  '/tmp/profile.mobileconfig',
  '/tmp/nothing-here.txt',
  '/bin/ls',
  '/etc/hosts',
  '/Users/sam/.ssh/id_ed25519',
  '/Users/sam/.aws/credentials',
  'brok-db.json',
];

const TEXTS = [
  'hello',
  'hello\n',
  'two\nlines',
  'ls -la',
  'open http://localhost:8799/',
  'cat ~/.ssh/id_rsa',
  'security find-generic-password -s x',
  'printenv',
];

const KEYS = [
  undefined,
  '',
  'return',
  'Enter',
  'shift+return',
  'cmd+return',
  'ctrl+enter',
  'alt+return',
  'space',
  'shift+space',
  'tab',
  'shift+tab',
  'esc',
  'escape',
  'delete',
  'backspace',
  'cmd+backspace',
  'forwarddelete',
  'command + v',
  'cmd+c',
  'cmd+shift+d',
  'shift+cmd+D',
  'cmd+q',
  'control+c',
  'ctrl+m',
  'ctrl+j',
  'ctrl+o',
  'ctrl+d',
  'cmd+k',
  'a',
  'up',
];

const PATHS = [
  ['File', 'Export'],
  ['Edit', 'Paste'],
  ['Edit', 'Paste and Match Style'],
  ['Message', 'Send'],
  ['File', 'Delete'],
  ['Finder', 'Empty Trash…'],
  ['View', 'Sort By'],
  ['Shell', 'New Window'],
  ['Mailbox', 'Reply'],
];

const steps = [
  ...TARGETS.map(target => ({ kind: 'open', target })),
  ...TEXTS.map(text => ({ kind: 'type', text })),
  ...KEYS.map(keys => ({ kind: 'key', keys })),
  ...PATHS.map(path => ({ kind: 'menu', path })),
  { kind: 'drag' },
  { kind: 'scroll' },
  { kind: 'focus' },
  { kind: 'wait' },
  { kind: 'something else' },
];
const presses = ['press', 'click'].flatMap(kind =>
  LABELS.flatMap(label =>
    ROLES.flatMap(role =>
      PLACES.flatMap(place => [undefined, true].map(right => ({ kind, label, role, place, right }))),
    ),
  ),
);

const nameOf = step =>
  Object.entries(step)
    .filter(([, value]) => value !== undefined)
    .map(([key, value]) => (key === 'kind' ? value : `${key}=${JSON.stringify(value)}`))
    .join(' ');

export function guardCases() {
  const cases = [];
  const add = (step, app, field, history) =>
    cases.push({
      name: `${app}, ${field}, ${history}: ${nameOf(step)}`,
      step,
      live: { app: APPS[app], focused: FIELDS[field], ...HISTORIES[history] },
    });
  for (const app of Object.keys(APPS))
    for (const history of Object.keys(HISTORIES)) {
      for (const field of Object.keys(FIELDS)) for (const step of steps) add(step, app, field, history);
      for (const step of presses) add(step, app, 'nothing focused', history);
    }
  return cases;
}

const LAYERS = ['verdict', 'final', 'why', 'what', 'key', 'line'];
export const answerInWords = answer =>
  LAYERS.filter(layer => answer[layer] !== undefined)
    .map(layer => (layer === 'final' ? 'final' : String(answer[layer])))
    .join(' | ');
