import { drawPointer } from './inPage.ts';
import { db } from '../../lib/store.ts';
import { drawFace, FACE_COLORS, lookOf } from '../../../shared/faces/index.ts';
import type { Agent } from '../../types/data.ts';
import type { Tab } from '../logins/index.ts';
import type { Spot } from './types.ts';
import { wait } from '../../lib/wait.ts';

const START = { x: 1000, y: 700 };
const SLOWEST = 800;
const QUICKEST = 260;

function pictureOf(agent: Agent | undefined) {
  const owner = {
    id: agent?.id,
    shape: agent?.avatarShape,
    color: agent?.faceColor || agent?.avatarColor,
  };
  const { mainAgentId } = db.settings;
  const svg = drawFace(owner, mainAgentId);
  const colour = FACE_COLORS[lookOf(owner, mainAgentId).color] ?? '#ff2d96';
  const arrow = `<svg xmlns="http://www.w3.org/2000/svg" width="38" height="43" viewBox="0 0 30 34" style="position:absolute;left:-4px;top:-3px;filter:drop-shadow(0 2px 5px #0006)"><path d="M3 2.5 26 15.5 15.4 18.3 10.2 28.6z" fill="${colour}" stroke="#fff" stroke-width="2.4" stroke-linejoin="round"/></svg>`;
  const face = svg.replace('<svg ', '<svg style="display:block;width:56px;height:56px" ');
  return {
    colour,
    html: `${arrow}<div style="position:absolute;left:21px;top:23px;width:56px;height:56px;filter:drop-shadow(0 3px 7px #0005)">${face}</div>`,
  };
}

export class Pointer {
  declare tab: Tab;
  declare at: Spot;
  declare picture: ReturnType<typeof pictureOf>;
  constructor(tab: Tab, agent: Agent | undefined) {
    this.tab = tab;
    this.at = START;
    this.picture = pictureOf(agent);
  }
  draw(from: Spot, to: Spot, ms = 0, press = '') {
    return this.tab.run(drawPointer, this.picture.html, from, to, ms, press);
  }
  show() {
    return this.draw(this.at, this.at).catch(() => {});
  }
  mouse(type: string, more: object = {}) {
    return this.tab.send('Input.dispatchMouseEvent', { type, x: this.at.x, y: this.at.y, ...more });
  }
  async moveTo({ x, y }: Spot) {
    const from = this.at;
    const distance = Math.hypot(x - from.x, y - from.y);
    const ms = distance < 4 ? 0 : Math.min(SLOWEST, QUICKEST + distance * 0.7);
    this.at = { x, y };
    await this.draw(from, this.at, ms);
    await wait(ms);
    await this.mouse('mouseMoved');
  }
  async press() {
    await this.draw(this.at, this.at, 0, this.picture.colour);
    await this.mouse('mousePressed', { button: 'left', clickCount: 1 });
    await wait(60);
    await this.mouse('mouseReleased', { button: 'left', clickCount: 1 });
  }
}
