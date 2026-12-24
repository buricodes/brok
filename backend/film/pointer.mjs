import fs from 'node:fs';
import vm from 'node:vm';
import { drawPointer } from './inpage.mjs';
import { sleep } from './words.mjs';
import { db } from '../store.mjs';

const START = { x: 1000, y: 700 };
const SLOWEST = 800;
const QUICKEST = 260;

let faces = null;
function loadFaces() {
  if (faces) return faces;
  const window = {};
  const nothing = () => {};
  const page = {
    window,
    document: {},
    performance,
    addEventListener: nothing,
    requestAnimationFrame: nothing,
  };
  vm.runInNewContext(fs.readFileSync(new URL('../faces.js', import.meta.url), 'utf8'), page);
  faces = window.BrokFaces;
  return faces;
}

function pictureOf(agent) {
  const main = db.agents[db.settings.mainAgentId]?.name;
  const svg = loadFaces().svgFor(
    { ...agent, shape: agent.avatarShape || '', color: agent.faceColor || agent.avatarColor || '' },
    main,
  );
  const colour = /fill="(#[0-9a-f]{3,8})"/i.exec(svg)?.[1] || '#ff2d96';
  const arrow = `<svg xmlns="http://www.w3.org/2000/svg" width="38" height="43" viewBox="0 0 30 34" style="position:absolute;left:-4px;top:-3px;filter:drop-shadow(0 2px 5px #0006)"><path d="M3 2.5 26 15.5 15.4 18.3 10.2 28.6z" fill="${colour}" stroke="#fff" stroke-width="2.4" stroke-linejoin="round"/></svg>`;
  const face = svg.replace('<svg ', '<svg style="display:block;width:56px;height:56px" ');
  return {
    colour,
    html: `${arrow}<div style="position:absolute;left:21px;top:23px;width:56px;height:56px;filter:drop-shadow(0 3px 7px #0005)">${face}</div>`,
  };
}

export class Pointer {
  constructor(tab, agent) {
    this.tab = tab;
    this.at = START;
    this.picture = pictureOf(agent);
  }
  draw(from, to, ms = 0, press = '') {
    return this.tab.run(drawPointer, this.picture.html, from, to, ms, press);
  }
  show() {
    return this.draw(this.at, this.at).catch(() => {});
  }
  mouse(type, more = {}) {
    return this.tab.send('Input.dispatchMouseEvent', { type, x: this.at.x, y: this.at.y, ...more });
  }
  async moveTo({ x, y }) {
    const from = this.at;
    const distance = Math.hypot(x - from.x, y - from.y);
    const ms = distance < 4 ? 0 : Math.min(SLOWEST, QUICKEST + distance * 0.7);
    this.at = { x, y };
    await this.draw(from, this.at, ms);
    await sleep(ms);
    await this.mouse('mouseMoved');
  }
  async press() {
    await this.draw(this.at, this.at, 0, this.picture.colour);
    await this.mouse('mousePressed', { button: 'left', clickCount: 1 });
    await sleep(60);
    await this.mouse('mouseReleased', { button: 'left', clickCount: 1 });
  }
}
