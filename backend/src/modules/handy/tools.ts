import { showPlaces } from './places.ts';
import { showPlan } from './plan.ts';
import { showWeather } from './weather.ts';

const text = (description: string) => ({ type: 'string', description });
const number = (description: string) => ({ type: 'number', description });
const REMIND = {
  type: 'object',
  description:
    'Optional: a reminder the user can switch on with one press. Leave out when it makes no sense. The time must be in the future.',
  required: ['at', 'text'],
  properties: {
    at: text('YYYY-MM-DDTHH:MM, local time'),
    text: text('What Brok says then, one short sentence to the user'),
  },
};

const PLACE = {
  type: 'object',
  required: ['name', 'address'],
  properties: {
    name: text('Name of the place'),
    address: text('Street, number and city, like "Rua das Flores 71, Lisbon"'),
    kind: text('Two or three words, like "Portuguese" or "small plates"'),
    rating: number('Stars out of 5, only when you read them'),
    about: text('One or two short sentences that help to choose'),
    phone: text('Phone number with country code'),
    link: text('Its own web page'),
    picture: text('Web address of a photo of the place itself, never a logo or a map'),
    times: {
      type: 'array',
      items: { type: 'string' },
      description: 'Free times you really saw, like 20:00. The best one first',
    },
  },
};

const PLAN_ITEM = {
  type: 'object',
  required: ['words', 'title'],
  properties: {
    words: text('The exact words in the text that this belongs to, like "TP 941" or "Friday at 12:30"'),
    title: text('Short, like "TP 941 to Lisbon" or "Drop the bags"'),
    time: text('Optional clock time shown beside it, HH:MM'),
    detail: text('Optional: one short line with what helps'),
    address: text('Optional street address with the city, shown on a small map'),
    phone: text('Optional phone number with country code'),
    link: text('Optional web page'),
    picture: text('Optional web address of a photo of the person or place'),
    start: text(
      'Optional: when it starts, YYYY-MM-DDTHH:MM local time. Gives a button to add it to the calendar',
    ),
    end: text('Optional: when it ends, same format'),
    zone: text(
      'Only when start, end and the reminder are in the local time of another place: its time zone, like America/New_York',
    ),
    follow: text(
      'Optional: what to keep an eye on, like "the flight TP 941 on Friday". Gives a button for it',
    ),
    remind: REMIND,
  },
};

export const TOOLS = [
  {
    name: 'show_places',
    description:
      'Show places the user can go to (restaurants, hotels, shops, doctors) on a map in the chat, with the way on foot, a photo, free times and buttons. Use it instead of a list whenever the user asks where to go. Look the places up first and only pass what you read, never a guess.',
    inputSchema: {
      type: 'object',
      required: ['places'],
      properties: {
        places: { type: 'array', items: PLACE, description: 'At most 6, the best one first' },
        from: text(
          'Where the user starts: an address or a well known spot with the city. Leave out when you do not know',
        ),
        people: number('How many people it is for, when the user said so'),
      },
    },
    run: showPlaces,
  },
  {
    name: 'show_weather',
    description:
      'Read the weather for the next seven days and show it in the chat as a small card. Use it for every question about the weather or what to wear. It needs no web search.',
    inputSchema: {
      type: 'object',
      required: ['place'],
      properties: {
        place: text('Name of the town, with the country when the name is common'),
        hour: number('The hour today the user asks about, 0 to 23. Tonight is 20. Leave out for now'),
        fahrenheit: { type: 'boolean', description: 'Only when the user uses Fahrenheit' },
        remind: REMIND,
      },
    },
    run: showWeather,
  },
  {
    name: 'show_plan',
    description:
      'Send a message about one day or trip whose flights, addresses, phone numbers, times and people can be pointed at, with that day shown beside it. Use it when the user asks for the details of a day, trip or meeting and you have at least three such details. The text must read well on its own.',
    inputSchema: {
      type: 'object',
      required: ['text', 'items'],
      properties: {
        text: text(
          'The whole message as plain text, a few short sentences, at most 1200 characters, no Markdown',
        ),
        items: {
          type: 'array',
          items: PLAN_ITEM,
          description: 'At most 8, in the order their words appear in the text',
        },
      },
    },
    run: showPlan,
  },
];
