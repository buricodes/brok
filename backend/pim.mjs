import { mascotPost } from './mascotlink.mjs';

const str = d => ({ type: 'string', description: d });
const num = d => ({ type: 'number', description: d });
const bool = d => ({ type: 'boolean', description: d });

const DENIED = {
  calendar:
    'Calendar access is needed. Ask the user to allow "Brok" in the Calendars prompt, or in System Settings > Privacy & Security > Calendars (the pane has been opened for them), then try again.',
  reminders:
    'Reminders access is needed. Ask the user to allow "Brok" in the Reminders prompt, or in System Settings > Privacy & Security > Reminders (the pane has been opened for them), then try again.',
  contacts:
    'Contacts access is needed. Ask the user to allow "Brok" in the Contacts prompt, or in System Settings > Privacy & Security > Contacts (the pane has been opened for them), then try again.',
  notes:
    'Brok needs permission to use Notes. Ask the user to allow "Brok" to control Notes in System Settings > Privacy & Security > Automation (the pane has been opened for them), then try again.',
};

async function pim(op, args = {}, kind = 'calendar') {
  const r = await mascotPost('/pim', { op, args }, { forbidden: DENIED[kind], timeoutMs: 90_000 });
  const out = await r.json();
  if (out && out.error) throw new Error(out.error);
  return out;
}

