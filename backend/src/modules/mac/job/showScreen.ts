import { hideSecrets } from '../../../lib/secrets/index.ts';
import { askHands } from '../hands.ts';
import type { Screen, ScreenShot } from '../types.ts';
import { describeScreen, fenced } from './describeScreen.ts';
import { takePicture } from './look.ts';
import type { Block, Job } from './types.ts';

export const NEEDS_ACCESS =
  'Brok needs Accessibility permission to use this Mac. Ask the user to turn on "Brok" in System Settings, Privacy and Security, Accessibility (the page is open for them), then try again.';
const FEW_CONTROLS = 5;
const PATIENCE_MS = 500;
const PATIENCE_AFTER_CHANGE_MS = 2200;
const PATIENCE_AFTER_OPEN_MS = 5000;

interface ShowOptions {
  wantsPicture?: boolean;
  hasChanged?: boolean;
  hasOpened?: boolean;
}

function patienceFor({ hasChanged, hasOpened }: ShowOptions) {
  if (hasOpened) return PATIENCE_AFTER_OPEN_MS;
  return hasChanged ? PATIENCE_AFTER_CHANGE_MS : PATIENCE_MS;
}

const pictureBlock = (shot: ScreenShot): Block => ({
  type: 'image',
  source: { type: 'base64', media_type: 'image/jpeg', data: shot.jpeg },
});

async function pictureBlocks(job: Job): Promise<Block[]> {
  try {
    const shot = await takePicture(job);
    return [
      pictureBlock(shot),
      { type: 'text', text: `The picture is ${shot.width} by ${shot.height} pixels.` },
    ];
  } catch (error) {
    return [{ type: 'text', text: (error as Error).message }];
  }
}

const hasFewControls = (screen: Screen) =>
  (screen.items || []).filter(item => item.n !== undefined).length < FEW_CONTROLS;

export async function showScreen(
  job: Job,
  { wantsPicture = false, hasChanged = false, hasOpened = false }: ShowOptions = {},
): Promise<Block[]> {
  job.screen = await askHands('see', {
    patienceMs: patienceFor({ hasChanged, hasOpened }),
    changed: hasChanged,
  });
  if (job.screen.error === 'accessibility') throw new Error(NEEDS_ACCESS);
  if (job.screen.error) job.screen = { app: '', items: [], running: [] };
  const list: Block = { type: 'text', text: hideSecrets(fenced(describeScreen(job.screen))), screen: true };
  const isPictured =
    !job.screen.offLimits &&
    (wantsPicture || hasFewControls(job.screen)) &&
    job.mind.apiProvider === 'anthropic';
  return isPictured ? [list, ...(await pictureBlocks(job))] : [list];
}
