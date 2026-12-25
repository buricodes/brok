import type { AppTarget } from '../bridge.ts';
import { mac } from '../bridge.ts';
import { notch } from './NotchStore.ts';

export function openApp(target: AppTarget | null = null) {
  mac().openApp(target);
  notch.change({ isHovering: false, botView: null });
}
export const showBot = (botView: string | null) => notch.change({ botView });
