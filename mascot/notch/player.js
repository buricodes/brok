let viz = null;
function ensureViz() {
  if (!viz) {
    const ctx = new AudioContext();
    const analyser = ctx.createAnalyser();
    analyser.fftSize = 256;
    viz = { ctx, analyser, data: new Uint8Array(analyser.frequencyBinCount) };
  }
  return viz;
}
function setAmp(v) {
  document.documentElement.style.setProperty('--amp', (v || 0).toFixed(3));
}
let speakerP = null;
function speaker() {
  if (window.BrokSpeaker) return Promise.resolve(window.BrokSpeaker);
  if (!speakerP)
    speakerP = new Promise((res, rej) => {
      const el = document.createElement('script');
      el.src = `${BASE}/brok/speaker.js`;
      el.onload = () => res(window.BrokSpeaker);
      el.onerror = () => {
        speakerP = null;
        el.remove();
        rej(new Error('speaker'));
      };
      document.head.appendChild(el);
    });
  return speakerP;
}
speaker().catch(() => {});
function warmSpeech() {
  speaker()
    .then(S => S.warm())
    .catch(() => {});
}
function prepSpeech(text) {
  return speaker()
    .then(S => S.prepare(text))
    .catch(() => null);
}
function dropSpeech() {
  for (const it of speakQueue.splice(0)) it.audio.then(s => s && s.abort());
}
async function playSpeech(prepared) {
  const turn = silence;
  const s = await prepared;
  if (!s) return;
  if (turn !== silence) return s.abort();
  const v = ensureViz();
  if (v.ctx.state !== 'running') v.ctx.resume().catch(() => {});
  v.analyser.connect(v.ctx.destination);
  const h = window.BrokSpeaker.play(s, {
    ctx: v.ctx,
    node: v.analyser,
    onProgress: f => {
      if (!speakWords.length) return;
      const k = Math.min(speakWords.length - 1, Math.floor(f * speakWords.length));
      if (k !== speakAt) {
        speakAt = k;
        if (lastView === 'talk') render();
      }
    },
  });
  curAudio = h;
  let raf = 0;
  const tick = () => {
    v.analyser.getByteFrequencyData(v.data);
    let sum = 0;
    for (let i = 0; i < v.data.length; i++) sum += v.data[i];
    setAmp(Math.min(1, sum / v.data.length / 85));
    raf = requestAnimationFrame(tick);
  };
  tick();
  await h.ended;
  cancelAnimationFrame(raf);
  setAmp(0);
  if (curAudio === h) curAudio = null;
}
