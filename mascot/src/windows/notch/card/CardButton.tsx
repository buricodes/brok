import { IconButton } from '../parts/Button.tsx';
import { useNotch } from '../state/useNotch.ts';
import { openCardHere } from './cardActions.ts';

export function CardButton() {
  const { card } = useNotch();
  if (!card || card.isOpen) return null;
  const { title } = card;
  return (
    <IconButton className="cardbtn" title={title} aria-label={`Open card: ${title}`} onPress={openCardHere}>
      <svg width="13" height="11" viewBox="0 0 13 11">
        <rect
          x=".8"
          y=".8"
          width="11.4"
          height="9.4"
          rx="2.6"
          stroke="currentColor"
          strokeWidth="1.5"
          fill="none"
        />
        <path d="M3.6 4.1h5.8M3.6 6.9h3.4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
      </svg>
      <i />
    </IconButton>
  );
}
