import type { Permission } from '../permissions.ts';
import { isGranted, openSwitch, permissions } from '../permissions.ts';
import type { Guide, Plan } from '../types.ts';

const SECONDS_TO_ALLOW = 40;
const SWITCHES: [number, Permission][] = [
  [1, 'accessibility'],
  [2, 'screen'],
];

async function askForMicrophone(guide: Guide) {
  if (await isGranted('microphone')) return;
  openSwitch('microphone').catch(() => {});
  for (let second = 0; second < SECONDS_TO_ALLOW; second++) {
    if ((await permissions())?.microphone !== 'not-determined') return;
    await guide.rest(1000);
  }
}

async function waitForSwitch(guide: Guide, kind: Permission) {
  for (let tries = 0; !(await isGranted(kind)); tries++) {
    const pressed = await guide.you({ until: () => isGranted(kind) });
    if (!pressed || (await isGranted(kind))) return;
    if (kind === 'screen' && tries) {
      guide.after('Screen Recording starts to work the next time you open Brok.');
      return;
    }
    guide.warn(
      kind === 'screen'
        ? 'Your Mac does not show it as on yet. If you just switched it on, press again and carry on.'
        : 'It still looks switched off. Find Brok in the list and switch it on.',
    );
  }
}

export const mac: Plan = {
  auto: [
    'Ask for the microphone',
    { you: 'Switch on Brok under Accessibility', btn: 'It is on' },
    { you: 'Switch on Brok under Screen Recording', btn: 'It is on' },
  ],
  hand: [
    'Open System Settings, Privacy and Security',
    'Switch on Brok under Microphone, Accessibility and Screen Recording',
    'Come back here',
  ],
  note: 'You can switch these off any time.',
  async run(guide) {
    if (!(await permissions()))
      throw new Error('The notch app is not running. Open Brok from Applications, then try again.');
    await askForMicrophone(guide);
    for (const [step, kind] of SWITCHES) {
      guide.step(step);
      if (await isGranted(kind)) continue;
      await openSwitch(kind);
      await waitForSwitch(guide, kind);
    }
  },
};
