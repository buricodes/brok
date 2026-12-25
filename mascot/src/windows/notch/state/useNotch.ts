import { useStore } from '@/lib/Store.ts';
import { notch } from './NotchStore.ts';

export const useNotch = () => useStore(notch);
