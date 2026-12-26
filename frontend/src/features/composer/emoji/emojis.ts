const MOST_SHOWN = 5;

const NAMES: [emoji: string, name: string][] = [
  ['👍', 'thumbs up'],
  ['👎', 'thumbs down'],
  ['🙏', 'thank you'],
  ['❤️', 'heart'],
  ['😂', 'laughing'],
  ['🙂', 'smile'],
  ['😊', 'happy'],
  ['😉', 'wink'],
  ['😍', 'love it'],
  ['😎', 'cool'],
  ['🤔', 'thinking'],
  ['😅', 'phew'],
  ['😢', 'sad'],
  ['😭', 'crying'],
  ['😡', 'angry'],
  ['😴', 'sleepy'],
  ['😱', 'shocked'],
  ['🤯', 'mind blown'],
  ['🙄', 'eye roll'],
  ['🤷', 'shrug'],
  ['🤦', 'facepalm'],
  ['🤗', 'hug'],
  ['🤞', 'fingers crossed'],
  ['👋', 'hello'],
  ['👏', 'clapping'],
  ['💪', 'strong'],
  ['👌', 'perfect'],
  ['🤝', 'deal'],
  ['👀', 'eyes'],
  ['🎉', 'party'],
  ['🎂', 'birthday cake'],
  ['🎁', 'present'],
  ['🥂', 'cheers'],
  ['🏆', 'trophy'],
  ['✨', 'sparkles'],
  ['⭐', 'star'],
  ['🔥', 'fire'],
  ['🚀', 'rocket'],
  ['💡', 'idea'],
  ['✅', 'done'],
  ['❌', 'no'],
  ['⚠️', 'warning'],
  ['❓', 'question'],
  ['📌', 'pin'],
  ['📅', 'calendar'],
  ['⏰', 'alarm clock'],
  ['📎', 'paperclip'],
  ['📷', 'camera'],
  ['📈', 'going up'],
  ['📉', 'going down'],
  ['💰', 'money'],
  ['🛒', 'shopping'],
  ['📦', 'parcel'],
  ['✉️', 'email'],
  ['📞', 'phone'],
  ['💻', 'computer'],
  ['🐛', 'bug'],
  ['🎵', 'music'],
  ['📚', 'books'],
  ['🏠', 'home'],
  ['☕', 'coffee'],
  ['🍪', 'cookie'],
  ['🥐', 'croissant'],
  ['🍕', 'pizza'],
  ['🍎', 'apple'],
  ['🍺', 'beer'],
  ['🍷', 'wine'],
  ['🍽️', 'dinner'],
  ['🚆', 'train'],
  ['✈️', 'flight'],
  ['🚗', 'car'],
  ['🚲', 'bicycle'],
  ['🏃', 'running'],
  ['☀️', 'sun'],
  ['🌧️', 'rain'],
  ['❄️', 'snow'],
  ['🌙', 'moon'],
  ['🌱', 'plant'],
  ['🐶', 'dog'],
  ['🐱', 'cat'],
];

export interface FoundEmoji {
  emoji: string;
  name: string;
}

const EVERY: FoundEmoji[] = NAMES.map(([emoji, name]) => ({ emoji, name }));
const ASKED = /(?:^|\s):([a-z][a-z ]*)?$/i;

export function askedEmoji(before: string) {
  const asked = ASKED.exec(before);
  return asked ? (asked[1] ?? '').toLowerCase() : null;
}

export function findEmojis(asked: string) {
  const starts = EVERY.filter(({ name }) => name.startsWith(asked));
  const holds = EVERY.filter(({ name }) => !name.startsWith(asked) && name.includes(asked));
  return [...starts, ...holds].slice(0, MOST_SHOWN);
}
