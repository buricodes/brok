import { LOOKS } from './decks/looks.ts';
import { editDeck, editPage, makeDeck, makePage } from './editing.ts';
import { listPagesForBot, readPageForBot } from './readForBot.ts';
import { MAPS_INPUT, PICTURES_INPUT, SLIDE_INPUT, SOURCES_INPUT } from './toolInputs.ts';
import { text } from '../../lib/toolInput.ts';

export const TOOLS = [
  {
    name: 'make_page',
    description: `Make a live page the user opens beside the chat and keeps: a dashboard, a plan, a comparison, a tracker, a calculator, a report, a small tool. Use it when something is worth looking at or coming back to, not for a short answer.
Write the inside of <body> as one HTML document with your own <style> and <script>. It runs sealed off, with no internet: no CDN, no web fonts, no fetch, no remote pictures. Write charts as inline SVG.
In the page: brok.data(name) gives a source's value, brok.onData(fn) runs fn(data) at the start and after every refresh (draw everything there, and handle null), brok.load(key, fallback) and brok.save(key, value) keep what the user ticks or types, brok.ask("text") asks you to do something after the user confirms it (use it for buttons). Never put live numbers in the HTML by hand when a source can give them.
Look: a dark base style is already there for headings, text, tables, buttons (class primary for the main one) and inputs, with colours --bg --text --dim --rule --pink --hot --green --amber --red --blue --violet --cyan. The user can switch the page to light, so take every colour for text and grounds from these names. Lead with the one thing that matters most, large. Split sections with space and thin lines, never with boxes or cards. Plain short words, no emoji, no gradients. Short quiet animations are welcome, none that run forever. It must work from 400 to 1200 px wide.`,
    inputSchema: {
      type: 'object',
      required: ['title'],
      properties: {
        title: text('Short title'),
        html: text('The page'),
        file: text('Instead of html: path of a file you wrote that holds it'),
        sources: SOURCES_INPUT,
        images: PICTURES_INPUT,
        maps: MAPS_INPUT,
        refresh_minutes: {
          type: 'number',
          description: 'How often an open page reads its sources again, 1 to 1440. 5 by default',
        },
      },
    },
    run: makePage,
  },
  {
    name: 'edit_page',
    description:
      'Change a page you made. For a small change pass edits: each find must be in the page exactly once (see read_page). Pass html or file to replace all of it. When the user comments on parts of a page, change only those parts.',
    inputSchema: {
      type: 'object',
      required: ['id'],
      properties: {
        id: text('Page id, pg_...'),
        edits: {
          type: 'array',
          items: {
            type: 'object',
            required: ['find', 'replace'],
            properties: { find: text('Exact text in the page now'), replace: text('New text') },
          },
        },
        html: text('The whole new page'),
        file: text('Path of a file with the whole new page'),
        title: text('New title'),
        sources: {
          ...SOURCES_INPUT,
          description: 'The whole new list of sources, only when it changes. ' + SOURCES_INPUT.description,
        },
        images: PICTURES_INPUT,
        maps: MAPS_INPUT,
        refresh_minutes: { type: 'number' },
        what: text('What changed, in a few words the user will see in the list of versions'),
      },
    },
    run: editPage,
  },
  {
    name: 'make_deck',
    description: `Make a slide deck the user can present, change the look of, and save as PDF, PowerPoint or pictures. Use it when they ask for slides, a deck or a presentation (a page is better for things to look at alone or that stay live).
One idea a slide. The title says the point as a full short sentence (“The market hall costs least per desk”, not “Costs”). Few words: details go in note, which the user reads while presenting. Use a table to compare, bars for sizes, a picture when it shows the thing itself. Never invent numbers. End with what should happen next.`,
    inputSchema: {
      type: 'object',
      required: ['title', 'slides'],
      properties: {
        title: text('Name of the deck'),
        look: {
          type: 'string',
          enum: LOOKS,
          description: 'calm (warm paper), magazine (white, serif) or night (dark, bold)',
        },
        slides: { type: 'array', items: SLIDE_INPUT },
        images: {
          ...PICTURES_INPUT,
          description: 'Pictures: {"hall.jpg": "/path/to/file.jpg"}, used in a slide as picture: "hall.jpg"',
        },
      },
    },
    run: makeDeck,
  },
  {
    name: 'edit_deck',
    description:
      'Change a slide deck you made. edits is a list, done in order: {slide: 3, do: "set", content: {title: "New title"}} changes only the fields you pass (null removes one), "add" puts content after that slide (0 = at the start), "remove", or "move" with to. Read it first with read_page. When the user points at one slide, change only that slide.',
    inputSchema: {
      type: 'object',
      required: ['id'],
      properties: {
        id: text('Deck id, pg_...'),
        edits: {
          type: 'array',
          items: {
            type: 'object',
            required: ['slide', 'do'],
            properties: {
              slide: { type: 'number', description: 'Slide number, the first is 1' },
              do: { type: 'string', enum: ['set', 'add', 'remove', 'move'] },
              content: SLIDE_INPUT,
              to: { type: 'number' },
            },
          },
        },
        title: text('New name'),
        look: { type: 'string', enum: LOOKS },
        images: PICTURES_INPUT,
        what: text('The change in a few words, for the user'),
      },
    },
    run: editDeck,
  },
  {
    name: 'read_page',
    description: 'Read the HTML and sources of a page, or the slides of a deck, before you change it.',
    inputSchema: {
      type: 'object',
      required: ['id'],
      properties: { id: text('Page id'), from_line: { type: 'number' } },
    },
    run: readPageForBot,
  },
  {
    name: 'list_pages',
    description: 'Pages you made for the user (the main Bot sees every Bot’s).',
    inputSchema: { type: 'object', properties: {} },
    run: listPagesForBot,
  },
];
