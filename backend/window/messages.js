function md(src) {
  const blocks = [];
  const keep = h => '\u0000' + (blocks.push(h) - 1) + '\u0000';
  let s = String(src || '').replace(/\r/g, '');
  s = s.replace(/```(?:([^\n`]*)\n)?([\s\S]*?)(```|$)/g, (_, info, code, end) => {
    if (info === undefined && !end && /^[\w+-]*$/.test(code)) {
      info = code;
      code = '';
    }
    return keep(/^\s*mermaid\b/i.test(info || '') ? Rich.drawing(code.trim(), !!end) : Rich.code(info, code));
  });
  const inline = t => {
    const codes = [];
    t = t.replace(/`([^`\n]+)`/g, (_, c) => '\u0001' + (codes.push(c) - 1) + '\u0001');
    t = esc(t)
      .replace(/!\[([^\]]*)\]\((\S+?)\)/g, (_, alt, u) => `<img class="img" src="${u}" alt="${alt}">`)
      .replace(/\[([^\]]+)\]\(((?:https?:|mailto:)[^)\s]+)\)/g, '<a href="$2" target="_blank">$1</a>')
      .replace(/(^|[\s(])(https?:\/\/[^\s<)]+[^\s<).,;:!?'"])/g, '$1<a href="$2" target="_blank">$2</a>')
      .replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>')
      .replace(/(^|[^*])\*([^*\s][^*]*)\*/g, '$1<i>$2</i>')
      .replace(/~~([^~]+)~~/g, '<s>$1</s>');
    return t.replace(/\u0001(\d+)\u0001/g, (_, i) => {
      const c = codes[i];
      return /^(~|\/Users\/|\/tmp\/|\/private\/)\S+$/.test(c) ||
        (/^[\w.@~-][\w./@~+-]*$/.test(c) &&
          /\.[a-z0-9]{1,5}$/i.test(c) &&
          (c.includes('/') ||
            /\.(mp4|mov|webm|gif|png|jpe?g|webp|svg|pdf|md|txt|csv|json|html?|docx?|xlsx?|pptx?|mp3|wav|m4a|zip|mjs|js|ts|py)$/i.test(
              c,
            )))
        ? `<code class="path" data-path="${esc(c)}">${esc(c)}</code>`
        : `<code>${esc(c)}</code>`;
    });
  };
  const lines = s.split('\n');
  const out = [];
  let i = 0;
  while (i < lines.length) {
    const l = lines[i];
    if (/^\u0000\d+\u0000$/.test(l.trim())) {
      out.push(l.trim());
      i++;
      continue;
    }
    if (!l.trim()) {
      i++;
      continue;
    }
    let m;
    if ((m = l.match(/^(#{1,4})\s+(.*)/))) {
      out.push(`<h${m[1].length}>${inline(m[2])}</h${m[1].length}>`);
      i++;
      continue;
    }
    if (/^(-{3,}|\*{3,})\s*$/.test(l)) {
      out.push('<hr>');
      i++;
      continue;
    }
    if (/^\|.*\|\s*$/.test(l) && /^\|?\s*:?-{2,}/.test(lines[i + 1] || '')) {
      const cells = r =>
        r
          .trim()
          .replace(/^\||\|$/g, '')
          .split(/(?<!\\)\|/)
          .map(c => c.trim().replaceAll('\\|', '|'));
      const h = cells(l);
      const align = cells(lines[i + 1]);
      i += 2;
      const body = [];
      while (i < lines.length && /^\|.*\|\s*$/.test(lines[i])) body.push(cells(lines[i++]));
      out.push(Rich.table(h, align, body, inline));
      continue;
    }
    if (/^>\s?/.test(l)) {
      const q = [];
      while (i < lines.length && /^>\s?/.test(lines[i])) q.push(lines[i++].replace(/^>\s?/, ''));
      out.push(`<blockquote>${inline(q.join(' '))}</blockquote>`);
      continue;
    }
    if (/^\s*([-*+]|\d+[.)])\s+/.test(l)) {
      const ordered = /^\s*\d/.test(l);
      const items = [];
      while (
        i < lines.length &&
        (/^\s*([-*+]|\d+[.)])\s+/.test(lines[i]) || (/^\s{2,}\S/.test(lines[i]) && items.length))
      ) {
        if (/^\s*([-*+]|\d+[.)])\s+/.test(lines[i]))
          items.push(
            lines[i]
              .replace(/^\s*([-*+]|\d+[.)])\s+/, '')
              .replace(/^\[ \]\s/, '☐ ')
              .replace(/^\[x\]\s/i, '☑ '),
          );
        else items[items.length - 1] += ' ' + lines[i].trim();
        i++;
      }
      out.push(
        `<${ordered ? 'ol' : 'ul'}>${items.map(t => `<li>${inline(t)}</li>`).join('')}</${ordered ? 'ol' : 'ul'}>`,
      );
      continue;
    }
    const para = [];
    while (
      i < lines.length &&
      lines[i].trim() &&
      !/^(#{1,4}\s|>|\s*([-*+]|\d+[.)])\s+|\u0000\d+\u0000$)/.test(lines[i]) &&
      !/^\|.*\|\s*$/.test(lines[i])
    )
      para.push(lines[i++]);
    if (!para.length) {
      out.push(`<p>${inline(lines[i++])}</p>`);
      continue;
    }
    out.push(`<p>${para.map(inline).join('<br>')}</p>`);
  }
  return out.join('').replace(/\u0000(\d+)\u0000/g, (_, n) => blocks[n]);
}

