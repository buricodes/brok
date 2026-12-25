export const firstLine = (text = '') => text.split('\n')[0] ?? '';
export const fileNameOf = (path = '') => path.split('/').filter(Boolean).at(-1) ?? '';

export function siteOf(address = '') {
  try {
    return new URL(address).hostname.replace(/^www\./, '');
  } catch {
    return '';
  }
}

const capital = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);
export const toolWords = (name = '') => capital(name.replace(/([a-z])([A-Z])/g, '$1 $2').toLowerCase());
