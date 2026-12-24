const sentIcon = key => `/brok/day/icon?k=${encodeURIComponent(key)}`;

function sentSource({ from, note }) {
  const place = note || from.title || from.app;
  if (!place) return '';
  const icon = from.app
    ? `<img src="${esc(sentIcon(from.app))}" alt="${esc(from.app)}" title="${esc(from.app)}" onerror="this.remove()">`
    : '';
  const name = from.url
    ? `<a href="${esc(from.url)}" target="_blank" rel="noreferrer">${esc(place)}</a>`
    : `<span>${esc(place)}</span>`;
  return `<div class="sent-from">${icon}${name}</div>`;
}
function sentItem(sent) {
  if (sent.kind === 'text') return `<blockquote class="sent-text">“${esc(sent.text)}”</blockquote>`;
  if (sent.kind === 'link')
    return `<a class="sent-link" href="${esc(sent.link)}" target="_blank" rel="noreferrer">${esc(sent.name)}</a>`;
  return '';
}
const sentHtml = sent =>
  `${sentItem(sent)}${sentSource(sent)}${sent.words ? `<div class="msg">${esc(sent.words)}</div>` : ''}`;
