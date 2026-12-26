import { OWN_SUBJECTS } from './sources.ts';

export const text = (description: string) => ({ type: 'string', description });
export const SOURCES_INPUT = {
  type: 'array',
  description: `Live data. Each has a name and ONE of: app + tool + input (a tool of a connected app that only reads, see app_tools), link (JSON, a feed or a page), or brok (${OWN_SUBJECTS.join(', ')}: about you, or about every Bot when you are the main Bot; spending is for the main Bot only). Brok reads them when the page opens and every few minutes, without using any AI`,
  items: {
    type: 'object',
    properties: {
      name: text('Short name used in brok.data(name)'),
      app: text(''),
      tool: text(''),
      input: { type: 'object' },
      link: text(''),
      brok: { type: 'string', enum: OWN_SUBJECTS },
    },
  },
};
export const PICTURES_INPUT = {
  type: 'object',
  description: 'Pictures: {"chart.png": "/path/to/file.png"}, used in the page as src="images/chart.png"',
};
export const MAPS_INPUT = {
  type: 'object',
  description:
    'Street maps, for a trip or anything with places: {"trip": [{"name": "Friday", "stops": [{"name": "Taberna Alta", "address": "Rua das Flores 71, Lisbon", "time": "13:00", "note": "Lunch, table for four"}]}]}. Put <div data-map="trip"></div> in the page where it should be. Brok draws all of it: the real streets, the walking way between the stops in order with minutes and metres, a switch between the days and the list of stops, so do not write those yourself. Up to 5 days with 8 stops each, full addresses with the city',
};
export const SLIDE_INPUT = {
  type: 'object',
  properties: {
    title: text('The point of the slide, up to 110 characters'),
    text: text('A sentence or two, optional'),
    points: { type: 'array', items: { type: 'string' }, description: 'Up to 7 short points' },
    table: { type: 'object', description: '{head: [..], rows: [[..]], mark: row to stress, the first is 0}' },
    bars: {
      type: 'object',
      description:
        '{labels: [..], values: [numbers], unit: "£" or "%" or a word, mark: bar to stress, the first is 0}',
    },
    quote: text('Words someone really said, title is then their name'),
    picture: text('Name from images'),
    alt: text('What the picture shows'),
    note: text('What to say while presenting'),
    cover: { type: 'boolean', description: 'Big title slide. The first slide is one by itself' },
  },
};
