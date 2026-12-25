const OPENS_OUTSIDE = new Set(['http:', 'https:', 'mailto:']);

export const hasOrigin = (url: string, origin: string) => URL.canParse(url) && new URL(url).origin === origin;
export const isWebLink = (url: string) => URL.canParse(url) && OPENS_OUTSIDE.has(new URL(url).protocol);
