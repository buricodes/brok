import { notchPlaceSchema } from '@shared/welcome.ts';
import { callBrok } from '@/lib/api.ts';
import type { Desk } from '../desk/Desk.ts';
import { stopsFor } from './stops.ts';

const BEAT_MS = 4000;
const tellNotch = (isOn: boolean) =>
  callBrok('welcome-notch', { on: isOn }, notchPlaceSchema).catch(() => null);

export class NotchTour {
  #isOn = false;
  #beat = 0;
  readonly #desk: Desk;

  constructor(desk: Desk) {
    this.#desk = desk;
  }

  async follow() {
    const { now } = this.#desk;
    const isWanted = this.#desk.isAt('tour') && !!stopsFor(now.welcome)[now.stop]?.isNotch;
    if (isWanted === this.#isOn) return;
    this.#isOn = isWanted;
    clearInterval(this.#beat);
    if (isWanted) this.#beat = window.setInterval(() => void tellNotch(true), BEAT_MS);
    const place = await tellNotch(isWanted);
    if (!isWanted) return;
    this.#desk.hold({ notch: place?.shown ? { x: place.x ?? 0, y: place.y ?? 0 } : null });
  }
}
