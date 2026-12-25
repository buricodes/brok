import { notifyMode } from './repository.ts';

export function audible(botId: string, { level = 'info', section = 'heads' } = {}) {
  const mode = notifyMode(botId);
  if (section === 'needs' || mode === 'all') return true;
  if (mode === 'mute') return false;
  return level === 'attention' || section === 'errors';
}
