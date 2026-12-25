import { brokIn } from '../state/bots.ts';
import { useNotch } from '../state/useNotch.ts';
import { NotchFace } from './NotchFace.tsx';

export const BrokFace = ({ size, className }: { size: number; className?: string }) => (
  <NotchFace bot={brokIn(useNotch().news)} size={size} className={className} />
);
