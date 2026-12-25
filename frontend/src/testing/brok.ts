import { vi } from 'vitest';

type Answers = Record<string, unknown>;

export function standInBrok(answers: Answers) {
  const asked = vi.fn();
  const fetchAnswer = async (address: string, { body, method }: RequestInit = {}) => {
    const action = address.replace('/brok/app/', '');
    asked(action, typeof body === 'string' ? JSON.parse(body) : method);
    const answer = answers[action] ?? { ok: true };
    return answer instanceof Error
      ? Response.json({ error: answer.message }, { status: 500 })
      : Response.json(answer);
  };
  vi.stubGlobal('fetch', fetchAnswer);
  return asked;
}
