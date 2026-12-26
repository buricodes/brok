import { z } from 'zod';

export interface Spot {
  lat: number;
  lng: number;
}
export interface Walk {
  minutes: number;
  metres: number;
  path: Spot[];
}
export interface Place {
  name: string;
  address: string;
  kind?: string;
  rating?: number;
  about?: string;
  phone?: string;
  link?: string;
  picture?: string;
  times: string[];
  spot?: Spot;
  walk?: Walk;
}
export interface PlacesFound {
  from?: { name: string; spot: Spot };
  people?: number;
  list: Place[];
}

export type Sky = 'sun' | 'cloud' | 'fog' | 'rain' | 'snow' | 'storm';
export interface WeatherHour {
  temperature: number;
  rain: number;
  sky: Sky;
}
export interface WeatherDay {
  date: string;
  high: number;
  low: number;
  sky: Sky;
  hours: WeatherHour[];
}
export interface Reminder {
  at: string;
  text: string;
  routine?: string;
}
export interface Weather {
  place: string;
  hour: number;
  readAt: number;
  offset: number;
  days: WeatherDay[];
  reminder?: Reminder;
}

export interface PlanItem {
  words: string;
  title: string;
  time?: string;
  detail?: string;
  address?: string;
  spot?: Spot;
  phone?: string;
  link?: string;
  picture?: string;
  start?: string;
  end?: string;
  follow?: string;
  isInCalendar?: boolean;
  reminder?: Reminder;
}
export interface Plan {
  text: string;
  list: PlanItem[];
}

const oneCard = { agentId: z.string(), id: z.string() };
const place = z.number().int().min(0);
export const handyReminderSchema = z.object({ ...oneCard, isWanted: z.boolean() });
export const planItemSchema = z.object({ ...oneCard, place });
export const planReminderSchema = z.object({ ...oneCard, place, isWanted: z.boolean() });
export const callNumberSchema = z.object({ phone: z.string(), isMessage: z.boolean().optional() });
