import type { OpenOptions } from '../state/place.ts';

export interface PlaceProps {
  options: OpenOptions;
}

export const placeBox = () => document.getElementById('page');
export const goToTop = () => placeBox()?.scrollTo({ top: 0 });
