const STEP = 30;
const LAST_STEP = 11;

export const delayOf = (place: number) => ({ animationDelay: `${Math.min(place, LAST_STEP) * STEP}ms` });
