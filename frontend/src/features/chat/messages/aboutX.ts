const POST_LINK = /https?:\/\/(?:www\.)?(?:x|twitter)\.com\/\w+\/status\/\d+/i;
const ABOUT_X = /\b(?:on|for) (?:X|Twitter)\b|\btweets?\b/;
const ABOUT_A_POST = /\b(repl(?:y|ies)|quote|post|tweet|joke)\b/i;
const POSTABLE_FILE = /\.(mp4|mov|gif|jpe?g|png|webp)$/i;
const LONGEST_OFFER = 700;

export const isAboutX = (text: string) => POST_LINK.test(text) || ABOUT_X.test(text);

export const canPostWords = (text: string) =>
  POST_LINK.test(text) &&
  !text.includes('```') &&
  text.length < LONGEST_OFFER &&
  text.match(/https?:/g)?.length === 1 &&
  text.trim().includes('\n');

export const canPostFile = (text: string, file: string, isRoom: boolean) =>
  POSTABLE_FILE.test(file) && text !== file && !isRoom && (isAboutX(text) || ABOUT_A_POST.test(text));
