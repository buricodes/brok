const DAY_MS = 86_400_000;

export function dayAndTime(at: number) {
  const date = new Date(at);
  const time = date.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
  if (date.toDateString() === new Date().toDateString()) return `Today ${time}`;
  if (date.toDateString() === new Date(Date.now() - DAY_MS).toDateString()) return `Yesterday ${time}`;
  const day = date.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });
  return `${day} ${time}`;
}
