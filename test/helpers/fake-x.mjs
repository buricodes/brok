import http from 'node:http';

const HEALTHY = {
  answer: 'ok',
  signedIn: true,
  checkpoint: false,
  handle: 'yourname',
  failsOnSecond: false,
  changesWords: false,
  ignoresClick: false,
};
export const GONE_ID = '40400';
export const CLOSED_ID = '33333';
export const NO_MESSAGES = 'closedbox';
export const NEW_TALK = 'newtalk';
export const GROUP = 'grouptalk';
export const CODE = 'needscode';
export const WRONG_WRITER_ID = '77777';

function composer({ isReply, changesWords, ignoresClick, postId }) {
  const root = document.getElementById('composer');
  const editors = () => [...document.querySelectorAll('[contenteditable]')];
  const attachmentsOf = editor => editor.parentElement.querySelector('[data-testid=attachments]');
  const button = document.createElement('button');
  const list = document.createElement('div');
  const update = () => {
    button.disabled = !editors().every(editor => editor.innerText.trim() || attachmentsOf(editor).firstChild);
  };

  function addEditor() {
    const wrapper = document.createElement('div');
    wrapper.innerHTML = `<div data-testid="tweetTextarea_${editors().length}" contenteditable="true" style="min-height:30px"><div data-block="true"><br></div></div><div data-testid="attachments"></div>`;
    const editor = wrapper.firstChild;
    editor.addEventListener('beforeinput', event => {
      event.preventDefault();
      const line = [...editor.querySelectorAll('[data-block]')].at(-1);
      if (event.inputType === 'insertText')
        line.textContent += changesWords ? event.data.replace('a', '') : event.data;
      if (event.inputType === 'insertParagraph') {
        const next = document.createElement('div');
        next.dataset.block = 'true';
        editor.append(next);
      }
      update();
    });
    list.append(wrapper);
    update();
  }

  const file = Object.assign(document.createElement('input'), { type: 'file' });
  file.dataset.testid = 'fileInput';
  file.onchange = () =>
    setTimeout(() => {
      const target = attachmentsOf(editors().at(-1));
      target.innerHTML = '<img>';
      target.dataset.name = file.files[0].name;
      file.value = '';
      update();
    }, 200);

  button.dataset.testid = isReply ? 'tweetButtonInline' : 'tweetButton';
  button.textContent = 'Post';
  button.onclick = async () => {
    if (ignoresClick) return;
    for (const editor of editors()) {
      const text = [...editor.querySelectorAll('[data-block]')].map(line => line.textContent).join('\n');
      const body = JSON.stringify({ text, replyTo: postId, clip: attachmentsOf(editor).dataset.name || '' });
      try {
        const answer = await (await fetch('/i/api/graphql/abc/CreateTweet', { method: 'POST', body })).json();
        if (answer.errors) return;
      } catch {
        return;
      }
    }
  };

  root.append(list, file);
  if (!isReply) {
    const add = Object.assign(document.createElement('button'), { textContent: '+', onclick: addEditor });
    add.dataset.testid = 'addButton';
    root.append(add);
  }
  root.append(button);
  addEditor();
}

function article(handle, id) {
  const writer = id === WRONG_WRITER_ID ? 'someoneelse' : handle;
  return `<article data-testid="tweet">
    <div data-testid="User-Name"><a href="/${writer}">Name</a></div>
    <a href="/${handle}/status/${id}"><time>now</time></a>
    <button data-testid="reply" aria-label="12 Replies. Reply"></button>
    <button data-testid="like" aria-label="1,312 Likes. Like"></button>
    <a href="/${handle}/status/${id}/analytics" aria-label="41,023 views. View post analytics">41K</a>
  </article>`;
}

