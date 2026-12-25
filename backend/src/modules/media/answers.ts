const PROBLEM_MAX = 300;
const USUAL_PAUSE = 4000;
const LONGEST_WAIT = 12 * 60_000;

const pause = (ms: number) => new Promise<void>(resolve => setTimeout(resolve, ms));

function problemIn(text: string) {
  try {
    const answer = JSON.parse(text);
    return answer.error?.message || answer.detail || answer.message || answer.error;
  } catch {
    return text;
  }
}

export async function checked(response: Response, who: string) {
  if (response.ok) return response;
  const text = await response.text().catch(() => '');
  throw new Error(`${who}: ${String(problemIn(text) || response.status).slice(0, PROBLEM_MAX)}`);
}

export const jsonOf = async <Answer>(response: Response, who: string) =>
  (await checked(response, who)).json() as Promise<Answer>;

export async function download(address: string, headers: Record<string, string> = {}) {
  const response = await fetch(address, { headers, redirect: 'follow' });
  return Buffer.from(await (await checked(response, 'Download')).arrayBuffer());
}

export const postJson = (address: string, headers: Record<string, string>, body: object) =>
  fetch(address, {
    method: 'POST',
    headers: { ...headers, 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });

export async function untilReady<Found>(
  look: () => Promise<Found | null>,
  { who, every = USUAL_PAUSE }: { who: string; every?: number },
): Promise<Found> {
  const end = Date.now() + LONGEST_WAIT;
  for (;;) {
    const found = await look();
    if (found) return found;
    if (Date.now() > end) throw new Error(`${who} took too long. Try again later.`);
    await pause(every);
  }
}

const ENDINGS: [RegExp, string][] = [
  [/png/, 'png'],
  [/jpe?g/, 'jpg'],
  [/webp/, 'webp'],
  [/mp4/, 'mp4'],
  [/webm/, 'webm'],
];
export const endingOf = (mime: string, otherwise: string) =>
  ENDINGS.find(([known]) => known.test(mime))?.[1] ?? otherwise;
