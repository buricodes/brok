import { Face } from '@/components/Face.tsx';

const BROK = { id: 'brok', color: 'magenta', shape: 'circle' };

export const BrokFace = ({ size }: { size: number }) => (
  <span data-night="" className="inline-block flex-none">
    <Face bot={BROK} mainBot="" size={size} isStill />
  </span>
);
