import { useState } from 'react';
import type { Weather } from '@shared/handyCards.ts';
import { agoInWords } from '@/lib/times.ts';
import { useNow } from '@/lib/useNow.ts';
import type { ChatAround } from '../../chat.ts';
import type { CardProps } from '../Card.tsx';
import { FoundFrame } from '../shared/FoundFrame.tsx';
import { ReminderButton } from '../shared/ReminderButton.tsx';
import { useIsNew } from '../shared/useIsNew.ts';
import { WeatherCurve } from './WeatherCurve.tsx';
import { WeatherDays } from './WeatherDays.tsx';
import { dayName, skyAt, todayIn } from './weatherWords.ts';

const SEEN_AFTER_MS = 2000;
const MINUTE_MS = 60_000;

export function WeatherCard({ row, around }: CardProps) {
  const isNew = useIsNew(row.id, row.b.timestampMs, SEEN_AFTER_MS);
  const weather = row.b.message?.weather;
  if (!weather?.days.length) return null;
  return (
    <FoundFrame isNew={isNew}>
      <ShownWeather rowId={row.id} {...{ weather, around }} />
    </FoundFrame>
  );
}

interface ShownWeatherProps {
  rowId: string;
  weather: Weather;
  around: ChatAround;
}

function ShownWeather({ rowId, weather, around }: ShownWeatherProps) {
  const today = todayIn(weather, useNow(MINUTE_MS));
  const [chosen, setChosen] = useState(0);
  const [hour, setHour] = useState(weather.hour);
  const day = weather.days[chosen];
  if (!day) return null;
  const { temperature, sky } = day.hours[hour] ?? { temperature: day.high, sky: day.sky };
  return (
    <div className="max-w-weather">
      <div className="grid grid-cols-weather gap-16">
        <div className="pt-12">
          <p className="m-0 text-weather font-semibold tracking-weather tabular-nums">
            {Math.round(temperature)}°
          </p>
          <p className="m-0 mt-4 text-detail">{`${dayName(day, today)} at ${hour}:00`}</p>
          <p className="m-0 text-detail text-dim">{skyAt(sky, hour)}</p>
        </div>
        <WeatherCurve
          key={chosen}
          hours={day.hours}
          hour={hour}
          onHour={setHour}
          onLeave={() => setHour(weather.hour)}
        />
      </div>
      <WeatherDays days={weather.days} chosen={chosen} today={today} onChoose={setChosen} />
      <div className="mt-8 flex min-h-32 flex-wrap items-center gap-x-12 gap-y-6">
        {weather.reminder && (
          <ReminderButton
            reminder={weather.reminder}
            action="weather-remind"
            input={{ agentId: around.bot.id, id: rowId }}
            tools={around.tools}
            label="Remind me before I leave"
          />
        )}
        <span className="text-detail text-dim">
          {`${weather.place}, from Open-Meteo, ${agoInWords(weather.readAt)}`}
        </span>
      </div>
    </div>
  );
}
