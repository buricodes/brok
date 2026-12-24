const IDEAS = [
  [
    8,
    '8:00',
    'every morning',
    'Tell me what my day looks like',
    'Every morning at 8, send me a short brief: what is in my calendar, anything important in my inbox, and what needs me today.',
  ],
  [
    9.5,
    '9:30',
    'on weekdays',
    'Bring me the news in my field',
    'Every weekday at 9:30, look for news in my field and tell me the three things that matter, with links. Ask me first what my field is.',
  ],
  [
    13,
    'Any time',
    'when an email arrives',
    'Draft a reply for me',
    'When an email arrives that needs an answer, draft a reply for me to check. Never send it yourself.',
  ],
  [
    16,
    '16:00',
    'every Friday',
    'Look back at my week',
    'Every Friday at 16:00, sum up my week: what got done, what is still open, and what to start with on Monday.',
  ],
  [
    18,
    '18:00',
    'every day',
    'Tidy my downloads',
    'Every day at 18:00, look at my Downloads folder and tell me what could be sorted or thrown away. Never delete anything yourself.',
  ],
];
const dayAt = h => (((h - 6) / 15) * 100).toFixed(2) + '%';
function dayIdeas() {
  const main = byId(S.main) || { name: 'Brok' };
  return `<div class="rday" aria-hidden="true"><div class="rtrack"><i></i>${IDEAS.map(([h], i) => `<b data-n="${i}" style="left:${dayAt(h)}"></b>`).join('')}<div class="rmove"><div class="rface">${face(main, 's36')}</div></div></div><div class="rhours"><span>6:00</span><span style="left:${dayAt(12)}">Midday</span><span>21:00</span></div></div>
    <div class="rideas">${IDEAS.map(([, t, often, title, say], i) => `<button type="button" data-n="${i}" style="--n:${i}"><span class="rt">${t}<small>${often}</small></span><span class="rx"><b>${title}</b><small>${esc(say)}</small></span><span class="rgo">Set up</span></button>`).join('')}</div>
    <button type="button" class="btn rown">Something else</button>`;
}
function wireIdeas(p, agentId) {
  const box = p.querySelector('.rmove');
  const rows = [...p.querySelectorAll('.rideas button')];
  const dots = [...p.querySelectorAll('.rtrack b')];
  if (!box) return;
  const at = n => {
    box.style.transform = `translateX(${dayAt(IDEAS[n][0])})`;
    dots.forEach((d, i) => d.classList.toggle('on', i === n));
  };
  const use = async text => {
    await openAgent(agentId);
    const i = $('input');
    i.value = text;
    grow();
    i.focus();
    i.setSelectionRange(text.length, text.length);
  };
  rows.forEach((b, n) => {
    b.onmouseenter = b.onfocus = () => at(n);
    b.onclick = () => use(IDEAS[n][4]);
  });
  p.querySelector('.rown').onclick = () => use('Set up a routine for me: ');
  const h = new Date().getHours();
  const next = IDEAS.findIndex(x => x[0] > h);
  requestAnimationFrame(() => requestAnimationFrame(() => at(next < 0 ? 0 : next)));
}
