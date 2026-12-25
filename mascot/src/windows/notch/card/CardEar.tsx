import { PeekEar } from '../closed/PeekEar.tsx';

export const CardEar = () => (
  <PeekEar about="card" className="ear gap-6">
    <svg className="cardicon" width="16" height="14" viewBox="0 0 16 14" aria-label="A card from Brok">
      <rect x="1" y="1" width="14" height="12" rx="3.2" fill="#ff7fbf" />
      <path d="M4.2 5.2h7.6M4.2 8.6h4.6" stroke="#1a0610" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  </PeekEar>
);
