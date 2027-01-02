import { WHICH_SCREEN, type WantedScreen } from '../../computers/vision.ts';
import { download, type Download } from './download.ts';
import { lookHere } from './lookHere.ts';
import { saveToLibrary, type Saving } from './saveToLibrary.ts';
import { text } from '../../../lib/toolInput.ts';

export const TOOLS = [
  {
    name: 'look_here',
    description:
      "Read what the user is working on right now: the app and window they were last in before talking to you (never Brok itself), their selected text, the web address, and the full content. For a Claude Code session in a terminal or editor it returns that session's whole history (what they asked, what Claude did, where it stands); for a web page or other app, the text in the window; otherwise a screenshot. Use whenever they say this, here, what I'm looking at, or ask you to summarise, explain, remember, save or download what is in front of them.",
    inputSchema: {
      type: 'object',
      properties: {
        screenshot: {
          type: 'boolean',
          description: 'Also include a picture of the one window they mean (for images, video or layout)',
        },
        ...WHICH_SCREEN,
      },
    },
    run: (agentId: string, { screenshot, app, screen }: WantedScreen & { screenshot?: unknown }) =>
      lookHere({ screenshot: !!(screenshot || app || screen), app, screen }),
  },
  {
    name: 'save_to_library',
    description:
      'Keep something the user wants saved (an article, a post, a snippet, an idea, what is on their screen) in the shared library, so any Bot can find it later. Include the useful text and the address. For a lasting fact about the user themselves, use remember instead.',
    inputSchema: {
      type: 'object',
      required: ['title'],
      properties: {
        title: text('Short title'),
        text: text('The content worth keeping'),
        url: text('Where it came from'),
        app: text('App it came from'),
        note: text('One or two lines on what it is and why it was saved'),
        tags: { type: 'array', items: { type: 'string' } },
        screenshot: { type: 'boolean', description: 'Also keep a screenshot' },
      },
    },
    run: (agentId: string, input: Saving) =>
      saveToLibrary({ ...input, tags: Array.isArray(input.tags) ? input.tags : [] }),
  },
  {
    name: 'download',
    description:
      "Download a file, video or image to the user's computer. Videos from X, YouTube, Instagram, TikTok, Reddit and similar are fetched in the best quality. Goes to Downloads by default, or the shared library.",
    inputSchema: {
      type: 'object',
      required: ['url'],
      properties: {
        url: text('Address of the file, post or video'),
        to: { type: 'string', enum: ['downloads', 'library'] },
      },
    },
    run: (agentId: string, input: Download) => download(input),
  },
];
