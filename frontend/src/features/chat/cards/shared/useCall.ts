import { callBrok } from '@/lib/api.ts';
import { doneSchema } from '@/lib/saving.ts';
import type { ChatTools } from '../../chat.ts';
import { usePresses } from './usePresses.ts';

export function useCall({ note }: ChatTools) {
  const { press } = usePresses(note);
  const open = (phone: string, isMessage: boolean) =>
    void press('call', () => callBrok('call-number', { phone, isMessage }, doneSchema));
  return {
    call: (phone: string) => open(phone, false),
    write: (phone: string) => open(phone, true),
  };
}
