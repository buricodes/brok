export const DAY = 24 * 60 * 60_000;

export function dayOf(moment: number) {
  const date = new Date(moment);
  return Date.UTC(date.getFullYear(), date.getMonth(), date.getDate());
}
