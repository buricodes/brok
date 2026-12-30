import { hideSecrets } from '../../../lib/secrets/index.ts';
import { askHands } from '../hands.ts';
import type { Screen, ScreenShot } from '../types.ts';
import { describeScreen, fenced } from './describeScreen.ts';
import { takePicture } from './look.ts';
import type { Block, Job } from './types.ts';
import { whatIsNew } from './whatIsNew.ts';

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

const SAME_PICTURE =
  ' It looks the same as the last picture, so the steps since then may have done nothing. Check that before you go on.';

function describePicture({ width, height, isSame }: ScreenShot, isCloseUp: boolean) {
  const size = `${width} by ${height} pixels`;
  if (isCloseUp)
    return `This is only the close-up you asked for, ${size}. A click now takes x and y in this picture. For the whole window use look again without x and y.`;
  return `The picture is ${size}.${isSame ? SAME_PICTURE : ''}`;
}

async function pictureBlocks(job: Job): Promise<Block[]> {
  const { closeUp } = job;
  job.closeUp = null;
  try {
    const shot = await takePicture(job, closeUp);
    return [pictureBlock(shot), { type: 'text', text: describePicture(shot, !!closeUp) }];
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
  const before: Screen | null = job.rounds
    ? { ...job.screen, items: job.numbered || job.screen.items || [] }
    : null;
  job.screen = await askHands('see', {
    patienceMs: patienceFor({ hasChanged, hasOpened }),
    changed: hasChanged,
  });
  job.numbered = undefined;
  job.unseen = undefined;
  if (job.screen.error === 'accessibility') throw new Error(NEEDS_ACCESS);
  if (job.screen.error) job.screen = { app: '', items: [], running: [] };
  const list: Block = {
    type: 'text',
    text: hideSecrets(
      fenced([whatIsNew(before, job.screen), describeScreen(job.screen)].filter(Boolean).join('\n\n')),
    ),
    screen: true,
  };
  const isPictured =
    !job.screen.offLimits &&
    !job.screen.closed &&
    (wantsPicture || hasFewControls(job.screen)) &&
    job.mind.apiProvider === 'anthropic';
  return isPictured ? [list, ...(await pictureBlocks(job))] : [list];
}
