import { longTime } from './barItems.ts';

export interface Power {
  level: number;
  charging: boolean;
  chargingTime: number;
  dischargingTime: number;
}
const FULL = 99;
const LOW = 20;

export const percentOf = ({ level }: Power) => Math.round(level * 100);
export const powerInk = (power: Power) =>
  !power.charging && percentOf(power) <= LOW ? '#FF6B6B' : '#2FD27A';

export function powerWords(power: Power) {
  const { charging, chargingTime, dischargingTime } = power;
  if (!charging)
    return Number.isFinite(dischargingTime) ? `about ${longTime(dischargingTime)} left` : 'On battery';
  if (percentOf(power) >= FULL) return 'Full';
  const isKnown = Number.isFinite(chargingTime) && chargingTime > 0;
  return isKnown ? `full in ${longTime(chargingTime)}` : 'Charging';
}

export async function watchPower(hear: (power: Power) => void) {
  const { getBattery } = navigator as { getBattery?: () => Promise<Power & EventTarget> };
  const battery = await getBattery?.call(navigator).catch(() => null);
  if (!battery) return;
  const read = () => {
    const { level, charging, chargingTime, dischargingTime } = battery;
    hear({ level, charging, chargingTime, dischargingTime });
  };
  read();
  for (const what of ['level', 'charging', 'chargingtime', 'dischargingtime'])
    battery.addEventListener(`${what}change`, read);
}
