import { mainWindow } from '../window/index.ts';

let isWaiting = false;

export const isWaitingForUser = () => isWaiting;

export async function withoutOurWindow<Result>(work: () => Promise<Result>) {
  const window = mainWindow();
  isWaiting = true;
  window?.hide();
  try {
    return await work();
  } finally {
    isWaiting = false;
    if (window && !window.isDestroyed()) {
      window.show();
      window.focus();
    }
  }
}