const dateOnly = s => /^\d{4}-\d{2}-\d{2}$/.test(String(s || '').trim());
function when(s, fallback) {
  if (s === undefined || s === null || s === '') return fallback;
  const t = String(s).trim();
  const d = new Date(dateOnly(t) ? t + 'T00:00' : t);
  if (isNaN(d))
    throw new Error(
      `Could not read the date "${t}". Use YYYY-MM-DD or YYYY-MM-DDTHH:MM in the user's local time.`,
    );
  return +d;
}
const startOfToday = () => {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return +d;
};
const day = ms =>
  new Date(ms).toLocaleDateString('en-GB', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
const time = ms => new Date(ms).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
const PRIORITY = { high: 1, medium: 5, low: 9 };
const prioName = p => (p >= 1 && p <= 4 ? 'high' : p === 5 ? 'medium' : p >= 6 ? 'low' : '');

function eventLine(e) {
  const span = e.allDay ? 'all day' : `${time(e.start)} to ${time(e.end)}`;
  const extra = [
    e.location && `at ${e.location}`,
    e.attendees?.length && `with ${e.attendees.slice(0, 6).join(', ')}`,
    e.repeats && 'repeats',
    e.url,
  ]
    .filter(Boolean)
    .join('; ');
  return `- ${span}: ${e.title || '(no title)'} [${e.calendar}]${extra ? ' ' + extra : ''}${e.notes ? `\n  ${e.notes.replace(/\s+/g, ' ')}` : ''}`;
}

function reminderLine(r) {
  const due = r.due
    ? ` due ${day(r.due)}${r.dueHasTime ? ' ' + time(r.due) : ''}${!r.completed && r.due < Date.now() ? ' (overdue)' : ''}`
    : '';
  const p = prioName(r.priority);
  return `- ${r.completed ? '[done] ' : ''}${r.title} [${r.list}]${due}${p ? `, ${p} priority` : ''} (id ${r.id})${r.notes ? `\n  ${r.notes.replace(/\s+/g, ' ')}` : ''}`;
}

export const TOOLS = [
  {
    name: 'calendar_events',
    description:
      "Read the user's calendar on this Mac (every account synced to Apple Calendar, repeating events included). Use for what's on today, tomorrow or this week, finding free time, or looking up a meeting. Dates are the user's local time.",
    inputSchema: {
      type: 'object',
      properties: {
        from: str('Start, YYYY-MM-DD or YYYY-MM-DDTHH:MM (default: start of today)'),
        to: str('End, same format (default: from plus days)'),
        days: num('How many days from the start when no end is given (default 1)'),
        calendar: str('Optional: one calendar by name'),
        query: str('Optional: only events whose title, place or notes contain this'),
      },
    },
    run: async (a, x) => {
      const from = when(x.from, startOfToday());
      const to = when(x.to, from + Math.min(366, Math.max(1, Number(x.days) || 1)) * 86400_000);
      const evs = await pim('events', { from, to, calendar: x.calendar || '', query: x.query || '' });
      if (!evs.length) return `No events between ${day(from)} and ${day(to - 1)}.`;
      const byDay = new Map();
      for (const e of evs) {
        const k = day(e.start);
        if (!byDay.has(k)) byDay.set(k, []);
        byDay.get(k).push(e);
      }
      return [...byDay].map(([k, list]) => `## ${k}\n${list.map(eventLine).join('\n')}`).join('\n\n');
    },
  },
  {
    name: 'add_calendar_event',
    description:
      "Add an event to the user's calendar. Only when the user asks for it, or clearly agreed. Confirm back what you added (title, day and time, calendar).",
    inputSchema: {
      type: 'object',
      required: ['title', 'start'],
      properties: {
        title: str('Event title'),
        start: str('Start, YYYY-MM-DDTHH:MM local time (or YYYY-MM-DD with all_day)'),
        end: str('Optional end (default one hour later)'),
        all_day: bool('All day event'),
        calendar: str("Optional calendar name (default: the user's default calendar)"),
        location: str('Optional place'),
        notes: str('Optional notes'),
        alert_minutes: num('Optional alert this many minutes before'),
      },
    },
    run: async (a, x) => {
      const allDay = !!x.all_day || dateOnly(x.start);
      const start = when(x.start);
      const r = await pim('addEvent', {
        title: String(x.title),
        start,
        end: x.end ? when(x.end) : undefined,
        allDay,
        calendar: x.calendar || '',
        location: x.location || '',
        notes: x.notes || '',
        ...(x.alert_minutes !== undefined ? { alertMinutes: Number(x.alert_minutes) } : {}),
      });
      return `Added "${x.title}" on ${day(start)}${allDay ? ' (all day)' : ' at ' + time(start)} to the ${r.calendar} calendar.`;
    },
  },
  {
    name: 'list_calendars',
    description:
      'List the calendars or reminders lists on this Mac, with their account and whether you can add to them.',
    inputSchema: {
      type: 'object',
      properties: { kind: { type: 'string', enum: ['calendar', 'reminders'] } },
    },
    run: async (a, x) => {
      const kind = x.kind === 'reminders' ? 'reminders' : 'calendar';
      const cals = await pim('calendars', { kind }, kind);
      return (
        cals.map(c => `- ${c.title} (${c.account})${c.writable ? '' : ', read only'}`).join('\n') || 'None.'
      );
    },
  },
  {
    name: 'reminders',
    description:
      "Read the user's Apple Reminders: open ones sorted by due date (overdue marked), or also those finished in the last two weeks. Use when the user asks what they need to do, what's due, or during a daily check.",
    inputSchema: {
      type: 'object',
      properties: {
        list: str('Optional: one list by name'),
        query: str('Optional: only reminders containing this'),
        include_completed: bool('Also show reminders finished in the last 14 days'),
      },
    },
    run: async (a, x) => {
      const rows = await pim(
        'reminders',
        { list: x.list || '', query: x.query || '', includeCompleted: !!x.include_completed },
        'reminders',
      );
      return rows.length ? rows.map(reminderLine).join('\n') : 'No reminders.';
    },
  },
  {
    name: 'add_reminder',
    description:
      'Add a reminder to Apple Reminders so it alerts the user on their Mac and phone. Use when the user says remind me, or agreed to one. A due time makes it alert at that moment.',
    inputSchema: {
      type: 'object',
      required: ['title'],
      properties: {
        title: str('What to be reminded of'),
        due: str('Optional: YYYY-MM-DDTHH:MM local time, or YYYY-MM-DD for a day with no time'),
        list: str('Optional list name (default list otherwise)'),
        notes: str('Optional notes'),
        priority: { type: 'string', enum: ['high', 'medium', 'low'] },
      },
    },
    run: async (a, x) => {
      const due = x.due ? when(x.due) : undefined;
      const r = await pim(
        'addReminder',
        {
          title: String(x.title),
          due,
          dueHasTime: due !== undefined && !dateOnly(x.due),
          list: x.list || '',
          notes: x.notes || '',
          ...(PRIORITY[x.priority] ? { priority: PRIORITY[x.priority] } : {}),
        },
        'reminders',
      );
      return `Added the reminder "${r.title}" to ${r.list}${r.due ? `, due ${day(r.due)}${r.dueHasTime ? ' at ' + time(r.due) : ''}` : ''}. (id ${r.id})`;
    },
  },
  {
    name: 'complete_reminder',
    description:
      'Tick off a reminder (or untick it with undo) by its id from the reminders tool. Only when the user says it is done.',
    inputSchema: {
      type: 'object',
      required: ['id'],
      properties: { id: str('Reminder id'), undo: bool('Mark it as not done again') },
    },
    run: async (a, x) => {
      const r = await pim('completeReminder', { id: String(x.id), completed: !x.undo }, 'reminders');
      return `${r.completed ? 'Ticked off' : 'Reopened'} "${r.title}".`;
    },
  },
  {
    name: 'find_contact',
    description:
      "Look someone up in the user's Contacts by name, email or phone number. Returns phones, emails, addresses, company and birthday. Use before writing to or about someone when you need their details.",
    inputSchema: {
      type: 'object',
      required: ['query'],
      properties: { query: str('Name, email address or phone number') },
    },
    run: async (a, x) => {
      const rows = await pim('contacts', { query: String(x.query) }, 'contacts');
      if (!rows.length) return `Nobody in Contacts matches "${x.query}".`;
      return rows
        .map(c =>
          [
            `## ${c.name || c.organisation || '(no name)'}${c.nickname ? ` (${c.nickname})` : ''}`,
            (c.jobTitle || c.organisation) && `${[c.jobTitle, c.organisation].filter(Boolean).join(', ')}`,
            ...c.phones.map(p => `- phone${p.label ? ` (${p.label})` : ''}: ${p.value}`),
            ...c.emails.map(e => `- email${e.label ? ` (${e.label})` : ''}: ${e.value}`),
            ...c.addresses.map(ad => `- address: ${ad}`),
            c.birthday && `- birthday: ${c.birthday.replace(/^--/, '')}`,
          ]
            .filter(Boolean)
            .join('\n'),
        )
        .join('\n\n');
    },
  },
  {
    name: 'search_notes',
    description:
      "Search the user's Apple Notes by words in the title or text, newest first. With no query, lists the most recently edited notes. Returns an id, folder and a short preview per note.",
    inputSchema: {
      type: 'object',
      properties: { query: str('Optional words to look for'), limit: num('How many (default 15, max 40)') },
    },
    run: async (a, x) => {
      const rows = await pim(
        'notes',
        { op: 'search', query: x.query || '', limit: Number(x.limit) || 15 },
        'notes',
      );
      if (!rows.length) return x.query ? `No notes contain "${x.query}".` : 'No notes.';
      return rows
        .map(
          n =>
            `- ${n.name} [${n.folder}] edited ${n.modified.slice(0, 10)} (id ${n.id})\n  ${n.preview.replace(/\s+/g, ' ').slice(0, 220)}`,
        )
        .join('\n');
    },
  },
  {
    name: 'read_note',
    description: 'Read one Apple Note in full by its id from search_notes.',
    inputSchema: { type: 'object', required: ['id'], properties: { id: str('Note id') } },
    run: async (a, x) => {
      const n = await pim('notes', { op: 'read', id: String(x.id) }, 'notes');
      return `# ${n.name}\nFolder: ${n.folder}, edited ${n.modified.slice(0, 16).replace('T', ' ')}\n\n${n.text}`.slice(
        0,
        60000,
      );
    },
  },
  {
    name: 'add_note',
    description:
      "Create a new Apple Note (synced to the user's phone). Use when the user asks you to note something down or save something to Notes.",
    inputSchema: {
      type: 'object',
      required: ['title', 'text'],
      properties: {
        title: str('Note title'),
        text: str('Plain text body; new lines are kept'),
        folder: str('Optional Notes folder name'),
      },
    },
    run: async (a, x) => {
      const n = await pim(
        'notes',
        { op: 'create', title: String(x.title), text: String(x.text), folder: x.folder || '' },
        'notes',
      );
      return `Created the note "${n.name}" in ${n.folder || 'Notes'}. (id ${n.id})`;
    },
  },
  {
    name: 'append_to_note',
    description:
      'Add text to the end of an existing Apple Note by its id. Use for running lists or logs the user keeps in Notes.',
    inputSchema: {
      type: 'object',
      required: ['id', 'text'],
      properties: { id: str('Note id'), text: str('Plain text to add') },
    },
    run: async (a, x) => {
      const n = await pim('notes', { op: 'append', id: String(x.id), text: String(x.text) }, 'notes');
      return `Added to "${n.name}".`;
    },
  },
];
