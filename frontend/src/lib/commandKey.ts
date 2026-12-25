export const isMac = () => /Mac/.test(navigator.platform);

export const isCommandPress = (event: { metaKey: boolean; ctrlKey: boolean }) =>
  event.metaKey || (!isMac() && event.ctrlKey);

export const shortcutName = (key: string, gap = '') => (isMac() ? `⌘${gap}${key}` : `Ctrl ${key}`);
