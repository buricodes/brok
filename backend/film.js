window.BrokFilm = (() => {
  const { esc } = Kit;
  const MOST_NOTES = 3;
  const TAIL = /\n*\(Film notes: [\s\S]*\)$/;
  const HOW = [
    ['auto', 'when there is something to see'],
    ['ask', 'only when I ask'],
    ['never', 'never'],
  ];
  const PLAY =
    '<svg width="26" height="26" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8 5.2v13.6L19 12z"/></svg>';
  const TICK =
    '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#54d08a" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';

  const views = new Map();
  const viewOf = id => {
    if (!views.has(id)) views.set(id, { at: 0, playing: false, mode: 'watch', notes: [], gone: false });
    return views.get(id);
  };
  const filmOf = id => rows.get(id)?.b.message?.film;
  const rowOf = id => document.querySelector(`.film[data-row="${CSS.escape(id)}"]`);
  const videoOf = id => rowOf(id)?.querySelector('video');
  const clockText = seconds => {
    const whole = Math.floor(seconds);
    return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, '0')}`;
  };
  const partAt = (film, seconds) =>
    Math.max(
      0,
      film.parts.findLastIndex(part => part.from <= seconds + 0.01),
    );
  function progress(film, index, seconds) {
    const { from } = film.parts[index];
    const to = film.parts[index + 1]?.from ?? film.seconds;
    return Math.max(0, Math.min(1, (seconds - from) / Math.max(0.01, to - from)));
  }

  const partHtml = (film, view) => (part, index) =>
    `<button type="button" data-film="part" data-n="${index}" class="${partAt(film, view.at) === index ? 'on' : ''}"><i style="transform:scaleX(${progress(film, index, view.at).toFixed(3)})"></i>${esc(part.title)}</button>`;
  const pinHtml = view => (note, index) =>
    `<span class="fpin" data-k="pin${note.id}" style="left:${note.x * 100}%;top:${note.y * 100}%"${Math.abs(note.at - view.at) < 0.4 ? '' : ' hidden'}>${index + 1}</span>`;
  const noteHtml = (note, index) =>
    `<div class="fnote" data-k="note${note.id}"><span>${index + 1}</span><button type="button" data-film="jump" data-n="${index}" aria-label="Go to ${clockText(note.at)}">${clockText(note.at)}</button><input id="note${note.id}" data-note="${note.id}" maxlength="400" aria-label="What should change at spot ${index + 1}" placeholder="What should change here?" value="${esc(note.text)}"><button type="button" class="flink" data-film="drop" data-n="${index}">Remove</button></div>`;

  const watchActions = `<div class="facts" data-k="watch"><button type="button" class="btn pri" data-film="open">Open the page</button><button type="button" class="btn" data-film="point">Point at something</button><button type="button" class="flink" data-film="save">Save the film</button></div>`;
  function pointActions(view, name) {
    const hint =
      view.notes.length === 0
        ? 'Stop the film anywhere and click the spot you mean.'
        : view.notes.length < MOST_NOTES
          ? 'Play on, or click another spot.'
          : 'That is the most for one go.';
    return `<div data-k="point"><p class="fhint" role="status">${hint}</p>${view.notes.map(noteHtml).join('')}<div class="facts"><button type="button" class="btn pri" data-film="send"${view.sending ? ' disabled' : ''}>${view.sending ? 'Sending…' : `Send to ${esc(name)}`}</button><button type="button" class="flink" data-film="cancel">Cancel</button></div></div>`;
  }

  function readyHtml(id, film, name) {
    const view = viewOf(id);
    if (view.gone)
      return `<p class="fhint">The film “${esc(film.title)}” was deleted from your Library.</p><div class="facts"><button type="button" class="btn" data-film="open">Open the page</button></div>`;
    const pointing = view.mode === 'point';
    const sent = view.mode === 'sent' && isLive(cur);
    return `<div class="fview${pointing ? ' aim' : ''}" data-k="view" style="aspect-ratio:${film.width}/${film.height}"><video src="${esc(fileUrl(film.file))}" muted playsinline preload="metadata" tabindex="-1" aria-label="${esc(`${name} using “${film.title}”`)}"></video>${pointing ? view.notes.map(pinHtml(view)).join('') : ''}<button type="button" class="fplay${view.playing || pointing ? ' off' : ''}" data-k="play" data-film="play" aria-label="Play the film">${PLAY}</button></div><div class="fparts" data-k="parts" role="group" aria-label="Parts of the film" style="--n:${Math.min(4, film.parts.length)}">${film.parts.map(partHtml(film, view)).join('')}</div>${pointing ? pointActions(view, name) : sent ? `<p class="fhint" data-k="sent" role="status"><b>On it</b>${esc(name)} makes the change and films it again.</p>` : watchActions}`;
  }

  function stepHtml(film) {
    const stopped = film.status === 'stopped';
    return (part, index) => {
      const state = index < film.at ? 'done' : index > film.at ? '' : stopped ? 'bad' : 'now';
      const why = state === 'bad' ? `<small>${esc(film.why)}</small>` : '';
      return `<li class="${state}">${state === 'done' ? TICK : '<i></i>'}<span>${esc(part.title)}${why}</span></li>`;
    };
  }
  function makingHtml(id, film, name) {
    const stopped = film.status === 'stopped';
    const fixing = stopped && isLive(cur);
    const again = film.turn > 1;
    const title = fixing
      ? `${name} is fixing something first`
      : stopped
        ? 'There is no film this time'
        : `${name} tries it from start to finish${again ? ' again' : ''}`;
    const line = fixing
      ? 'You only get a film of something that works.'
      : stopped
        ? `It stopped at “${film.parts[film.at].title}”.`
        : 'You get the film when every step works.';
    const showsPicture = !stopped || viewOf(id).hasPicture;
    const picture = showsPicture
      ? `<div${stopped ? ' class="still"' : ''}><div class="fview" style="aspect-ratio:1280/800"><canvas width="640" height="400" aria-hidden="true"></canvas></div><p class="frec${stopped ? '' : ' on'}"><i></i>${stopped ? 'Stopped' : again ? `Filming, try ${film.turn}` : 'Filming'}</p></div>`
      : '';
    return `<h4 role="status" data-k="title">${esc(title)}</h4><p class="fhint" data-k="line">${esc(line)}</p><div class="fmake${showsPicture ? '' : ' bare'}" data-k="make">${picture}<ol>${film.parts.map(stepHtml(film)).join('')}</ol></div>`;
  }

  function rowHtml(row) {
    const { film } = row.b.message;
    const bot = byId(cur);
    const name = bot?.name || 'The Bot';
    if (film.status === 'filming') watchLive();
    const inner = film.status === 'ready' ? readyHtml(row.id, film, name) : makingHtml(row.id, film, name);
    return `<div class="row film" data-morph="s" data-row="${esc(row.id)}"><div class="fbody">${inner}</div></div>`;
  }

  let liveTimer = 0;
  function watchLive() {
    if (liveTimer) return;
    liveTimer = setInterval(async () => {
      const id = [...rows.keys()].findLast(key => filmOf(key)?.status === 'filming');
      if (!id || view !== 'chat') {
        clearInterval(liveTimer);
        liveTimer = 0;
        return;
      }
      const canvas = rowOf(id)?.querySelector('canvas');
      if (!canvas || document.hidden) return;
      const answer = await fetch(`/brok/app/film-live?agent=${encodeURIComponent(cur)}`).catch(() => null);
      if (answer?.status !== 200) return;
      const picture = await createImageBitmap(await answer.blob()).catch(() => null);
      if (!picture) return;
      viewOf(id).hasPicture = true;
      canvas.getContext('2d').drawImage(picture, 0, 0, canvas.width, canvas.height);
      picture.close();
    }, 400);
  }

  function drawProgress(id) {
    const row = rowOf(id);
    const film = filmOf(id);
    const view = viewOf(id);
    if (!row || !film) return;
    const current = partAt(film, view.at);
    for (const [index, button] of [...row.querySelectorAll('.fparts button')].entries()) {
      button.classList.toggle('on', index === current);
      button.firstElementChild.style.transform = `scaleX(${progress(film, index, view.at).toFixed(3)})`;
    }
    for (const [index, pin] of [...row.querySelectorAll('.fpin')].entries())
      pin.hidden = Math.abs(view.notes[index].at - view.at) >= 0.4;
  }
  function follow(id) {
    const video = videoOf(id);
    if (!video) return void (viewOf(id).playing = false);
    viewOf(id).at = video.currentTime;
    drawProgress(id);
    if (!video.paused) requestAnimationFrame(() => follow(id));
  }
  function goTo(id, seconds) {
    viewOf(id).at = seconds;
    videoOf(id).currentTime = seconds;
    drawProgress(id);
  }
  const play = id =>
    videoOf(id)
      .play()
      .catch(() => {});

  function addNote(id, event) {
    const view = viewOf(id);
    if (view.notes.length >= MOST_NOTES) return;
    const video = videoOf(id);
    const box = video.getBoundingClientRect();
    video.pause();
    view.at = video.currentTime;
    const note = {
      id: Math.random().toString(36).slice(2, 9),
      x: (event.clientX - box.x) / box.width,
      y: (event.clientY - box.y) / box.height,
      at: video.currentTime,
      text: '',
    };
    view.notes = [...view.notes, note];
    renderChat();
    document.getElementById(`note${note.id}`)?.focus();
  }

  async function pictureOf(film, note, number) {
    const video = Object.assign(document.createElement('video'), { muted: true, preload: 'auto' });
    const ready = new Promise((resolve, reject) => {
      video.onseeked = resolve;
      video.onerror = () => reject(new Error('The film could not be read.'));
    });
    video.onloadeddata = () => (video.currentTime = Math.max(0.001, note.at));
    video.src = fileUrl(film.file);
    await ready;
    const canvas = Object.assign(document.createElement('canvas'), {
      width: video.videoWidth,
      height: video.videoHeight,
    });
    const pen = canvas.getContext('2d');
    pen.drawImage(video, 0, 0);
    const x = note.x * canvas.width;
    const y = note.y * canvas.height;
    pen.beginPath();
    pen.arc(x, y, 20, 0, Math.PI * 2);
    Object.assign(pen, { fillStyle: '#ff2d96', strokeStyle: '#fff', lineWidth: 5 });
    pen.fill();
    pen.stroke();
    Object.assign(pen, {
      fillStyle: '#fff',
      font: '700 22px system-ui',
      textAlign: 'center',
      textBaseline: 'middle',
    });
    pen.fillText(String(number), x, y + 1);
    return new Promise(resolve => canvas.toBlob(resolve, 'image/jpeg', 0.88));
  }
  async function uploadPicture(agentId, blob, name) {
    const upload = await api('upload-begin', { agentId, name, size: blob.size });
    if (!(await fetch(upload.url, { method: 'PUT', body: blob })).ok)
      throw new Error('The picture could not be added. Try again.');
    return { path: (await api('upload-done', { token: upload.token })).path, name };
  }
  async function sendNotes(id) {
    const view = viewOf(id);
    const film = filmOf(id);
    const agentId = cur;
    const notes = view.notes.filter(note => note.text.trim());
    if (!notes.length) {
      toast(view.notes.length ? 'Write what should change first' : 'Click a spot in the film first');
      if (view.notes.length) document.getElementById(`note${view.notes[0].id}`)?.focus();
      return;
    }
    view.sending = true;
    renderChat();
    try {
      const attachments = [];
      for (const [index, note] of notes.entries()) {
        const picture = await pictureOf(film, note, index + 1);
        attachments.push(await uploadPicture(agentId, picture, `Spot ${index + 1}.jpg`));
      }
      const lines = notes.map(
        (note, index) => `${index + 1}. ${film.parts[partAt(film, note.at)].title}: ${note.text.trim()}`,
      );
      const spots = notes
        .map(
          (note, index) =>
            `${index + 1} at ${clockText(note.at)}, ${Math.round(note.x * 100)}% from the left and ${Math.round(note.y * 100)}% from the top`,
        )
        .join('; ');
      const tail = `(Film notes: this is about your film “${film.title}” of ${film.open.url || film.open.path}. The attached pictures show the moments with my numbers in pink: ${spots}. Change it, then film it again with film_demo and the same title.)`;
      await api('send', { agentId, text: `${lines.join('\n')}\n\n${tail}`, attachments });
      Object.assign(view, { mode: 'sent', notes: [] });
    } finally {
      view.sending = false;
      if (cur === agentId) renderChat();
    }
  }

  const DOES = {
    play: id => (viewOf(id).at >= filmOf(id).seconds - 0.1 && goTo(id, 0), play(id)),
    part: (id, button) => {
      goTo(id, filmOf(id).parts[button.dataset.n].from + 0.02);
      if (viewOf(id).mode !== 'point') return play(id);
    },
    point: id => {
      videoOf(id).pause();
      Object.assign(viewOf(id), { mode: 'point', notes: [] });
      renderChat();
    },
    cancel: id => {
      Object.assign(viewOf(id), { mode: 'watch', notes: [] });
      renderChat();
    },
    jump: (id, button) => {
      videoOf(id).pause();
      goTo(id, viewOf(id).notes[button.dataset.n].at);
    },
    drop: (id, button) => {
      const view = viewOf(id);
      view.notes = view.notes.filter((_, index) => index !== Number(button.dataset.n));
      renderChat();
    },
    send: sendNotes,
    async open(id) {
      const answer = await api('film-open', { agentId: cur, id });
      if (!answer.asleep) return;
      toast(`The page is not running. Ask ${byId(cur)?.name || 'the Bot'} to start it.`);
    },
    save: async id => toast((await api('film-save', { agentId: cur, id })).said),
  };
  document.addEventListener('click', async event => {
    const button = event.target.closest?.('[data-film]');
    const film = event.target.closest?.('.film');
    if (!film) return;
    const id = film.dataset.row;
    if (button) {
      if (button.disabled) return;
      try {
        await DOES[button.dataset.film](id, button);
      } catch (error) {
        toast(error.message);
      }
      return;
    }
    if (event.target.tagName !== 'VIDEO') return;
    const video = event.target;
    if (viewOf(id).mode === 'point') return video.paused ? addNote(id, event) : void video.pause();
    if (video.paused) play(id);
    else video.pause();
  });
  document.addEventListener('dblclick', event => {
    if (event.target.tagName !== 'VIDEO') return;
    const film = event.target.closest('.film');
    if (!film || viewOf(film.dataset.row).mode === 'point') return;
    event.target.pause();
    look(event.target.src, 'video', filmOf(film.dataset.row).title);
  });
  document.addEventListener('input', event => {
    const key = event.target.dataset?.note;
    const id = key && event.target.closest('.film')?.dataset.row;
    const note = id && viewOf(id).notes.find(each => each.id === key);
    if (note) note.text = event.target.value;
  });
  document.addEventListener('keydown', event => {
    if (event.key !== 'Enter' || event.isComposing || !event.target.dataset?.note) return;
    event.preventDefault();
    sendNotes(event.target.closest('.film').dataset.row).catch(error => toast(error.message));
  });
  const onVideo = work => event => {
    const id = event.target.tagName === 'VIDEO' && event.target.closest?.('.film')?.dataset.row;
    if (id) work(id, event.target);
  };
  const setPlaying = playing =>
    onVideo(id => {
      viewOf(id).playing = playing;
      renderChat();
      if (playing) follow(id);
    });
  document.addEventListener('play', setPlaying(true), true);
  document.addEventListener('pause', setPlaying(false), true);
  document.addEventListener('ended', setPlaying(false), true);
  document.addEventListener(
    'error',
    onVideo(async (id, video) => {
      const answer = await fetch(video.src, { headers: { range: 'bytes=0-0' } }).catch(() => null);
      if (!answer || answer.ok) return;
      viewOf(id).gone = true;
      renderChat();
    }),
    true,
  );

  function drawHow() {
    const line = $('filmHow');
    const bot = byId(cur);
    const hasFilm = bot && !bot.room && [...rows.keys()].some(filmOf);
    line.hidden = !hasFilm;
    if (!hasFilm) return;
    const words = HOW.find(([how]) => how === bot.films)?.[1] || HOW[0][1];
    Kit.paint(
      line,
      `${esc(bot.name)} films what it builds <button type="button" data-k="${esc(words)}" title="Change this">${words}</button>`,
    );
  }
  $('filmHow').addEventListener('click', async event => {
    if (!event.target.closest('button')) return;
    const bot = byId(cur);
    const before = bot.films;
    const at = HOW.findIndex(([how]) => how === before);
    [bot.films] = HOW[(Math.max(0, at) + 1) % HOW.length];
    drawHow();
    await api('film-how', { agentId: bot.id, how: bot.films }).catch(error => {
      bot.films = before;
      drawHow();
      toast(error.message);
    });
  });

  return { rowHtml, drawHow, clean: text => text.replace(TAIL, '') };
})();
