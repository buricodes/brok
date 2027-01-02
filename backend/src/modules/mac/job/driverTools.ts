import type { ToolSpec } from '../../models/types.ts';
import { MARKS } from './draw.ts';
import { number, text } from '../../../lib/toolInput.ts';

export const DRIVER_TOOLS: ToolSpec[] = [
  {
    name: 'act',
    isEager: true,
    description: 'Do one or more steps in order on the Mac, then get the new screen.',
    inputSchema: {
      type: 'object',
      required: ['doing', 'steps'],
      properties: {
        doing: text(
          'What you are doing now in two to five plain words, shown to the user, for example: Opening the ticket',
        ),
        endsWith: text(
          'Only when these steps finish the whole goal and nothing on the screen has to be read or checked after them (moving a window, quitting an app, opening something to leave open): the report. If every step works the job ends there, so no finish is needed.',
        ),
        steps: {
          type: 'array',
          minItems: 1,
          items: {
            type: 'object',
            required: ['kind'],
            properties: {
              kind: {
                type: 'string',
                enum: [
                  'open',
                  'place',
                  'quit',
                  'press',
                  'focus',
                  'type',
                  'fill',
                  'key',
                  'menu',
                  'scroll',
                  'find',
                  'click',
                  'drag',
                  'read',
                  'copy',
                  'save',
                  'look',
                  'capture',
                  'point',
                  'draw',
                  'show',
                  'say',
                  'wait',
                ],
                description:
                  'open: an app name, web address or file (target); a file is given by its full path, with app when it should open in a certain app, never through an Open window; a web address opens in a tab for you in the browser you are working in, or of the browser named in app; “own window” goes back to that window. place: put the window of an app (app, or the one you work in) on a screen (screen), with fill true to fill it; it works at once, so never use menus or dragging to move a window. quit: close an app completely (app). fill: fill in several fields of a form in one step (fields: each with n and text; for a dropdown the text is the name of the option; it never presses submit). press: a numbered control (n, count 2 to double click, right for a right click). focus: put the cursor in field n. type: text into the focused field (text, replace true to clear it first). key: keys such as return, escape, cmd+l, cmd+shift+t; with ms a plain key stays down that long (up to 5000), for walking or steering in a game; with x and y (a spot in the last picture) it goes to the panel at that spot without clicking there. menu: a menu bar item (path). scroll: down or up (dy pixels, about 600 is a screen; negative is up; n of something inside a panel or list to scroll that one). find: bring some text or a control into view wherever it is in the window, also inside panels (text). click: a spot in the last picture (x, y, label saying what is there). drag: x, y to toX, toY in the last picture. read: all text of the window. copy: keep the whole page or document of the window with its headings, lists, tables and links, also what is scrolled out of view, without touching the clipboard; then type with copied true puts it in another app. save: write a file on this Mac at once (to: where, such as ~/Downloads/plan.md or a folder the user named, ending in .md, .txt, .html or .csv); without text it is the whole page or document of the window with its formatting, with text it is what you write, in Markdown. look: get a picture of the window; with x, y, w and h (top left and size in the last picture) a sharp close-up of just that part, to read or hit something small. capture: save a picture of the screen for the user or another Bot. point: show the user where n is, with a short label. draw: mark something on the screen for the user (mark, n or text, label for a short note by it); marks fade after 30 seconds. show: teach mode, ring control n with label saying what to do, then wait for the user to click it themselves. say: one short line spoken out loud (text). wait: at most ms, it ends sooner once the window has changed and is still.',
              },
              n: number('Number from the latest list'),
              name: text(
                'For press, focus and type, instead of n: the exact words on a control that is not on the latest list yet, because an earlier step of this same act brings it up. Brok waits for it',
              ),
              say: text('For draw: one short line spoken out loud as the mark appears'),
              target: text('For open'),
              app: text(
                'For open with a web address: which browser, only when the user named one; for open with a file: the app to open it in; for place and quit: the app',
              ),
              screen: {
                type: 'string',
                enum: ['macbook', 'left', 'middle', 'right', 'free'],
                description:
                  'For place: macbook is the built in Retina screen, free is the one the user is not using',
              },
              fill: { type: 'boolean', description: 'For place' },
              text: text(
                'For type; for find: the words to look for; for draw: some visible text to mark instead of n',
              ),
              replace: { type: 'boolean' },
              rich: {
                type: 'boolean',
                description:
                  'For type: text is Markdown and goes in as formatted text (headings, bold, lists, to do lists as - [ ], tables, links), for editors like Google Docs, Notion, Pages or Mail. Write a whole page in one step this way, never block by block',
              },
              copied: {
                type: 'boolean',
                description: 'For type, instead of text: what copy kept, as formatted text',
              },
              to: text('For save: the full path of the file, starting with / or ~'),
              fields: {
                type: 'array',
                description: 'For fill',
                items: {
                  type: 'object',
                  required: ['text'],
                  properties: {
                    n: number('Field number from the latest list'),
                    name: text('Instead of n: its label, when an earlier step of this act brings it up'),
                    text: text('What goes in it'),
                  },
                },
              },
              keys: text('For key'),
              path: {
                type: 'array',
                items: { type: 'string' },
                description: 'For menu, for example ["File", "Export"]',
              },
              dy: number('For scroll'),
              x: number(''),
              y: number(''),
              w: number('For look: width of the close-up'),
              h: number('For look: height of the close-up'),
              toX: number(''),
              toY: number(''),
              count: number(''),
              right: { type: 'boolean' },
              label: text('For click, point, capture, and the note for draw and show (a few words)'),
              mark: { type: 'string', enum: MARKS, description: 'For draw' },
              color: {
                type: 'string',
                enum: ['pink', 'yellow', 'green', 'blue', 'red', 'orange', 'purple'],
                description:
                  'For draw: ink colour, only when the user asked for one or colours tell things apart (pink by default)',
              },
              ms: number('For wait, and for key: how long to hold it down'),
            },
          },
        },
      },
    },
  },
  {
    name: 'finish',
    description: 'End the job and report back.',
    inputSchema: {
      type: 'object',
      required: ['done', 'report'],
      properties: { done: { type: 'boolean' }, report: text('What was done and everything that was found') },
    },
  },
];
