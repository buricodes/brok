import type { Sky, Weather, WeatherDay } from '../../../../shared/handyCards.ts';
import * as Transcript from '../../lib/transcript.ts';
import { readMaps } from './askMaps.ts';
import { reminderIn, short } from './given.ts';

const DAYS = 7;
const HOURS = 24;
const LAST_HOUR = 23;
const LONGEST_PLACE = 80;

interface FoundTown {
  name: string;
  latitude: number;
  longitude: number;
}
interface Forecast {
  utc_offset_seconds: number;
  hourly: { temperature_2m: number[]; precipitation: number[]; weather_code: number[] };
  daily: {
    time: string[];
    temperature_2m_max: number[];
    temperature_2m_min: number[];
    weather_code: number[];
  };
}
export interface WeatherRequest {
  place?: unknown;
  hour?: unknown;
  fahrenheit?: unknown;
  remind?: unknown;
}

export function skyOf(code = 0): Sky {
  if (code >= 95) return 'storm';
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) return 'snow';
  if (code >= 51) return 'rain';
  if (code >= 45) return 'fog';
  return code >= 2 ? 'cloud' : 'sun';
}

async function findTown(place: string) {
  for (const name of [place, place.split(',')[0]!.trim()]) {
    const query = new URLSearchParams({ name, count: '1', language: 'en' });
    const { results } = await readMaps<{ results?: FoundTown[] }>(
      'geocoding-api.open-meteo.com',
      `/v1/search?${query}`,
    );
    if (results?.[0]) return results[0];
  }
  throw new Error(`No town called ${place} was found. Give only the name of the town.`);
}

function readForecast({ latitude, longitude }: FoundTown, isFahrenheit: boolean) {
  const query = new URLSearchParams({
    latitude: String(latitude),
    longitude: String(longitude),
    hourly: 'temperature_2m,precipitation,weather_code',
    daily: 'temperature_2m_max,temperature_2m_min,weather_code',
    timezone: 'auto',
    forecast_days: String(DAYS),
    ...(isFahrenheit && { temperature_unit: 'fahrenheit' }),
  });
  return readMaps<Forecast>('api.open-meteo.com', `/v1/forecast?${query}`);
}

function daysOf({ daily, hourly }: Forecast): WeatherDay[] {
  return daily.time.map((date, day) => ({
    date,
    high: Math.round(daily.temperature_2m_max[day]!),
    low: Math.round(daily.temperature_2m_min[day]!),
    sky: skyOf(daily.weather_code[day]),
    hours: Array.from({ length: HOURS }, (_, hour) => ({
      temperature: hourly.temperature_2m[day * HOURS + hour] ?? daily.temperature_2m_min[day]!,
      rain: hourly.precipitation[day * HOURS + hour] ?? 0,
      sky: skyOf(hourly.weather_code[day * HOURS + hour]),
    })),
  }));
}

function hourIn(given: unknown, { utc_offset_seconds: offset }: Forecast) {
  const hour = Number(given);
  if (given !== undefined && Number.isInteger(hour) && hour >= 0 && hour <= LAST_HOUR) return hour;
  return new Date(Date.now() + offset * 1000).getUTCHours();
}

const inWords = ({ date, high, low, sky, hours }: WeatherDay) => {
  const wet = hours.flatMap(({ rain }, hour) => (rain > 0 ? hour : []));
  const rain = wet.length ? `, wet between ${wet[0]}:00 and ${wet.at(-1)! + 1}:00` : '';
  return `${date}: ${sky}, ${low} to ${high} degrees${rain}`;
};

export async function showWeather(agentId: string, request: WeatherRequest) {
  const wanted = short(request.place, LONGEST_PLACE);
  if (!wanted) throw new Error('Say which town.');
  const town = await findTown(wanted);
  const forecast = await readForecast(town, request.fahrenheit === true);
  const reminder = reminderIn(request.remind);
  const weather: Weather = {
    place: town.name,
    hour: hourIn(request.hour, forecast),
    readAt: Date.now(),
    offset: forecast.utc_offset_seconds,
    days: daysOf(forecast),
    ...(reminder && { reminder }),
  };
  Transcript.append(agentId, { kind: 'send-message', message: { type: 'weather-card', weather } });
  return `The weather in ${town.name} is in this chat as a card. Answer the question itself in one short sentence and do not list the days.\n${weather.days.map(inWords).join('\n')}`;
}
