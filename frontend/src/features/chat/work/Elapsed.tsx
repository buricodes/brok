import { durationWords } from '@/lib/duration.ts';
import { useNow } from '@/lib/useNow.ts';

export const Elapsed = ({ since }: { since: number }) => durationWords(useNow(1000) - since);