function pageFor(url, mode) {
  const [, handle, postId = ''] = /^\/(\w+)\/status\/(\d+)/.exec(url) || [];
  const isReply = !!postId;
  const post =
    postId === GONE_ID
      ? '<div data-testid="error-detail">Gone</div>'
      : isReply
        ? article(handle, postId)
        : '';
  const account = mode.signedIn
    ? `<a data-testid="AppTabBar_Profile_Link" href="/${mode.handle}">Profile</a>`
    : '<a data-testid="loginButton">Log in</a>';
  if (/^\/(messages|i\/chat)\//.test(url)) return talkPage(url, mode, account);
  if (/^\/\w+$/.test(url)) return profileFor(url.slice(1), account);
  const canWrite = mode.signedIn && ![GONE_ID, CLOSED_ID].includes(postId);
  const options = JSON.stringify({ ...mode, isReply, postId });
  return `<!doctype html><meta charset="utf-8">${account}<div data-testid="primaryColumn">${post}</div>
    <div ${isReply ? '' : 'role="dialog"'} id="composer"></div>
    ${canWrite ? `<script>setTimeout(() => (${composer})(${options}), 300)</script>` : ''}`;
}

function talk({ isNew, ignoresClick, changesWords }) {
  const box = document.createElement(isNew ? 'textarea' : 'div');
  box.dataset.testid = isNew ? 'dm-composer-textarea' : 'dmComposerTextInput';
  const button = Object.assign(document.createElement('button'), { textContent: 'Send', disabled: true });
  button.dataset.testid = isNew ? 'dm-composer-send-button' : 'dmComposerSendButton';
  if (!isNew) box.contentEditable = 'plaintext-only';
  const words = () => (isNew ? box.value : box.innerText);
  const send = async () => {
    if (ignoresClick) return;
    const text = changesWords ? words().replace('a', '') : words();
    const body = JSON.stringify({ text, talk: location.pathname });
    await fetch(isNew ? '/i/api/graphql/q/SendMessageMutation' : '/i/api/1.1/dm/new2.json', {
      method: 'POST',
      body,
    }).catch(() => {});
    if (isNew) box.value = '';
    else box.textContent = '';
  };
  box.oninput = () => {
    button.disabled = !words().trim();
  };
  box.onkeydown = event => {
    if (event.key !== 'Enter' || event.shiftKey) return;
    event.preventDefault();
    send();
  };
  button.onclick = send;
  document.body.append(box, button);
}

const TALKS = { [NEW_TALK]: '/i/chat/11-22', [GROUP]: '/messages/998877', [CODE]: '/i/chat/pin/recovery' };

function profileFor(handle, account) {
  const target = TALKS[handle] ?? '/messages/11-22';
  const button =
    handle === NO_MESSAGES
      ? ''
      : `<button data-testid="sendDMFromProfile" onclick="setTimeout(() => { location.href = '${target}' }, 100)">Message</button>`;
  return `<!doctype html><meta charset="utf-8">${account}<div data-testid="primaryColumn">${button}</div>`;
}

function talkPage(url, mode, account) {
  const options = JSON.stringify({ ...mode, isNew: url.startsWith('/i/chat') });
  const script = url.includes('/pin') ? '' : `<script>(${talk})(${options})</script>`;
  return `<!doctype html><meta charset="utf-8">${account}<body>${script}</body>`;
}

const OEMBED = {
  author_name: 'Kay &amp; Co',
  html: '<blockquote><p lang="en">Underhood is out &lt;3<br>one number per app</p>&mdash; Kay</blockquote>',
};

export async function startFakeX(port) {
  const site = { mode: { ...HEALTHY }, posted: [], messages: [], url: `http://127.0.0.1:${port}` };
  site.reset = (changes = {}) => {
    site.mode = { ...HEALTHY, ...changes };
    site.posted.length = 0;
    site.messages.length = 0;
  };
  let nextId = 500_000;

  function dropHalfway(response) {
    response.writeHead(200, { 'content-length': 500 });
    response.write('{');
    setTimeout(() => response.destroy(), 60);
  }

  function createPost(response, body) {
    const refused =
      Number(site.mode.answer) || (site.mode.failsOnSecond && site.posted.length === 1 ? 226 : 0);
    if (refused) {
      const message = 'AuthorizationError: This request looks like it might be automated.';
      return response.end(JSON.stringify({ errors: [{ code: refused, message }] }));
    }
    site.posted.push(JSON.parse(body));
    if (site.mode.answer === 'dropped') {
      return dropHalfway(response);
    }
    nextId += 1;
    const result = { rest_id: String(nextId) };
    response.end(JSON.stringify({ data: { create_tweet: { tweet_results: { result } } } }));
  }

  function takeMessage(response, body) {
    const code = Number(site.mode.answer);
    if (code) return response.end(JSON.stringify({ errors: [{ code, message: 'You cannot send this.' }] }));
    if (site.mode.status) {
      response.writeHead(site.mode.status);
      return response.end(JSON.stringify({ title: 'Too Many Requests' }));
    }
    if (site.mode.made === false) return response.end(JSON.stringify({ data: {} }));
    site.messages.push(JSON.parse(body));
    if (site.mode.answer === 'dropped') return dropHalfway(response);
    return response.end(JSON.stringify({ entries: [{ message: { id: '1' } }] }));
  }

  const server = http.createServer(async (request, response) => {
    let body = '';
    for await (const chunk of request) body += chunk;
    if (request.url.includes('CreateTweet')) return createPost(response, body);
    if (/dm\/new2|SendMessageMutation/.test(request.url)) return takeMessage(response, body);
    if (request.url.startsWith('/oembed')) return response.end(JSON.stringify(OEMBED));
    if (site.mode.checkpoint && !request.url.startsWith('/account/access')) {
      response.writeHead(302, { location: '/account/access' });
      return response.end();
    }
    response.setHeader('content-type', 'text/html');
    response.end(pageFor(request.url, site.mode));
  });
  await new Promise(resolve => server.listen(port, '127.0.0.1', resolve));
  site.close = () => {
    server.closeAllConnections();
    server.close();
  };
  return site;
}
