import { prefersLessMotion } from '@/lib/prefersLessMotion.ts';
import { wait } from '@/lib/wait.ts';
import { bounce, comeIn, play, SPRING } from './play.ts';

type Spot = [x: number, y: number];
type Gazing = Element & { gaze?: Spot };

const BALL = 9;
const FLOOR = 24;
const LOOKS = 6;
const POINTS = 12;

const transformTo = ([x, y]: Spot) => `translate(${x}px,${y}px)`;

export class CrewGame {
  #crew: HTMLElement;
  #ball: HTMLElement;
  #isTyping: () => boolean;
  #ballSpot: Spot = [0, 0];
  #startsAt = 0;
  #isOver = false;

  constructor(crew: HTMLElement, ball: HTMLElement, isTyping: () => boolean) {
    this.#crew = crew;
    this.#ball = ball;
    this.#isTyping = isTyping;
  }

  start() {
    this.#startsAt = Date.now() + 1500;
    this.#faces.forEach((face, place) => {
      const turn = place % 2 ? 60 : -60;
      const delay = 200 + ((place * 47) % 5) * 110;
      comeIn(face, `translateY(-230px) rotate(${turn}deg)`, { duration: 1000, easing: SPRING, delay });
    });
    play(this.#ball, [{ opacity: 0 }, { opacity: 0 }], { duration: 1450 });
    this.#rest();
    void this.#playOn();
  }

  stop() {
    this.#isOver = true;
  }

  noticeTyping(isTyping: boolean) {
    if (isTyping) this.#lookUp();
    else this.#startsAt = Date.now() + 500;
  }

  get #players() {
    return [...this.#crew.querySelectorAll('button')];
  }
  get #faces() {
    return [...this.#crew.querySelectorAll<HTMLElement>('[data-face]')];
  }
  get #canPlay() {
    return (
      !prefersLessMotion() &&
      !this.#isTyping() &&
      !document.hidden &&
      document.hasFocus() &&
      Date.now() >= this.#startsAt
    );
  }

  #putBall(spot: Spot) {
    this.#ballSpot = spot;
    this.#ball.style.transform = transformTo(spot);
  }

  #rest() {
    const main = this.#crew.querySelector<HTMLElement>('[data-main]');
    if (main) this.#putBall([main.offsetLeft + main.offsetWidth / 2 + 46, this.#crew.offsetHeight - FLOOR]);
  }

  #headOf(place: number): Spot {
    const player = this.#players[place];
    const face = this.#faces[place];
    if (!player || !face) return this.#ballSpot;
    return [
      player.offsetLeft + player.offsetWidth / 2 - BALL,
      player.offsetTop + player.offsetHeight - FLOOR - face.offsetHeight,
    ];
  }

  #lookAt([x, y]: Spot) {
    if (prefersLessMotion()) return;
    const { left, top } = this.#crew.getBoundingClientRect();
    this.#crew.querySelectorAll<Gazing>('.kf').forEach(face => (face.gaze = [left + x, top + y]));
  }

  async #playOn() {
    let holder = 0;
    for (let passes = 0; !this.#isOver;) {
      const players = this.#players.length;
      if (players < 2 || !this.#canPlay) {
        await wait(260);
        continue;
      }
      passes++;
      holder %= players;
      if (passes % 6 === 0) {
        await this.#juggle(holder);
        continue;
      }
      const chosen = Math.floor(Math.random() * players);
      const next = chosen === holder ? (holder + 1) % players : chosen;
      const isHigh = passes % 4 === 0;
      await this.#pass(next, isHigh, isHigh);
      holder = next;
      await wait(90);
    }
  }

  async #juggle(holder: number) {
    for (let time = 0; time < 3 && !this.#isOver && this.#canPlay; time++) {
      await this.#pass(holder, time === 2, false);
      await wait(20);
    }
  }

  async #pass(to: number, isHigh: boolean, isSpinning: boolean) {
    const from = this.#ballSpot;
    const spot = this.#headOf(to);
    const face = this.#faces[to];
    const across = spot[0] - from[0];
    const duration = isHigh ? 980 : 560 + Math.abs(across) * 0.5;
    const pointAt = arcBetween(from, spot, isHigh ? 74 : 34 + Math.abs(across) * 0.1);
    this.#putBall(spot);
    this.#follow(pointAt, duration);
    if (isSpinning) spin(face, duration * 0.8);
    const steps = Array.from({ length: POINTS + 1 }, (_, point) => ({
      transform: `${transformTo(pointAt(point / POINTS))} rotate(${(across * point) / 5}deg)`,
    }));
    await play(this.#ball, steps, { duration, easing: 'linear' });
    if (face?.isConnected) catchBall(face);
  }

  #follow(pointAt: (share: number) => Spot, duration: number) {
    for (let look = 1; look <= LOOKS; look++) {
      const later = (duration * look) / LOOKS - 60;
      setTimeout(() => {
        if (!this.#isTyping() && !this.#isOver) this.#lookAt(pointAt(look / LOOKS));
      }, later);
    }
  }

  #lookUp() {
    this.#ball.getAnimations().forEach(animation => animation.cancel());
    const from = this.#ballSpot;
    this.#rest();
    dropBall(this.#ball, from, this.#ballSpot);
    this.#lookAt([this.#crew.offsetWidth * 0.35, -260]);
    this.#faces.forEach((face, place) => bounce(face, 18, place * 45));
  }
}

function arcBetween([fromX, fromY]: Spot, [toX, toY]: Spot, height: number) {
  const peak = Math.max(4, Math.min(fromY, toY) - height);
  return (share: number): Spot => [
    fromX + (toX - fromX) * share,
    fromY + (toY - fromY) * share - (2 * (fromY + toY) - 4 * peak) * share * (1 - share),
  ];
}

const spin = (face: Element | undefined, duration: number) =>
  play(
    face,
    [
      { transform: 'none' },
      { transform: 'translateY(-16px) rotate(180deg)', offset: 0.5 },
      { transform: 'rotate(360deg)' },
    ],
    { duration, easing: 'ease-in-out' },
  );

const catchBall = (face: Element) =>
  play(
    face,
    [
      { transform: 'none' },
      { transform: 'translateY(4px) scale(1.12,.84)', offset: 0.3 },
      { transform: 'translateY(-7px) scale(.95,1.07)', offset: 0.62 },
      { transform: 'none' },
    ],
    { duration: 340 },
  );

function dropBall(ball: Element, [fromX, fromY]: Spot, [toX, toY]: Spot) {
  const across = toX - fromX;
  play(
    ball,
    [
      { transform: transformTo([fromX, fromY]), easing: 'cubic-bezier(.5,0,.9,.5)' },
      {
        transform: transformTo([fromX + across * 0.5, toY]),
        offset: 0.4,
        easing: 'cubic-bezier(.1,.6,.4,1)',
      },
      {
        transform: transformTo([fromX + across * 0.75, toY - 34]),
        offset: 0.62,
        easing: 'cubic-bezier(.6,0,.9,.4)',
      },
      { transform: transformTo([toX, toY]) },
    ],
    { duration: 640, easing: 'linear' },
  );
}
