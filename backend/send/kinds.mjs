export const KINDS = {
  text: {
    ask: ['Sum it up', 'Is this true?', 'Save the idea'],
    fits: /research|fact|write|writing|news|read/i,
  },
  link: {
    ask: ['Read it for me', 'Watch this page', 'Find more like it'],
    fits: /research|news|read|web|find/i,
  },
  picture: {
    ask: ['What is this?', 'Use it for a post', 'Make it brighter'],
    fits: /social|post|design|photo|picture|twitter|growth/i,
  },
  files: {
    ask: ['Sum it up', 'Check it for mistakes', 'Put it in a table'],
    fits: /file|document|code|build|spreadsheet|admin/i,
  },
  pictures: {
    ask: ['Pick the best one', 'Name them well', 'Use them for a post'],
    fits: /social|post|design|photo|picture|twitter|growth/i,
  },
  screen: {
    ask: ['What is this?', 'Explain it simply', 'What should I do here?'],
    fits: /research|help|manager/i,
  },
};

const LONG_TEXT = 10_000;
export const isLong = text => text.length > LONG_TEXT;

export const line = (value, most = 200) =>
  String(value ?? '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, most);

export function webLink(value) {
  try {
    const url = new URL(String(value || ''));
    return /^https?:$/.test(url.protocol) ? url.href.slice(0, 4000) : '';
  } catch {
    return '';
  }
}

export const siteOf = url => {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return '';
  }
};
