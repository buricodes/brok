(() => {
  const esc = s =>
    String(s ?? '').replace(
      /[&<>"']/g,
      c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
    );
  const LOOKS = {
    calm: {
      name: 'Calm',
      bg: 'F3F1EC',
      fg: '1D1F1C',
      soft: '4C5049',
      hi: '1F5A45',
      rule: 'D3D1CB',
      font: 'Avenir Next',
      body: 'Avenir Next',
      weight: 600,
    },
    magazine: {
      name: 'Magazine',
      bg: 'FFFFFF',
      fg: '111111',
      soft: '444444',
      hi: 'B5361C',
      rule: 'CFCFCF',
      font: 'Georgia',
      body: 'Helvetica Neue',
      weight: 400,
    },
    night: {
      name: 'Night',
      bg: '14181F',
      fg: 'F4F2EE',
      soft: 'B8BCC4',
      hi: 'FFC24B',
      rule: '444A54',
      font: 'Helvetica Neue',
      body: 'Helvetica Neue',
      weight: 700,
    },
  };
  const kind = (s, i) =>
    s.cover || (i === 0 && !s.table && !s.bars && !s.points?.length)
      ? 'cover'
      : s.table
        ? 'table'
        : s.bars
          ? 'bars'
          : s.quote
            ? 'quote'
            : 'text';
  const len = s => String(s || '').length;
  const head = (s, wide) => {
    const n = len(s.title);
    return wide ? (n > 90 ? 30 : n > 60 ? 36 : 42) : n > 70 ? 28 : n > 45 ? 34 : 42;
  };
  const cover = (s, look) => {
    const n = len(s.title);
    const k = s.picture ? 1 : 1.12;
    return Math.round(
      (n > 70 ? 38 : n > 42 ? 50 : look === 'night' ? 76 : 66) *
        k *
        (look === 'magazine' && s.picture ? 0.84 : 1),
    );
  };
  const words = (s, wide) => {
    const n = len(s.text) + (s.points || []).reduce((t, p) => t + len(p) + 40, 0);
    return wide ? (n > 700 ? 16 : n > 420 ? 19 : 22) : n > 480 ? 15 : n > 300 ? 18 : 21;
  };
  const cells = t => {
    const n = Math.max(...[t.head, ...t.rows].map(r => r.reduce((a, c) => a + Math.max(4, len(c)), 0)));
    return Math.min(t.rows.length > 7 ? 15 : t.rows.length > 5 ? 17 : 21, n > 90 ? 14 : n > 64 ? 16 : 21);
  };
  const num = (v, unit) => {
    const t = Number(v).toLocaleString('en-GB', { maximumFractionDigits: 2 });
    return !unit
      ? t
      : /^[£$€¥]$/.test(unit)
        ? (v < 0 ? '−' : '') + unit + t.replace('-', '')
        : t + (unit === '%' ? '%' : ' ' + unit);
  };
  const isNum = c => /^[\s£$€¥+−-]*[\d.,]+\s*(%|[a-zA-Z]{0,3})$/.test(String(c));
  function draw(s, i, look, src) {
    const k = kind(s, i);
    const pic =
      s.picture && src(s.picture)
        ? `<img class="dq-i" src="${esc(src(s.picture))}" alt="${esc(s.alt || '')}">`
        : '';
    const side = pic && k !== 'cover';
    const st = n => ` style="font-size:${n}em"`;
    const words2 = () =>
      `${s.text ? `<p>${esc(s.text).replace(/\n+/g, '<br>')}</p>` : ''}${s.points?.length ? `<ul>${s.points.map(p => `<li>${esc(p)}</li>`).join('')}</ul>` : ''}`;
    let inner;
    if (k === 'cover')
      inner = `<div class="dq-t"><h1${st(cover(s, look))}>${esc(s.title)}</h1>${s.text ? `<div class="dq-w"${st(len(s.text) > 120 ? 18 : 22)}><p>${esc(s.text)}</p></div>` : ''}</div>`;
    else if (k === 'quote')
      inner = `<div class="dq-t"><h2 class="dq-q"${st(len(s.quote) > 160 ? 30 : len(s.quote) > 90 ? 38 : 48)}>“${esc(s.quote)}”</h2><div class="dq-w"${st(20)}><p>${esc([s.title, s.text].filter(Boolean).join(', '))}</p></div></div>`;
    else if (k === 'table') {
      const t = s.table;
      const right = t.head.map((_, c) => c > 0 && t.rows.every(r => !r[c] || isNum(r[c])));
      inner = `<div class="dq-t"><h2${st(head(s, !side))}>${esc(s.title)}</h2><table${st(cells(t))}><tr>${t.head.map((c, n) => `<th class="${right[n] ? 'dq-r' : ''}">${esc(c)}</th>`).join('')}</tr>${t.rows.map((r, n) => `<tr class="${n === t.mark ? 'dq-hi' : ''}">${t.head.map((_, c) => `<td class="${right[c] ? 'dq-r' : ''}">${esc(r[c])}</td>`).join('')}</tr>`).join('')}</table>${s.text ? `<div class="dq-w"${st(17)}><p>${esc(s.text)}</p></div>` : ''}</div>`;
    } else if (k === 'bars') {
      const b = s.bars;
      const top = Math.max(...b.values.map(Math.abs), 1e-9);
      inner = `<div class="dq-t"><h2${st(head(s, !side))}>${esc(s.title)}</h2><div class="dq-b"${st(b.values.length > 6 ? 16 : 19)}>${b.values.map((v, n) => `<div class="${n === b.mark ? 'dq-hi' : ''}"><span>${esc(b.labels[n])}</span><i><u style="width:${((Math.abs(v) / top) * 100).toFixed(2)}%"></u></i><b>${esc(num(v, b.unit))}</b></div>`).join('')}</div>${s.text ? `<div class="dq-w"${st(17)}><p>${esc(s.text)}</p></div>` : ''}</div>`;
    } else
      inner = `<div class="dq-t"><h2${st(head(s, !side))}>${esc(s.title)}</h2><div class="dq-w"${st(words(s, !side))}>${words2()}</div></div>`;
    return `<div class="dsl l-${look} dq-${k}${pic ? ' dq-pic' : ''}${i % 2 ? ' dq-odd' : ''}"><div class="dsi">${pic}${inner}</div></div>`;
  }
  const CSS = `.dsl{container-type:size;position:relative;width:100%;aspect-ratio:16/9;overflow:hidden;-webkit-font-smoothing:antialiased;text-align:start;background:var(--bg);color:var(--fg);letter-spacing:normal}
.dsi{position:absolute;inset:0;font-size:calc(100cqw/960);font-weight:400}.dsl *{box-sizing:border-box}.dsl h1,.dsl h2,.dsl p,.dsl ul{margin:0;padding:0;overflow-wrap:anywhere}
${Object.entries(LOOKS)
  .map(
    ([k, l]) =>
      `.l-${k}{--bg:#${l.bg};--fg:#${l.fg};--soft:#${l.soft};--hi:#${l.hi};--rl:#${l.rule};--hf:"${l.font}",${k === 'magazine' ? 'serif' : 'sans-serif'};--bf:"${l.body}",sans-serif;--hw:${l.weight}}`,
  )
  .join('')}
.dsl h1,.dsl h2{font-family:var(--hf);font-weight:var(--hw);color:var(--fg);letter-spacing:-.025em;line-height:1.07;text-wrap:balance}.dsl h2{letter-spacing:-.02em;line-height:1.13}
.dq-t{position:absolute;left:56em;right:56em;top:52em;bottom:44em;display:flex;flex-direction:column;min-width:0}.dq-text .dq-t,.dq-quote .dq-t,.dq-cover .dq-t{justify-content:center}.dq-text:not(.dq-pic) .dq-t{justify-content:flex-start;padding-top:32em}
.dq-w{font-family:var(--bf);color:var(--soft);line-height:1.48}.dq-t>.dq-w{margin-top:1.05em}.dq-w p+ul{margin-top:.8em}.dq-w ul{list-style:none}.dq-w li{position:relative;padding:0 0 .55em 1.15em}.dq-w li::before{content:"";position:absolute;left:0;top:.62em;width:.42em;height:.12em;background:var(--hi)}
.dq-text:not(.dq-pic) .dq-w{max-width:34em}.dq-i{position:absolute;object-fit:cover}
.dq-pic:not(.dq-cover) .dq-t{left:520em;right:52em}.dq-pic:not(.dq-cover) .dq-i{left:0;top:0;width:470em;height:540em}.dq-pic.dq-odd:not(.dq-cover) .dq-t{left:56em;right:510em}.dq-pic.dq-odd:not(.dq-cover) .dq-i{left:auto;right:0}.l-calm.dq-pic:not(.dq-cover) .dq-i{left:52em;top:52em;width:416em;height:436em}.l-calm.dq-pic.dq-odd:not(.dq-cover) .dq-i{left:auto;right:52em}
.l-calm.dq-cover.dq-pic .dq-i{right:0;top:0;width:480em;height:540em}.l-calm.dq-cover.dq-pic .dq-t{right:520em}.l-magazine.dq-cover.dq-pic .dq-i{left:0;top:0;width:960em;height:300em}.l-magazine.dq-cover.dq-pic .dq-t{top:318em;bottom:28em}
.l-night.dq-cover.dq-pic .dq-i{left:0;top:0;width:960em;height:540em;filter:brightness(.48)}.l-night.dq-cover .dq-t{justify-content:flex-end}.l-night.dq-cover.dq-pic .dq-w{color:#eee}
.dsl table{border-collapse:collapse;width:100%;margin-top:1.4em;font-family:var(--bf);font-variant-numeric:tabular-nums;color:var(--fg)}.dsl td,.dsl th{padding:.62em .6em .62em 0;border-bottom:.07em solid var(--rl);text-align:left;font-weight:500;line-height:1.25;overflow-wrap:anywhere;vertical-align:top}.dsl th{font-size:.78em;color:var(--soft);padding:.4em .77em .4em 0}.dsl .dq-r{text-align:right;padding-right:0;white-space:nowrap}.dsl .dq-hi td{color:var(--hi);font-weight:650}
.dq-b{margin-top:1.8em;font-family:var(--bf);display:flex;flex-direction:column;gap:.62em}.dq-b>div{display:grid;grid-template-columns:9.5em minmax(0,1fr) 6em;gap:1em;align-items:center;line-height:1.25}.dq-b span{color:var(--soft);overflow:hidden;text-overflow:ellipsis;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical}.dq-b i{height:1.5em;display:block}.dq-b u{display:block;height:100%;min-width:.12em;background:var(--soft);opacity:.5}.dq-b b{font-weight:600;text-align:right;font-variant-numeric:tabular-nums;white-space:nowrap}.dq-b .dq-hi u{background:var(--hi);opacity:1}.dq-b .dq-hi b,.dq-b .dq-hi span{color:var(--hi)}.dq-pic .dq-b>div{grid-template-columns:6em minmax(0,1fr) 4.6em}`;
  globalThis.DeckDraw = { LOOKS, CSS, draw, kind, head, cover, words, cells, num, isNum };
})();
