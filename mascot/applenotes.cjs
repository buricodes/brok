const { execFile } = require('node:child_process');

const SCRIPT = String.raw`
function run(argv) {
  const a = JSON.parse(argv[0]);
  const Notes = Application('Notes');
  const iso = d => d ? new Date(d).toISOString() : '';
  const html = t => String(t || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').split('\n').map(l => '<div>' + (l || '<br>') + '</div>').join('');
  const folderOf = n => { try { return n.container().name(); } catch (e) { return ''; } };
  if (a.op === 'search') {
    const q = String(a.query || '');
    const sel = q ? Notes.notes.whose({ _or: [{ name: { _contains: q } }, { plaintext: { _contains: q } }] }) : Notes.notes;
    const ids = sel.id(), names = sel.name(), dates = sel.modificationDate();
    const rows = ids.map((id, i) => ({ id, name: names[i], modified: dates[i] ? +dates[i] : 0, i }));
    rows.sort((x, y) => y.modified - x.modified);
    const top = rows.slice(0, Math.min(40, a.limit || 15));
    return JSON.stringify(top.map(r => { const n = Notes.notes.byId(r.id); let text = ''; try { text = n.plaintext(); } catch (e) {}
      return { id: r.id, name: r.name, folder: folderOf(n), modified: iso(r.modified), preview: text.slice(0, 280) }; }));
  }
  if (a.op === 'read') {
    const n = Notes.notes.byId(a.id);
    return JSON.stringify({ id: a.id, name: n.name(), folder: folderOf(n), modified: iso(n.modificationDate()), text: n.plaintext() });
  }
  if (a.op === 'create') {
    const props = { name: String(a.title || 'Note'), body: '<div><h1>' + html(a.title).replace(/<\/?div>/g, '') + '</h1></div>' + html(a.text) };
    let made;
    if (a.folder) { const f = Notes.folders.whose({ name: a.folder })(); if (!f.length) return JSON.stringify({ error: 'No Notes folder with that name.' }); made = Notes.make({ new: 'note', withProperties: props, at: f[0] }); }
    else made = Notes.make({ new: 'note', withProperties: props });
    return JSON.stringify({ id: made.id(), name: made.name(), folder: folderOf(made) });
  }
  if (a.op === 'append') {
    const n = Notes.notes.byId(a.id);
    n.body = n.body() + html(a.text);
    return JSON.stringify({ id: a.id, name: n.name() });
  }
  if (a.op === 'folders') return JSON.stringify(Notes.folders.name());
  return JSON.stringify({ error: 'Unknown operation.' });
}`;

function notes(args) {
  return new Promise(resolve => {
    execFile(
      '/usr/bin/osascript',
      ['-l', 'JavaScript', '-e', SCRIPT, JSON.stringify(args)],
      { timeout: 60_000, maxBuffer: 20 * 1024 * 1024 },
      (err, out, errOut) => {
        if (err) {
          const msg = String(errOut || err.message);
          if (/-1743|not allowed|Not authori/i.test(msg)) return resolve({ denied: true });
          if (/-1728|Can.t get/i.test(msg)) return resolve({ error: 'That note was not found.' });
          return resolve({ error: msg.trim().split('\n').pop().slice(0, 300) });
        }
        try {
          resolve(JSON.parse(out));
        } catch {
          resolve({ error: 'Notes gave an unexpected answer.' });
        }
      },
    );
  });
}

module.exports = { notes };
