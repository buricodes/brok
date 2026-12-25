import { LOOKS as STYLES } from '../../../../shared/deckDrawing/index.ts';
import type { DeckLook } from '../types.ts';

export const LOOKS = Object.keys(STYLES) as DeckLook[];
export const isLook = (look: unknown): look is DeckLook => LOOKS.includes(look as DeckLook);
