import { settingsStore } from '../state/settings.ts';
import { SETTINGS_PLACES } from './places.ts';

const isOtherComputer = () => !!settingsStore.state.permissionsProblem && !navigator.platform.includes('Mac');

export function nameOfSettings(id: string) {
  if (id === 'mac' && isOtherComputer()) return 'This computer';
  return SETTINGS_PLACES.find(place => place.id === id)?.name ?? '';
}
