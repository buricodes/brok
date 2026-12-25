import type { LinkKind } from '@shared/brain.ts';
import type { Graph, Star, Thread } from './Graph.ts';

const REST: Record<LinkKind, number> = { team: 150, hub: 80, leaf: 26, cross: 40, weave: 60, own: 70 };
const PULL: Record<LinkKind, number> = { team: 0.06, hub: 0.5, leaf: 1, cross: 0.15, weave: 0.08, own: 0.2 };
const CHARGES: Record<string, number> = { bot: 260, hub: 120, room: 120 };
const USUAL_CHARGE = 30;
const REACH_SQUARED = 160_000;
const COOLEST = 0.02;
const COOLING = 0.985;
const RESTING = 0.021;
const FASTEST = 40;

const chargeOf = ({ type }: Star) => CHARGES[type] ?? USUAL_CHARGE;
const jitter = () => Math.random() - 0.5;

export const coolDown = (heat: number) => (heat < COOLEST ? COOLEST : heat * COOLING);

export function moveStars(graph: Graph, heat: number, held: Star | null) {
  pushApart(graph.stars, heat);
  keepRoomAroundBots(graph.stars);
  graph.threads.forEach(thread => pullTogether(thread, heat));
  graph.stars.forEach(star => travel(star, heat, star === held));
}

function pushApart(stars: Star[], heat: number) {
  stars.forEach((star, place) => {
    const charge = chargeOf(star);
    for (let next = place + 1; next < stars.length; next++) {
      const other = stars[next] as Star;
      let x = other.x - star.x;
      let y = other.y - star.y;
      let distance = x * x + y * y;
      if (distance > REACH_SQUARED) continue;
      if (distance < 1) {
        x = jitter();
        y = jitter();
        distance = 1;
      }
      const force = (heat * Math.sqrt(charge * chargeOf(other))) / distance;
      star.speedX -= x * force;
      star.speedY -= y * force;
      other.speedX += x * force;
      other.speedY += y * force;
    }
  });
}

function keepRoomAroundBots(stars: Star[]) {
  for (const bot of stars) {
    if (bot.type !== 'bot') continue;
    for (const other of stars) {
      if (other === bot) continue;
      const isBot = other.type === 'bot';
      const x = other.x - bot.x;
      const y = other.y - bot.y;
      const distance = Math.hypot(x, y) || 1;
      const room = isBot ? 70 : 24;
      if (distance >= room) continue;
      const push = ((room - distance) / distance) * 0.25;
      other.speedX += x * push;
      other.speedY += y * push;
      if (!isBot) continue;
      bot.speedX -= x * push;
      bot.speedY -= y * push;
    }
  }
}

function pullTogether({ from, to, kind }: Thread, heat: number) {
  const x = to.x + to.speedX - from.x - from.speedX;
  const y = to.y + to.speedY - from.y - from.speedY;
  const distance = Math.hypot(x, y) || 1;
  const pull = (((distance - REST[kind]) / distance) * heat * PULL[kind]) / Math.min(from.links, to.links);
  const share = from.links / (from.links + to.links);
  to.speedX -= x * pull * share;
  to.speedY -= y * pull * share;
  from.speedX += x * pull * (1 - share);
  from.speedY += y * pull * (1 - share);
}

function travel(star: Star, heat: number, isHeld: boolean) {
  if (isHeld) {
    star.speedX = star.speedY = 0;
    return;
  }
  const isBot = star.type === 'bot';
  const gravity = isBot ? 0.006 : 0.004;
  star.speedX -= star.x * gravity * Math.max(heat, 0.25);
  star.speedY -= star.y * gravity * Math.max(heat, 0.25);
  if (heat <= RESTING && !isBot) {
    star.speedX += jitter() * 0.03;
    star.speedY += jitter() * 0.03;
  }
  star.speedX *= 0.6;
  star.speedY *= 0.6;
  const speed = Math.hypot(star.speedX, star.speedY);
  if (speed > FASTEST) {
    star.speedX *= FASTEST / speed;
    star.speedY *= FASTEST / speed;
  }
  star.x += star.speedX;
  star.y += star.speedY;
}
