const KILO = 1024;
const MEGA = KILO * KILO;

export function sizeWords(bytes: number) {
  if (bytes < KILO) return `${bytes} B`;
  return bytes < MEGA ? `${Math.round(bytes / KILO)} KB` : `${(bytes / MEGA).toFixed(1)} MB`;
}

export const dayWords = (at: number) =>
  new Date(at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });

const LONGEST_NOTE = 140;
export const noteWords = (text: string) => (text.length > LONGEST_NOTE ? `${text.slice(0, 137)}…` : text);