function answeredWidget(id) {
  for (const k of order) {
    const b = rows.get(k)?.b;
    if (b?.replyTo === id) return b.content;
  }
  return null;
}

function card(r) {
  const b = r.b;
  const m = b.message || {};
  const id = r.id;
  if (b.boxRequestId) {
    const ho = S.handoffs[cur];
    const open = ho && ho.requestId === b.boxRequestId && !b.boxResolution;
    return `<div class="card"><h4>Your turn on my computer</h4><p>${esc(b.boxInstruction)}</p>${
      open
        ? `<div class="acts"><button class="btn pri" data-act="computer">Open computer</button><button class="btn" data-act="handoff" data-req="${esc(b.boxRequestId)}">I'm done</button><button class="btn" data-act="handoff" data-req="${esc(b.boxRequestId)}" data-dismiss="1">Skip</button></div>`
        : `<div class="done">${b.boxResolution === 'dismissed' ? 'Skipped' : 'Handed back'}</div>`
    }</div>`;
  }
  if (m.type === 'widget') {
    const w = m.widget || {};
    const ans = answeredWidget(id);
    const sel = picked[id] || [];
    return `<div class="card"><h4>${esc(w.prompt)}</h4>${
      ans != null
        ? `<div class="done">You answered: ${esc(ans)}</div>`
        : `${(w.options || []).map((o, i) => `<button class="opt${sel.includes(o.label) ? ' picked' : ''}" data-act="${w.multiSelect ? 'pick' : 'answer'}" data-val="${esc(o.label)}">${esc(o.label)}${o.description ? `<small>${esc(o.description)}</small>` : ''}</button>`).join('')}
      <div class="acts" style="margin-top:10px">${w.multiSelect ? `<button class="btn pri" data-act="answer-multi">Send</button>` : ''}<button class="btn" data-act="widget-dismiss">Skip</button></div><div class="done" style="margin-top:8px">Or type your own answer below.</div>`
    }</div>`;
  }
  if (m.type === 'user-form') {
    const f = m.formRequest || {};
    if (b.formResolution)
      return `<div class="card"><h4>${esc(f.title)}</h4><div class="done">${{ submitted: 'Sent', dismissed: 'Dismissed', escalated: 'You chose to do this yourself', stale: 'No longer needed' }[b.formResolution] || 'Done'}</div></div>`;
    const field = x => {
      const n = `name="${esc(x.id)}"`;
      const ph = x.placeholder ? `placeholder="${esc(x.placeholder)}"` : '';
      const dv = x.defaultValue ? `value="${esc(x.defaultValue)}"` : '';
      const inp =
        x.type === 'textarea'
          ? `<textarea ${n} ${ph} rows="3">${esc(x.defaultValue || '')}</textarea>`
          : x.type === 'select'
            ? `<select ${n}>${(x.options || []).map(o => `<option value="${esc(o.value)}">${esc(o.label)}</option>`).join('')}</select>`
            : x.type === 'checkbox'
              ? `<input type="checkbox" ${n}>`
              : `<input type="${x.secret ? 'password' : ['email', 'tel', 'date'].includes(x.type) ? x.type : 'text'}" ${n} ${ph} ${dv} autocomplete="off">`;
      return `<label>${esc(x.label)}${x.required ? ' *' : ''}</label>${inp}`;
    };
    return `<form class="card" data-form="${esc(id)}"><h4>${esc(f.title)}</h4>${f.instruction ? `<p>${esc(f.instruction)}</p>` : ''}${(f.fields || []).map(field).join('')}
      <div class="acts" style="margin-top:14px"><button class="btn pri" type="submit">Send</button><button class="btn" type="button" data-act="form-dismiss">Dismiss</button></div><div class="done" style="margin-top:8px">Hidden fields go straight to Brok; the Bot never sees them.</div></form>`;
  }
  if (m.type === 'secret-request') {
    const q = m.secretRequest || {};
    return `<form class="card" data-secret="${esc(id)}"><h4>${esc(q.label)}</h4>${q.description ? `<p>${esc(q.description)}</p>` : ''}${
      b.secretProvided
        ? '<div class="done">Saved privately</div>'
        : `<input type="password" name="v" autocomplete="off" placeholder="Paste it here"><div class="acts" style="margin-top:10px"><button class="btn pri" type="submit">Save</button></div><div class="done" style="margin-top:8px">Stored on this computer only; the Bot uses it without seeing it.</div>`
    }</form>`;
  }
  if (m.type === 'imessage-draft') {
    const d = m.draft || {};
    const st = b.draftSendState;
    return `<div class="card"><h4>Message to ${esc(d.recipientName || d.to || 'someone')}</h4>${
      st === 'editable' || !st
        ? `<textarea data-draft rows="3">${esc(d.body)}</textarea><div class="acts" style="margin-top:10px"><button class="btn pri" data-act="draft-send">Send</button><button class="btn" data-act="draft-discard">Discard</button></div>${b.draftSendError ? `<div class="done" style="color:var(--red)">${esc(b.draftSendError)}</div>` : ''}`
        : `<p>${esc(d.body)}</p><div class="done">${{ sent: 'Sent', sending: 'Sending…', discarded: 'Discarded' }[st] || st}</div>`
    }</div>`;
  }
  return null;
}

const fileUrl = p => (/^(https?:|data:)/.test(p) ? p : '/brok/app/file?path=' + encodeURIComponent(p));
const isImg = n => /\.(png|jpe?g|gif|webp|svg)$/i.test(n || '') || /^data:image\//.test(n || '');
function attachment(url, name) {
  if (isImg(url) || isImg(name)) return `<img class="img" src="${esc(fileUrl(url))}" alt="${esc(name)}">`;
  if (/\.(mp4|webm|mov)$/i.test(name || url))
    return `<video class="img" src="${esc(fileUrl(url))}" controls playsinline preload="metadata"></video>`;
  return `<a class="att" href="${esc(fileUrl(url))}" target="_blank">${ICON.file}<span>${esc(name || 'File')}</span></a>`;
}

const INTERVIEW_SUG = 'Get to know me';
const INTERVIEW =
  'Get to know me. Ask me one short question at a time, about six in all: what I do, what I want help with, the people and tools I work with, and how I like you to talk to me. Keep each memory you learn with remember, and finish with a short summary of what you now know.';
const sayText = new Map();
let reading = null;
const quoteWho = new Map();
function readActs(id, text, who) {
  if (!text || !String(text).trim()) return '';
  sayText.set(id, text);
  quoteWho.set(id, who || byId(cur)?.name || 'Brok');
  const on = reading?.id === id;
  return `<div class="msgacts${on ? ' on' : ''}">${BrokX.offer(id, text)}<button class="mini" data-read="${esc(id)}" aria-label="${on ? 'Stop reading' : 'Read aloud'}">${on ? ICON.stop : ICON.speak}<span>${on ? 'Stop reading' : 'Read aloud'}</span></button><button class="mini" data-quote="${esc(id)}" aria-label="Reply to this message">${ICON.reply}<span>Reply</span></button></div>${followHtml(id)}`;
}

const follow = new Map();
let followFor = '';
function followHtml(id) {
  if (id !== followFor) return '';
  const list = follow.get(id);
  return list?.length
    ? `<div class="follow">${list.map(t => `<button data-sug="${esc(t)}">${esc(t)}</button>`).join('')}</div>`
    : '';
}
function wantFollow(id) {
  followFor = id;
  if (!id || follow.has(id)) return;
  follow.set(id, null);
  const agentId = cur;
  api('followups', { agentId, rowId: id })
    .then(j => {
      follow.set(id, j.replies || []);
      if (cur === agentId) schedule();
    })
    .catch(() => follow.delete(id));
}
function lastReplyId() {
  if (isLive(cur) || byId(cur)?.room) return '';
  for (let i = order.length - 1; i >= 0; i--) {
    const b = rows.get(order[i])?.b;
    if (!b || b.kind === 'tool-call') continue;
    if (b.kind === 'message' && b.role !== 'user' && !b.isStreaming && b.content?.trim()) return order[i];
    if (b.kind === 'send-message' && b.message?.type === 'text') return order[i];
    return '';
  }
  return '';
}
