const NO_CENTS_FROM = 100;

export const dollars = (amount: number) =>
  amount >= NO_CENTS_FROM ? `$${Math.round(amount)}` : `$${amount.toFixed(2)}`;
export const percent = (value: number) => (value > 0 && value < 1 ? '<1%' : `${Math.round(value)}%`);
export const dayAndMonth = (day: number) =>
  new Date(day).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' });
export const clock = (at: number) =>
  new Date(at).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
export const weekday = (at: number, length: 'long' | 'short' = 'short') =>
  new Date(at).toLocaleDateString('en-GB', { weekday: length });
