interface Offers {
  call: { app: string; title: string; until: number } | null;
  ready: { id: string; until: number } | null;
}

export const offers: Offers = { call: null, ready: null };
