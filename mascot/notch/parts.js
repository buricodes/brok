const CAM = 256;
const esc = s =>
  String(s ?? '').replace(
    /[&<>"']/g,
    c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
  );
const cleanForReading = text =>
  String(text || '')
    .replace(/```\w*\n?/g, '')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/\*\*|__|`/g, '')
    .replace(/^#+\s*/gm, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
const botOf = id => D.bots.find(b => b.id === id) || { id, name: 'Brok' };
const brokBot = () => botOf(D.main || BROK);
const colorOf = b => {
  const F = window.BrokFaces;
  const k = F && F.colorOf(b);
  return (F && k && F.COLORS[k]) || (b.id === (D.main || BROK) ? '#FF2D96' : '#b591ff');
};

function faceHtml(bot, size, cls = '') {
  const F = window.BrokFaces;
  let svg = F
    ? F.svgFor(bot, D.main || BROK)
    : '<svg viewBox="0 0 40 40"><g class="fb"><circle cx="20" cy="20.5" r="15.6" fill="#FF2D96"/><g class="fe"><rect x="19.5" y="11.7" width="3.8" height="7.4" rx="1.9" fill="#121212" transform="rotate(-35 21.4 15.4)"/><rect x="27.1" y="8.6" width="3.2" height="6.9" rx="1.6" fill="#121212" transform="rotate(-35 28.7 12.05)"/></g></g></svg>';
  svg = svg
    .replace('<g class="fe">', '<g class="fe"><g class="bl">')
    .replace(/<\/g><\/g><\/svg>$/, '</g></g></g></svg>');
  return `<span class="face ${cls}" style="width:${size}px;height:${size}px">${svg}</span>`;
}
const CARD_ICON =
  '<svg class="cardicon" width="16" height="14" viewBox="0 0 16 14" aria-label="A card from Brok"><rect x="1" y="1" width="14" height="12" rx="3.2" fill="#ff7fbf"/><path d="M4.2 5.2h7.6M4.2 8.6h4.6" stroke="#1a0610" stroke-width="1.5" stroke-linecap="round"/></svg>';
const cardEar = () =>
  `<span class="ear" data-peek="card" data-act="peek" data-key="card" style="gap:6px">${CARD_ICON}</span>`;
const dot = c => `<span class="dot" style="--c:${c}"><i></i><i></i></span>`;
const check = (bg, fg, s = 18) =>
  `<span style="width:${s}px;height:${s}px;border-radius:50%;background:${bg};display:flex;align-items:center;justify-content:center;flex:none"><svg width="10" height="10" viewBox="0 0 13 13"><path d="M2 7l3 3 6-7" stroke="${fg}" stroke-width="2.4" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg></span>`;
const elapsed = from => {
  const s = Math.max(0, Math.round((Date.now() - from) / 1000));
  return s < 60
    ? `${s}s`
    : s < 3600
      ? `${Math.floor(s / 60)}m`
      : `${Math.floor(s / 3600)}h ${Math.floor(s / 60) % 60}m`;
};
const ago = t => {
  const m = Math.round((Date.now() - t) / 60000);
  return m < 1
    ? 'just now'
    : m < 60
      ? `${m} min ago`
      : m < 1440
        ? `${Math.round(m / 60)} h ago`
        : m < 2880
          ? 'yesterday'
          : `${Math.round(m / 1440)} days ago`;
};
const clock = t => {
  const d = new Date(t);
  const today = new Date().toDateString() === d.toDateString();
  return today
    ? d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })
    : d.toLocaleDateString('en-GB', { weekday: 'short' }) +
        ' ' +
        d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
};
