import http from 'node:http';

export const PIECE = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
  'base64',
);
const SPOTS = [
  ['Station', { lat: '38.7069', lon: '-9.1442' }],
  ['Rua das Flores 71', { lat: '38.7099', lon: '-9.1431' }],
  ['Old Corner', { lat: '38.7139', lon: '-9.1450' }],
  ['Porto', { lat: '41.1496', lon: '-8.6109' }],
];
const DAYS = Array.from({ length: 7 }, (_, day) => `2027-01-0${day + 1}`);
const HOURS = Array.from({ length: 168 }, (_, hour) => hour % 24);

const forecast = () => ({
  utc_offset_seconds: 3600,
  hourly: {
    temperature_2m: HOURS.map(hour => 10 + hour / 4),
    precipitation: HOURS.map(hour => (hour >= 20 && hour < 23 ? 1.2 : 0)),
    weather_code: HOURS.map(hour => (hour >= 20 && hour < 23 ? 61 : 1)),
  },
  daily: {
    time: DAYS,
    temperature_2m_max: DAYS.map(() => 15.6),
    temperature_2m_min: DAYS.map(() => 9.6),
    weather_code: DAYS.map(() => 61),
  },
});

function answerFor(host, url) {
  if (host === 'nominatim.openstreetmap.org') {
    const words = url.searchParams.get('q');
    return SPOTS.filter(([name]) => words.includes(name)).map(([, spot]) => spot);
  }
  if (host === 'routing.openstreetmap.de') {
    const coordinates = url.pathname
      .split('/')
      .at(-1)
      .split(';')
      .map(pair => pair.split(',').map(Number));
    return { routes: [{ distance: 503, duration: 372, geometry: { coordinates } }] };
  }
  if (host === 'geocoding-api.open-meteo.com') {
    const isKnown = url.searchParams.get('name') === 'Lisbon';
    return isKnown ? { results: [{ name: 'Lisbon', latitude: 38.7, longitude: -9.1 }] } : {};
  }
  return host === 'api.open-meteo.com' ? forecast() : null;
}

export async function startFakeMaps(port) {
  const server = http.createServer((request, response) => {
    const [, host, ...rest] = request.url.split('/');
    const url = new URL(`http://maps/${rest.join('/')}`);
    maps.asked.push({ host, path: url.pathname, agent: request.headers['user-agent'] });
    if (maps.isAway) return response.writeHead(503).end();
    if (host === 'tile.openstreetmap.org')
      return response.writeHead(200, { 'content-type': 'image/png' }).end(PIECE);
    const answer = answerFor(host, url);
    return answer ? response.end(JSON.stringify(answer)) : response.writeHead(404).end();
  });
  const maps = {
    asked: [],
    isAway: false,
    settings: { BROK_MAPS: `http://127.0.0.1:${port}` },
    asksOf: host => maps.asked.filter(each => each.host === host),
    stop: () => {
      server.closeAllConnections();
      server.close();
    },
  };
  await new Promise(resolve => server.listen(port, '127.0.0.1', resolve));
  return maps;
}
