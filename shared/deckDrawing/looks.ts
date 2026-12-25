import type { DeckLook } from '../decks.ts';

export interface DeckLookStyle {
  name: string;
  bg: string;
  fg: string;
  soft: string;
  hi: string;
  rule: string;
  font: string;
  body: string;
  weight: number;
}

export const LOOKS: Record<DeckLook, DeckLookStyle> = {
  calm: {
    name: 'Calm',
    bg: 'F3F1EC',
    fg: '1D1F1C',
    soft: '4C5049',
    hi: '1F5A45',
    rule: 'D3D1CB',
    font: 'Avenir Next',
    body: 'Avenir Next',
    weight: 600,
  },
  magazine: {
    name: 'Magazine',
    bg: 'FFFFFF',
    fg: '111111',
    soft: '444444',
    hi: 'B5361C',
    rule: 'CFCFCF',
    font: 'Georgia',
    body: 'Helvetica Neue',
    weight: 400,
  },
  night: {
    name: 'Night',
    bg: '14181F',
    fg: 'F4F2EE',
    soft: 'B8BCC4',
    hi: 'FFC24B',
    rule: '444A54',
    font: 'Helvetica Neue',
    body: 'Helvetica Neue',
    weight: 700,
  },
};
