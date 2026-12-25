import { EventEmitter } from 'node:events';

const MOST_LISTENERS = 50;
const changes = new EventEmitter();
changes.setMaxListeners(MOST_LISTENERS);

export function onChange(listener: () => void) {
  changes.on('change', listener);
  return () => changes.off('change', listener);
}
export const changed = () => changes.emit('change');
