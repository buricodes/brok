(() => {
  const calm = () => Kit.calm();
  const OUT = 'cubic-bezier(.23,1,.32,1)';
  const GLIDE_ = 'cubic-bezier(.2,0,0,1)';
  const words = s => new Set(s.split(' '));
  const NUM = '\\b(?:0[xXbBoO][\\da-fA-F_]+|\\d[\\d_]*(?:\\.\\d+)?(?:[eE][+-]?\\d+)?)\\w*';
  const Q2 = '"(?:\\\\.|[^"\\\\\\n])*"?';
  const Q1 = "'(?:\\\\.|[^'\\\\\\n])*'?";
  const QT = '`(?:\\\\[\\s\\S]|[^`\\\\])*`?';
  const SLASH = '\\/\\/[^\\n]*|\\/\\*[\\s\\S]*?(?:\\*\\/|$)';
  const HASH = '(?<![\\w$&{])#[^\\n]*';
  const VALUES = words('true false null undefined None True False nil NaN Infinity NULL TRUE FALSE');
  const C =
    'break case catch class const continue default do else enum export extends finally for if implements import in instanceof interface new package private protected public return static super switch this throw throws try typeof void while yield async await from of let var function delete';
  const FAMILY = {
    js: {
      c: SLASH,
      s: [Q2, Q1, QT],
      k: words(C + ' as type readonly declare namespace abstract keyof satisfies get set'),
    },
    py: {
      c: HASH,
      s: ['"""[\\s\\S]*?(?:"""|$)', "'''[\\s\\S]*?(?:'''|$)", Q2, Q1],
      k: words(
        'and as assert async await break class continue def del elif else except finally for from global if import in is lambda nonlocal not or pass raise return try while with yield match case self',
      ),
    },
    sh: {
      c: HASH,
      s: [Q2, "'[^']*'?"],
      k: words(
        'if then else elif fi for while do done case esac function in return export local sudo cd echo exit set source',
      ),
      extra: ['p', '\\$\\{?\\w+\\}?|(?<=\\s)--?[a-zA-Z][\\w-]*'],
    },
    go: {
      c: SLASH,
      s: [Q2, Q1, QT],
      k: words(
        'break case chan const continue default defer else fallthrough for func go goto if import interface map package range return select struct switch type var string int error bool',
      ),
    },
    rust: {
      c: SLASH,
      s: [Q2, "'(?:\\\\.|[^'\\\\\\n])'"],
      k: words(
        'as async await break const continue crate dyn else enum extern fn for if impl in let loop match mod move mut pub ref return self Self static struct super trait type unsafe use where while',
      ),
    },
    swift: {
      c: SLASH,
      s: ['"""[\\s\\S]*?(?:"""|$)', Q2],
      k: words(
        'actor as async await break case catch class continue default defer do else enum extension for func guard if import in init inout internal is let mutating nonisolated override private protocol public repeat return self Self some static struct super switch throw throws try var where while any',
      ),
    },
    c: {
      c: SLASH,
      s: [Q2, Q1],
      k: words(
        C +
          ' auto bool char double float int long short signed unsigned struct union sizeof using namespace template virtual override final string val fun object when data internal sealed foreach echo',
      ),
      extra: ['k', '^\\s*#\\s*\\w+'],
    },
    rb: {
      c: HASH,
      s: [Q2, Q1],
      k: words(
        'alias and begin break case class def do else elsif end ensure for if in module next not or redo require rescue retry return self super then undef unless until when while yield',
      ),
      extra: ['p', '(?<!:):\\w+|@\\w+'],
    },
    sql: {
      c: '--[^\\n]*|\\/\\*[\\s\\S]*?(?:\\*\\/|$)',
      s: [Q1, Q2],
      any: true,
      k: words(
        'select from where insert into values update set delete create table alter drop index view join left right inner outer full on as and or not null is in between like order by group having limit offset union all distinct case when then else end primary key foreign references default unique with returning exists cascade if begin commit',
      ),
    },
    json: { c: SLASH, s: [], k: words(''), extra: ['p', Q2 + '(?=\\s*:)'], more: ['s', Q2] },
    css: {
      c: '\\/\\*[\\s\\S]*?(?:\\*\\/|$)',
      s: [Q2, Q1],
      k: words(''),
      extra: ['k', '@[\\w-]+|![a-z]+'],
      more: ['p', '--[\\w-]+|[\\w-]+(?=\\s*:[^:{}]*[;}\\n])'],
    },
    html: {
      c: '<!--[\\s\\S]*?(?:-->|$)',
      s: ['(?<==)"[^"]*"?', "(?<==)'[^']*'?"],
      k: words(''),
      extra: ['k', '<\\/?[\\w:!-]+|\\/?>'],
      more: ['p', '[\\w:@.-]+(?==["\'])'],
    },
    yaml: {
      c: HASH,
      s: [Q2, Q1],
      k: words('yes no on off'),
      extra: ['p', '^[ \\t]*(?:- +)?[\\w./-]+(?=\\s*[:=])|^\\s*\\[[^\\]\\n]+\\]'],
    },
  };
  const NAMES = {
    js: 'js javascript mjs cjs jsx ts tsx typescript mts',
    py: 'py python python3',
    sh: 'sh bash zsh shell console terminal fish dockerfile docker makefile',
    go: 'go golang',
    rust: 'rust rs',
    swift: 'swift',
    c: 'c h cpp c++ cc hpp cs csharp java kotlin kt scala dart php objc objective-c groovy glsl',
    rb: 'rb ruby elixir ex',
    sql: 'sql postgres postgresql mysql sqlite psql',
    json: 'json jsonc json5 ndjson',
    css: 'css scss less sass',
    html: 'html xml svg vue svelte htm plist',
    yaml: 'yaml yml toml ini env conf',
  };
  const SAY = {
    js: 'JavaScript',
    javascript: 'JavaScript',
    mjs: 'JavaScript',
    cjs: 'JavaScript',
    jsx: 'JavaScript',
    ts: 'TypeScript',
    tsx: 'TypeScript',
    typescript: 'TypeScript',
    py: 'Python',
    python: 'Python',
    sh: 'Terminal',
    bash: 'Terminal',
    zsh: 'Terminal',
    shell: 'Terminal',
    console: 'Terminal',
    terminal: 'Terminal',
    golang: 'Go',
    rs: 'Rust',
    cpp: 'C++',
    'c++': 'C++',
    cs: 'C#',
    csharp: 'C#',
    kt: 'Kotlin',
    rb: 'Ruby',
    yml: 'YAML',
    md: 'Markdown',
    diff: 'Changes',
    patch: 'Changes',
    docker: 'Dockerfile',
    objc: 'Objective-C',
  };
  const UPPER = words('html css json sql xml svg yaml toml ini php glsl csv scss');
  const familyOf = l => Object.keys(NAMES).find(k => NAMES[k].split(' ').includes(l)) || '';
  const sayLang = l =>
    SAY[l] ||
    (UPPER.has(l)
      ? l.toUpperCase()
      : l && l !== 'text' && l !== 'txt' && l !== 'plaintext'
        ? l[0].toUpperCase() + l.slice(1)
        : 'Text');
  const readers = new Map();
  function readerOf(name) {
    if (readers.has(name)) return readers.get(name);
    const f = FAMILY[name];
    const group = (n, src) => `(?<${n}>${src})`;
    const re = new RegExp(
      [
        group('c', f.c),
        f.extra && group('x', f.extra[1]),
        f.s.length && group('s', f.s.join('|')),
        f.more && group('m', f.more[1]),
        group('n', NUM + '|(?<=[:\\s,(])#[\\da-fA-F]{3,8}\\b'),
        group('w', '[A-Za-z_$][\\w$]*'),
      ]
        .filter(Boolean)
        .join('|'),
      'gm',
    );
    const r = { re, f };
    readers.set(name, r);
    return r;
  }
  function tokens(src, name) {
    const { re, f } = readerOf(name);
    const out = [];
    let at = 0;
    re.lastIndex = 0;
    for (const m of src.matchAll(re)) {
      const g = m.groups;
      if (!m[0]) continue;
      let cls = g.c ? 'c' : g.x ? f.extra[0] : g.s ? 's' : g.m ? f.more[0] : g.n ? 'n' : '';
      if (g.w)
        cls = f.k.has(f.any ? g.w.toLowerCase() : g.w)
          ? 'k'
          : VALUES.has(g.w)
            ? 'n'
            : /^\s*\(/.test(src.slice(m.index + g.w.length, m.index + g.w.length + 3))
              ? 'f'
              : '';
      if (!cls) continue;
      if (m.index > at) out.push(['', src.slice(at, m.index)]);
      out.push([cls, m[0]]);
      at = m.index + m[0].length;
    }
    if (at < src.length) out.push(['', src.slice(at)]);
    return out;
  }
  const COLOUR_MAX = 60_000;
  const LINES_MAX = 4000;
  function linesOf(src, lang) {
    if (/^(diff|patch)$/.test(lang))
      return src
        .split('\n')
        .map(l =>
          /^(\+\+\+|---|@@|diff |index )/.test(l)
            ? `<i class="c">${esc(l)}</i>`
            : l[0] === '+'
              ? `<i class="a">${esc(l)}</i>`
              : l[0] === '-'
                ? `<i class="d">${esc(l)}</i>`
                : esc(l),
        );
    const fam = familyOf(lang);
    if (!fam || src.length > COLOUR_MAX) return src.split('\n').map(esc);
    const lines = [''];
    for (const [cls, text] of tokens(src, fam))
      text.split('\n').forEach((part, i) => {
        if (i) lines.push('');
        if (part) lines[lines.length - 1] += cls ? `<i class="${cls}">${esc(part)}</i>` : esc(part);
      });
    return lines;
  }
  const seenCode = new Map();
  function code(info, src) {
    const [first = '', ...rest] = String(info || '')
      .trim()
      .split(/\s+/);
    const name = rest
      .join(' ')
      .replace(/^(title|file|filename)=/i, '')
      .replace(/^["'{(]+|["'})]+$/g, '');
    const file = name || (/[\w-]\.\w{1,8}$/.test(first) ? first.split(':').pop() : '');
    const lang = (/\.(\w+)$/.exec(first)?.[1] || first.split(':')[0]).toLowerCase();
    const text = src.replace(/\n$/, '');
    const key = lang + '\0' + text;
    let body = seenCode.get(key);
    if (!body) {
      const lines = linesOf(text, lang);
      const cut = lines.length > LINES_MAX;
      body =
        lines
          .slice(0, LINES_MAX)
          .map(l => `<span class="ln"><span>${l || ' '}</span></span>`)
          .join('') +
        (cut
          ? `<span class="ln"><span class="c">${(lines.length - LINES_MAX).toLocaleString('en-GB')} more lines. Copy takes all of them.</span></span>`
          : '');
      if (seenCode.size > 200) seenCode.delete(seenCode.keys().next().value);
      seenCode.set(key, body);
    }
    const one = !text.includes('\n');
    const cut = text.split('\n').length > LINES_MAX;
    return `<div class="cd${one ? ' one' : ''}"${file || lang ? '' : ' data-plain'}${cut ? ` data-all="${esc(text)}"` : ''}><div class="cdh"><span title="${esc(file || '')}">${esc(file || sayLang(lang))}</span><button type="button" data-rich="wrap" aria-pressed="false" hidden>Wrap lines</button><button type="button" data-rich="copy">Copy</button></div><pre tabindex="0" aria-label="Code, ${esc(file || sayLang(lang))}"><code>${body}</code></pre></div>`;
  }
  const codeText = box =>
    box.dataset.all ??
    [...box.querySelectorAll('.ln > span')].map(l => (l.textContent === ' ' ? '' : l.textContent)).join('\n');

  const NUMERIC =
    /^[\s\u00a0]*(?:[-+−]?[£$€¥]?|[£$€¥][-+−]?)\d[\d.,\s\u00a0]*(?:%|[a-zA-Z]{1,3})?[\s\u00a0]*$/;
  const NOTHING = /^[\s\u00a0–—-]*$/;
  function table(head, align, body, inline) {
    const side = head.map((_, i) =>
      /^:.*:$/.test(align[i] || '')
        ? 'mid'
        : /:$/.test(align[i] || '')
          ? 'num'
          : /^:/.test(align[i] || '')
            ? ''
            : (() => {
                const v = body.map(r => (r[i] || '').replace(/[*_`~]/g, '')).filter(x => !NOTHING.test(x));
                return v.length && v.every(x => NUMERIC.test(x)) ? 'num' : '';
              })(),
    );
    const cell = (tag, t, i) =>
      `<${tag}${side[i] ? ` class="${side[i]}"` : ''}${tag === 'th' ? ' scope="col"' : ''}>${inline(t || '')}</${tag}>`;
    return `<div class="tbx"><div class="tbs" tabindex="0" role="region" aria-label="Table"><table><thead><tr>${head.map((h, i) => cell('th', h, i)).join('')}</tr></thead><tbody>${body.map(r => `<tr>${head.map((_, i) => cell('td', r[i], i)).join('')}</tr>`).join('')}</tbody></table></div><button type="button" class="qk" data-rich="table" aria-haspopup="menu">Copy table</button></div>`;
  }
  const gridOf = box =>
    [...box.querySelectorAll('tr')].map(tr =>
      [...tr.children].map(c => c.innerText.replace(/\s+/g, ' ').trim()),
    );
  const wide = s =>
    [...new Intl.Segmenter().segment(s)].reduce(
      (n, { segment }) =>
        n +
        (/\p{Extended_Pictographic}|[\u1100-\u115f\u2e80-\ua4cf\uac00-\ud7a3\uf900-\ufaff\ufe30-\ufe6f\uff00-\uff60]/u.test(
          segment,
        )
          ? 2
          : 1),
      0,
    );
  const pad = (s, n, right) =>
    right ? ' '.repeat(Math.max(0, n - wide(s))) + s : s + ' '.repeat(Math.max(0, n - wide(s)));
  const safe = t => (/^[=+@\-\t]/.test(t) && !NUMERIC.test(t) ? "'" + t : t);
  const FORMS = {
    message: (g, right) => {
      const w = g[0].map((_, i) => Math.max(...g.map(r => wide(r[i] || ''))));
      const line = r =>
        r
          .map((c, i) => pad(c, w[i], right[i]))
          .join('  ')
          .trimEnd();
      return (
        '```\n' +
        [line(g[0]), w.map(n => '-'.repeat(n)).join('  '), ...g.slice(1).map(line)]
          .join('\n')
          .replaceAll('```', "'''") +
        '\n```'
      );
    },
    sheet: g => g.map(r => r.map(c => safe(c).replace(/\t/g, ' ')).join('\t')).join('\n'),
    markdown: (g, right) => {
      const line = r => `| ${r.map(c => c.replaceAll('|', '\\|')).join(' | ')} |`;
      return [
        line(g[0]),
        `| ${right.map(r => (r ? '---:' : '---')).join(' | ')} |`,
        ...g.slice(1).map(line),
      ].join('\n');
    },
  };
  const DONE = {
    message: 'Copied, ready to paste in a message',
    sheet: 'Copied, ready for a spreadsheet',
    markdown: 'Copied as Markdown',
  };
  async function copyTable(box, how) {
    const g = gridOf(box);
    const right = [...box.querySelectorAll('th')].map(t => t.classList.contains('num'));
    const text = FORMS[how](g, right);
    if (how === 'sheet') {
      const html = `<table>${g.map(r => `<tr>${r.map(c => `<td>${esc(safe(c))}</td>`).join('')}</tr>`).join('')}</table>`;
      await navigator.clipboard.write([
        new ClipboardItem({
          'text/plain': new Blob([text], { type: 'text/plain' }),
          'text/html': new Blob([html], { type: 'text/html' }),
        }),
      ]);
    } else await navigator.clipboard.writeText(text);
    tell(box.querySelector('.qk'), DONE[how]);
  }
  function tell(b, text) {
    b.dataset.was ??= b.textContent;
    b.textContent = text;
    b.setAttribute('aria-live', 'polite');
    if (!calm())
      b.animate(
        [
          { opacity: 0, transform: 'translateY(4px)' },
          { opacity: 1, transform: 'none' },
        ],
        { duration: 200, easing: OUT },
      );
    clearTimeout(b.back);
    b.back = setTimeout(() => {
      b.textContent = b.dataset.was;
    }, 1800);
  }

  const drawn = new Map();
  const DRAW_MAX = 20_000;
  let library = null;
  let turn = Promise.resolve();
  let drawId = 0;
  const plainSource = src =>
    src
      .replace(/^\s*---\n[\s\S]*?\n---\s*\n/, '')
      .replace(/%%\{[\s\S]*?\}%%/g, '')
      .trim();
  function loadLibrary() {
    return (library ||= new Promise((ok, no) => {
      const s = document.createElement('script');
      s.src = '/brok/mermaid.js';
      s.onerror = () => {
        library = null;
        no(new Error('The drawing part did not load'));
      };
      s.onload = () => {
        const pink = '#d81b7a';
        const card_ = '#2a2a2d';
        const line = '#85858b';
        const text = '#f5f5f5';
        const soft = '#1d1d1f';
        mermaid.initialize({
          startOnLoad: false,
          securityLevel: 'strict',
          theme: 'base',
          suppressErrorRendering: true,
          maxTextSize: DRAW_MAX,
          htmlLabels: false,
          fontFamily: '-apple-system, BlinkMacSystemFont, "SF Pro Text", system-ui, sans-serif',
          flowchart: {
            htmlLabels: false,
            curve: 'basis',
            nodeSpacing: 34,
            rankSpacing: 44,
            padding: 14,
            useMaxWidth: true,
          },
          sequence: { mirrorActors: false, useMaxWidth: true },
          themeVariables: {
            darkMode: true,
            background: '#121212',
            fontSize: '13.5px',
            primaryColor: card_,
            primaryTextColor: text,
            primaryBorderColor: '#4a4a4f',
            secondaryColor: '#33262d',
            secondaryTextColor: text,
            secondaryBorderColor: '#4a4a4f',
            tertiaryColor: soft,
            tertiaryTextColor: text,
            tertiaryBorderColor: '#3a3a3e',
            lineColor: line,
            textColor: text,
            mainBkg: card_,
            nodeBorder: '#4a4a4f',
            clusterBkg: '#19191b',
            clusterBorder: '#333337',
            edgeLabelBackground: '#121212',
            titleColor: text,
            actorBkg: card_,
            actorBorder: '#4a4a4f',
            actorTextColor: text,
            actorLineColor: '#4a4a4f',
            signalColor: line,
            signalTextColor: text,
            labelBoxBkgColor: soft,
            labelBoxBorderColor: '#4a4a4f',
            labelTextColor: text,
            loopTextColor: text,
            noteBkgColor: '#3a2530',
            noteTextColor: text,
            noteBorderColor: '#6b3550',
            activationBkgColor: pink,
            activationBorderColor: pink,
            sequenceNumberColor: text,
            pie1: pink,
            pie2: '#4b74e0',
            pie3: '#1f9f7a',
            pie4: '#d98a2b',
            pie5: '#8d5fe0',
            pie6: '#4f9fb8',
            pie7: '#c9574a',
            pie8: '#7a7a80',
            pieTitleTextColor: text,
            pieSectionTextColor: '#fff',
            pieLegendTextColor: text,
            pieStrokeColor: '#121212',
            pieOuterStrokeWidth: '0px',
            pieOpacity: 1,
            cScale0: '#7c2450',
            cScale1: '#2f4b91',
            cScale2: '#1d6b54',
            cScale3: '#8a5a1e',
            cScale4: '#5b3f94',
            cScale5: '#2f6675',
            cScaleLabel0: text,
            cScaleLabel1: text,
            cScaleLabel2: text,
            cScaleLabel3: text,
            cScaleLabel4: text,
            cScaleLabel5: text,
            sectionBkgColor: '#19191b',
            altSectionBkgColor: '#151517',
            gridColor: '#3a3a3e',
            taskBkgColor: '#7c2450',
            taskBorderColor: pink,
            taskTextColor: text,
            taskTextOutsideColor: text,
            taskTextLightColor: text,
            activeTaskBkgColor: pink,
            activeTaskBorderColor: pink,
            doneTaskBkgColor: '#3a3a3e',
            doneTaskBorderColor: '#4a4a4f',
            critBkgColor: '#a0372c',
            critBorderColor: '#c9574a',
            todayLineColor: pink,
          },
          themeCSS:
            '.node rect, .node polygon, .node circle, .node path, .actor, .cluster rect { filter: none !important; stroke-width: 1px !important } .node rect, .actor { rx: 10px; ry: 10px } .edgeLabel rect { opacity: 1 }',
        });
        ok(mermaid);
      };
      document.head.append(s);
    }));
  }
  function cleanSvg(raw) {
    const doc = new DOMParser().parseFromString(raw, 'text/html');
    const svg = doc.querySelector('svg');
    if (!svg) throw new Error('No drawing');
    svg.querySelectorAll('script,foreignObject,iframe,object,embed,image,use').forEach(e => e.remove());
    for (const e of [svg, ...svg.querySelectorAll('*')])
      for (const a of [...e.attributes])
        if (/^on/i.test(a.name) || (/href$/i.test(a.name) && !a.value.startsWith('#')))
          e.removeAttribute(a.name);
    svg.querySelectorAll('style').forEach(e => {
      e.textContent = e.textContent.replace(/@import[^;]*;?|url\((?!#|"#|'#)[^)]*\)/gi, '');
    });
    const box = svg.viewBox.baseVal;
    if (box?.width) {
      svg.setAttribute('width', Math.ceil(box.width));
      svg.setAttribute('height', Math.ceil(box.height));
      svg.style.maxWidth = '100%';
      svg.style.height = 'auto';
    }
    return svg.outerHTML;
  }
  function makeDrawing(src) {
    const run = async () => {
      const m = await loadLibrary();
      const text = plainSource(src);
      if (text.length > DRAW_MAX) throw new Error('Too long to draw');
      const id = `brokdraw${++drawId}`;
      try {
        return cleanSvg((await m.render(id, text)).svg);
      } finally {
        document.getElementById('d' + id)?.remove();
      }
    };
    const job = turn.then(run, run);
    turn = job.catch(() => {});
    return job;
  }
  const drawingHtml = svg =>
    `<div class="dgs" role="img" aria-label="Drawing">${svg}</div><div class="dga"><button type="button" class="qk" data-rich="save">Save as a picture</button><button type="button" class="qk" data-rich="closer">Look closer</button><button type="button" class="qk" data-rich="copysrc">Copy its text</button></div>`;
  function drawing(src, closed) {
    const v = drawn.get(src);
    if (!closed) return `<div class="dgx wait"><span class="wshine">Drawing…</span></div>`;
    if (v?.svg) return `<div class="dgx" data-src="${esc(src)}" data-ok>${drawingHtml(v.svg)}</div>`;
    if (v?.bad)
      return `<div class="dgx" data-src="${esc(src)}" data-ok>${code('mermaid Drawing', src)}<p class="dgn">This drawing has a mistake in it, so here is its text. Ask for it again to get it fixed.</p></div>`;
    return `<div class="dgx wait" data-src="${esc(src)}"><span class="wshine">Drawing…</span></div>`;
  }
  async function draw(el, animate) {
    const src = el.dataset.src;
    el.dataset.ok = '';
    if (!drawn.get(src)?.svg && !drawn.get(src)?.bad) {
      try {
        drawn.set(src, { svg: await makeDrawing(src) });
      } catch (e) {
        if (!library) return delete el.dataset.ok;
        drawn.set(src, { bad: String(e?.message || e) });
      }
      if (drawn.size > 60) drawn.delete(drawn.keys().next().value);
    }
    const chat = document.getElementById('chat');
    const stick = chat.scrollHeight - chat.scrollTop - chat.clientHeight < 140;
    for (const box of document.querySelectorAll('.dgx.wait[data-src]'))
      if (box.dataset.src === src) {
        const t = document.createElement('template');
        t.innerHTML = drawing(src, true);
        const fresh = t.content.firstElementChild;
        box.replaceWith(fresh);
        if (animate) ink(fresh);
      }
    if (stick) chat.scrollTop = chat.scrollHeight;
  }
  function ink(box) {
    if (calm()) return;
    const svg = box.querySelector('.dgs svg');
    if (!svg) return;
    const nodes = [
      ...svg.querySelectorAll(
        'g.node, g.actor, rect.actor, g.cluster, .pieCircle, .task, .mindmap-node, .section',
      ),
    ].slice(0, 80);
    const paths = [
      ...svg.querySelectorAll(
        'path.flowchart-link, path.relation, path.transition, .edgePaths path, line[class^=messageLine], path.edge',
      ),
    ].slice(0, 120);
    nodes.forEach((n, i) =>
      n.animate([{ opacity: 0 }, { opacity: 1 }], {
        duration: 300,
        delay: Math.min(900, i * 60),
        easing: 'ease-out',
        fill: 'backwards',
      }),
    );
    svg.querySelectorAll('.edgeLabel').forEach((n, i) =>
      n.animate([{ opacity: 0 }, { opacity: 1 }], {
        duration: 240,
        delay: 320 + Math.min(900, i * 60),
        fill: 'backwards',
      }),
    );
    paths.forEach((p, i) => {
      let len = 0;
      try {
        len = p.getTotalLength();
      } catch {}
      if (!len) return;
      const end = p.getAttribute('marker-end');
      p.removeAttribute('marker-end');
      const a = p.animate(
        [
          { strokeDasharray: `${len} ${len}`, strokeDashoffset: len },
          { strokeDasharray: `${len} ${len}`, strokeDashoffset: 0 },
        ],
        { duration: 520, delay: 120 + Math.min(1000, i * 70), easing: GLIDE_, fill: 'backwards' },
      );
      a.finished
        .catch(() => {})
        .then(() => {
          if (end) p.setAttribute('marker-end', end);
        });
    });
  }
  function svgUrl(box) {
    const svg = box.querySelector('.dgs svg').cloneNode(true);
    const b = svg.viewBox.baseVal;
    const w = Math.ceil(b.width);
    const h = Math.ceil(b.height);
    svg.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
    svg.setAttribute('width', w);
    svg.setAttribute('height', h);
    svg.style.background = '#121212';
    return {
      w,
      h,
      url: URL.createObjectURL(
        new Blob([new XMLSerializer().serializeToString(svg)], { type: 'image/svg+xml' }),
      ),
    };
  }
  async function savePicture(b) {
    const { url, w, h } = svgUrl(b.closest('.dgx'));
    const img = new Image();
    try {
      img.src = url;
      await img.decode();
      const gap = 24;
      const k = Math.min(3, 6000 / Math.max(w, h));
      const c = document.createElement('canvas');
      c.width = (w + gap * 2) * k;
      c.height = (h + gap * 2) * k;
      const g = c.getContext('2d');
      g.fillStyle = '#121212';
      g.fillRect(0, 0, c.width, c.height);
      g.drawImage(img, gap * k, gap * k, w * k, h * k);
      await api('save-drawing', { data: c.toDataURL('image/png').split(',')[1] });
      tell(b, 'Saved in Downloads');
    } finally {
      URL.revokeObjectURL(url);
    }
  }

  const marks = new Map();
  const wrapped = new Set();
  let quiet = true;
  const keyOf = box => {
    let row = box;
    while (row && !row._k) row = row.parentElement;
    if (!row) return '';
    return row._k + '#' + [...row.querySelectorAll('.cd')].indexOf(box);
  };
  function after(root = document.getElementById('rows')) {
    const first = quiet;
    quiet = false;
    for (const box of root.querySelectorAll('.cd')) {
      const key = keyOf(box);
      const lines = box.querySelectorAll('.ln');
      const was = marks.get(key) || 0;
      if (wrapped.has(key) && !box.classList.contains('wrap')) setWrap(box, true);
      if (lines.length !== was) {
        if (!first && !calm())
          [...lines].slice(was, was + 40).forEach((l, i) =>
            l.animate(
              [
                { opacity: 0, transform: 'translateX(-6px)' },
                { opacity: 1, transform: 'none' },
              ],
              { duration: 240, delay: i * 22, easing: OUT, fill: 'backwards' },
            ),
          );
        marks.set(key, lines.length);
      }
      if (!box.dataset.fit) fit(box);
    }
    for (const el of root.querySelectorAll('.dgx.wait[data-src]:not([data-ok])')) draw(el, !first);
    look_(root);
  }
  function setWrap(box, on) {
    box.classList.toggle('wrap', on);
    const b = box.querySelector('[data-rich=wrap]');
    b.textContent = on ? 'Keep lines long' : 'Wrap lines';
    b.setAttribute('aria-pressed', on);
  }
  function fit(box) {
    const pre = box.querySelector('pre');
    if (!pre.clientWidth) return;
    box.dataset.fit = '1';
    box.querySelector('[data-rich=wrap]').hidden =
      !box.classList.contains('wrap') && pre.scrollWidth <= pre.clientWidth + 1;
  }
  let fitting = 0;
  addEventListener('resize', () => {
    clearTimeout(fitting);
    fitting = setTimeout(() => document.querySelectorAll('.cd').forEach(fit), 160);
  });

  const pages = new Map();
  const asking = new Set();
  const opened = new Set();
  const hiddenLinks = new Set(JSON.parse(localStorage.getItem('brokNoPreview') || '[]'));
  const PR = /^https:\/\/github\.com\/[\w.-]+\/[\w.-]+\/pull\/\d+/;
  const isPr = l => PR.test(l);
  const prOf = l => PR.exec(l)[0];
  const linksCache = new Map();
  function linksIn(text) {
    if (linksCache.has(text)) return linksCache.get(text);
    const t = document.createElement('template');
    t.innerHTML = md(text);
    const all = [
      ...new Set(
        [...t.content.querySelectorAll('a[href^="http"]')]
          .filter(a => !a.closest('table,.cd'))
          .map(a => (isPr(a.href) ? prOf(a.href) : a.href.replace(/#.*$/, ''))),
      ),
    ];
    const prs = all.filter(isPr).slice(0, 3);
    const rest = all.filter(l => !isPr(l));
    const out = [...prs, ...(rest.length <= 3 ? rest : [])];
    if (linksCache.size > 400) linksCache.delete(linksCache.keys().next().value);
    linksCache.set(text, out);
    return out;
  }
  const on = () => prefOn('links', true);
  function linkRow(id, text) {
    if (!on() || !/https?:\/\//.test(text || '')) return '';
    const list = linksIn(text);
    const have = list.filter(l => pages.get(l)?.v);
    const shown = have.filter(l => !hiddenLinks.has(id + ' ' + l));
    const wait = list.filter(l => !pages.has(l));
    if (!list.length) return '';
    const back =
      have.length > shown.length
        ? `<button type="button" class="qk lkb" data-rich="unhide" data-id="${esc(id)}">${have.length - shown.length === 1 ? 'Show the preview again' : 'Show the previews again'}</button>`
        : '';
    return `<div class="row lks" data-morph="l"${wait.length ? ` data-want="${esc(JSON.stringify(wait))}"` : ''}>${shown.map(l => (pages.get(l).v.pr ? prHtml(l, pages.get(l).v) : linkHtml(id, l, pages.get(l).v))).join('')}${back}</div>`;
  }
  function linkHtml(id, link, v) {
    const pic = k => `/brok/app/link-picture?k=${k}`;
    return `<article class="lk${v.pic ? '' : ' bare'}" data-k="${esc(link)}">${v.pic ? `<img class="lkp" src="${pic(v.pic)}" alt="" loading="lazy">` : ''}<a class="lkt" href="${esc(link)}" target="_blank"><b>${esc(v.title)}</b>${v.text ? `<span>${esc(v.text)}</span>` : ''}<small>${v.icon ? `<img src="${pic(v.icon)}" alt="">` : ''}<span>${esc(v.host)}</span></small></a><button type="button" class="lkx" data-rich="hide" data-id="${esc(id)}" data-link="${esc(link)}" aria-label="Hide the preview of ${esc(v.host)}">${CROSS}</button></article>`;
  }
  const N = (n, one, many) => `${n.toLocaleString('en-GB')} ${n === 1 ? one : many}`;
  const MERGE =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><circle cx="6" cy="6" r="2.5"/><circle cx="6" cy="18" r="2.5"/><circle cx="18" cy="18" r="2.5"/><path d="M6 8.5v7M18 15.5V10a4 4 0 0 0-4-4h-2"/></svg>';
  function prSay(v) {
    const c = v.checks;
    const all = c.ok + c.bad + c.busy;
    if (v.state === 'merged') return ['pk', 'Merged', ''];
    if (v.state === 'closed') return ['rd', 'Closed without merging', ''];
    if (c.bad) return ['am', N(c.bad, 'check failed', 'checks failed'), c.failed];
    if (c.busy) return ['', 'Checks are running', `${c.ok} of ${all} passed`];
    const passed = all ? (all === 1 ? 'Its check passed' : `All ${all} checks passed`) : 'It has no checks';
    return v.state === 'draft' ? ['', 'Still a draft', passed] : ['gr', 'Ready for you', passed];
  }
  function prHtml(link, v) {
    const [cls, title, note] = prSay(v);
    const open = opened.has(link);
    const more = v.count - v.files.length;
    return `<article class="prc" data-k="${esc(link)}" data-state="${esc(v.state + title)}"><div class="prt"><span class="${cls}">${MERGE}</span><div><b>${esc(v.title)}</b><p role="status"><span class="${cls}">${esc(title)}</span>${note ? `. ${esc(note)}` : ''}</p><p>${esc(v.repo)} #${v.number}</p></div></div>
    ${v.add + v.del ? `<div class="prb" aria-hidden="true"><i class="a" style="flex:${v.add}"></i><i class="d" style="flex:${v.del}"></i></div>` : ''}<p class="prn"><span class="gr">${N(v.add, 'line added', 'lines added')}</span>, <span class="rd">${v.del.toLocaleString('en-GB')} removed</span>, in ${N(v.count, 'file', 'files')}</p>
    <div class="prm${open ? ' open' : ''}"><div><div class="prf">${v.files.map(f => `<span title="${esc(f.path)}"><bdi>${esc(f.path)}</bdi></span><span><i class="gr">+${f.add}</i> <i class="rd">−${f.del}</i></span><span class="z"><i class="a" style="flex:${f.add}"></i><i class="d" style="flex:${f.del}"></i></span>`).join('')}</div>${more > 0 ? `<p class="prn">and ${N(more, 'more file', 'more files')} on GitHub</p>` : ''}</div></div>
    <div class="pra"><a class="btn pri" href="${esc(link)}" target="_blank">Open on GitHub</a>${v.files.length ? `<button type="button" class="btn" data-rich="files" data-link="${esc(link)}" aria-expanded="${open}">${open ? 'Hide the files' : 'Show the files'}</button>` : ''}</div></article>`;
  }
  async function ask(list) {
    list = list.filter(l => !asking.has(l));
    if (!list.length) return;
    list.forEach(l => asking.add(l));
    const r = await api('links', { links: list }).catch(() => null);
    for (const l of list) {
      asking.delete(l);
      if (r) {
        const v = r.seen[l] ?? null;
        const was = pages.get(l)?.v;
        pages.set(l, { v: v || was || null, at: Date.now() });
      } else pages.set(l, pages.get(l) || { v: null, at: Date.now() });
    }
    if (view === 'chat') schedule();
  }
  function look_(root) {
    const want = [...root.querySelectorAll('.lks[data-want]')]
      .slice(-12)
      .flatMap(el => JSON.parse(el.dataset.want));
    for (let i = 0; i < want.length; i += 6) ask(want.slice(i, i + 6));
  }
  setInterval(() => {
    if (document.hidden || view !== 'chat') return;
    const live = [...document.querySelectorAll('.prc')]
      .slice(-4)
      .map(e => e.dataset.k)
      .filter(l => {
        const p = pages.get(l);
        return p?.v && /open|draft/.test(p.v.state) && Date.now() - p.at > 55_000;
      });
    if (live.length) ask(live);
  }, 20_000);
  function keepHidden() {
    localStorage.setItem('brokNoPreview', JSON.stringify([...hiddenLinks].slice(-300)));
  }

  document.addEventListener(
    'click',
    async e => {
      const t = e.target.closest('[data-rich]');
      if (!t) return;
      const how = t.dataset.rich;
      try {
        if (how === 'copy') {
          await navigator.clipboard.writeText(codeText(t.closest('.cd')));
          return tell(t, 'Copied');
        }
        if (how === 'wrap') {
          const box = t.closest('.cd');
          const go = !box.classList.contains('wrap');
          const key = keyOf(box);
          go ? wrapped.add(key) : wrapped.delete(key);
          return setWrap(box, go);
        }
        if (how === 'table') {
          e.stopImmediatePropagation();
          if (menuFor === t && $('menu').classList.contains('show')) return closeMenu();
          menuFor = t;
          return popMenu(
            t,
            '<button data-rich="form" data-how="message">For a message or Slack</button><button data-rich="form" data-how="sheet">For a spreadsheet</button><button data-rich="form" data-how="markdown">As Markdown</button>',
          );
        }
        if (how === 'form') {
          closeMenu();
          return await copyTable(menuFor.closest('.tbx'), t.dataset.how);
        }
        if (how === 'save') return await savePicture(t);
        if (how === 'copysrc') {
          await navigator.clipboard.writeText(t.closest('.dgx').dataset.src);
          return tell(t, 'Copied');
        }
        if (how === 'closer') {
          const { url } = svgUrl(t.closest('.dgx'));
          look(url, 'drawing', 'Drawing');
          $('modal').querySelector('.look').classList.add('dgl');
          return setTimeout(() => URL.revokeObjectURL(url), 10_000);
        }
        if (how === 'hide') {
          hiddenLinks.add(t.dataset.id + ' ' + t.dataset.link);
          keepHidden();
          return schedule();
        }
        if (how === 'unhide') {
          for (const l of [...hiddenLinks]) if (l.startsWith(t.dataset.id + ' ')) hiddenLinks.delete(l);
          keepHidden();
          return schedule();
        }
        if (how === 'files') {
          const l = t.dataset.link;
          const go = !opened.has(l);
          go ? opened.add(l) : opened.delete(l);
          return schedule();
        }
      } catch (er) {
        toast(er.message || 'That did not work');
      }
    },
    true,
  );
  let menuFor = null;
  document.addEventListener(
    'error',
    e => {
      if (e.target.matches?.('.lkp')) {
        e.target.closest('.lk').classList.add('bare');
        e.target.remove();
      } else if (e.target.matches?.('.lkt small img')) e.target.remove();
    },
    true,
  );

  function morph(el, fresh) {
    const box = document.getElementById('chat');
    const stick = box.scrollHeight - box.scrollTop - box.clientHeight < 140;
    const h = el.offsetHeight;
    if (fresh.dataset.want) el.dataset.want = fresh.dataset.want;
    else delete el.dataset.want;
    Kit.paint(el, fresh.innerHTML);
    const to = el.offsetHeight;
    if (to !== h && h && !calm())
      el.animate(
        [
          { height: h + 'px', overflow: 'clip' },
          { height: to + 'px', overflow: 'clip' },
        ],
        { duration: 260, easing: GLIDE_ },
      );
    if (stick)
      requestAnimationFrame(() => {
        box.scrollTop = box.scrollHeight;
      });
  }
  setInterval(() => {
    if (!document.hidden && document.querySelector('.lmt .acts')) schedule();
  }, 30_000);

  window.Rich = {
    morph,
    codeText,
    code,
    table,
    drawing,
    after,
    linkRow,
    fresh: () => {
      quiet = true;
    },
  };
})();
