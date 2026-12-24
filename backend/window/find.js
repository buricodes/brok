const find = { open: false, q: '', hits: [], at: 0 };
const canHighlight = typeof Highlight === 'function' && !!CSS.highlights;
function openFind() {
  find.open = true;
  $('findbar').hidden = false;
  const box = $('findq');
  box.focus();
  box.select();
  if (box.value) findRun(true);
}
function closeFind() {
  find.open = false;
  find.hits = [];
  $('findbar').hidden = true;
  if (canHighlight) {
    CSS.highlights.delete('find');
    CSS.highlights.delete('find-now');
  }
  $('input').focus();
}
function findRun(jump) {
  const q = $('findq').value.trim().toLowerCase();
  const changed = q !== find.q;
  find.q = q;
  find.hits = [];
  if (q) {
    const walk = document.createTreeWalker($('rows'), NodeFilter.SHOW_TEXT, {
      acceptNode: n =>
        n.parentElement.closest('.msg') && !n.parentElement.closest('button,.msgacts,.follow')
          ? NodeFilter.FILTER_ACCEPT
          : NodeFilter.FILTER_REJECT,
    });
    for (let n; (n = walk.nextNode());) {
      const low = n.data.toLowerCase();
      for (let i = low.indexOf(q); i >= 0; i = low.indexOf(q, i + q.length)) {
        const r = new Range();
        r.setStart(n, i);
        r.setEnd(n, i + q.length);
        find.hits.push(r);
      }
    }
  }
  if (changed || find.at >= find.hits.length) find.at = Math.max(0, find.hits.length - 1);
  paintFind(jump);
}
function paintFind(jump) {
  const n = find.hits.length;
  const cur = find.hits[find.at];
  $('findn').textContent = !find.q
    ? ''
    : n
      ? `${find.at + 1} of ${n}`
      : more
        ? 'Not in loaded messages'
        : 'No matches';
  $('findmore').hidden = !(find.q && !n && more);
  if (canHighlight) {
    CSS.highlights.set('find', new Highlight(...find.hits.filter(r => r !== cur)));
    if (cur) CSS.highlights.set('find-now', new Highlight(cur));
    else CSS.highlights.delete('find-now');
  }
  if (jump && cur) {
    const box = $('chat');
    const r = cur.getBoundingClientRect();
    const v = box.getBoundingClientRect();
    if (r.top < v.top + 70 || r.bottom > v.bottom - 20) box.scrollTop += r.top - v.top - v.height / 2;
  }
}
function findStep(d) {
  const n = find.hits.length;
  if (!n) return;
  find.at = (find.at + d + n) % n;
  paintFind(true);
}
$('findq').addEventListener('input', () => findRun(true));
$('findq').addEventListener('keydown', e => {
  if (e.key === 'Enter') {
    e.preventDefault();
    findStep(e.shiftKey ? 1 : -1);
  }
});
