export const showLoudness = (share: number) =>
  document.documentElement.style.setProperty('--amp', share.toFixed(3));
