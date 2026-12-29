import type { MascotMood } from '@/lib/mascots/index.ts';
import { brokIn } from '../state/bots.ts';
import { useNotch } from '../state/useNotch.ts';
import { NotchFace } from './NotchFace.tsx';

interface BrokFaceProps {
  size: number;
  mood?: MascotMood;
  className?: string;
}

export const BrokFace = (props: BrokFaceProps) => <NotchFace bot={brokIn(useNotch().news)} {...props} />;
