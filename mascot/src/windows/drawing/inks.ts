import type { CSSProperties } from 'react';

const INKS: Record<string, [ink: string, paper: string, wash: string, words: string]> = {
  yellow: ['#FFC21A', '#FFC21A', 'rgba(255,194,26,.28)', '#1a1200'],
  green: ['#2FD27A', '#15803d', 'rgba(47,210,122,.22)', '#fff'],
  blue: ['#3B9BFF', '#1d5fd1', 'rgba(59,155,255,.22)', '#fff'],
  red: ['#FF4545', '#c81e1e', 'rgba(255,69,69,.22)', '#fff'],
  orange: ['#FF8A1F', '#c25a00', 'rgba(255,138,31,.24)', '#fff'],
  purple: ['#B26BFF', '#7e22ce', 'rgba(178,107,255,.24)', '#fff'],
};

export function tintOf(color = ''): CSSProperties {
  const tint = Object.hasOwn(INKS, color) && INKS[color];
  if (!tint) return {};
  const [ink, paper, wash, words] = tint;
  return { '--ink': ink, '--paper': paper, '--wash': wash, '--on': words } as CSSProperties;
}
