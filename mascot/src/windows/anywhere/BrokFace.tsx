import { Face } from '@/components/Face.tsx';

const BROK = { id: 'brok', name: 'Brok', color: 'magenta', shape: 'circle' };

export const BrokFace = () => <Face bot={BROK} mainBot="brok" isStill />;
