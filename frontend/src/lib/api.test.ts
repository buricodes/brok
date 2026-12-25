import { afterEach, expect, test, vi } from 'vitest';
import { z } from 'zod';
import { callBrok, getFromBrok } from './api.ts';

const nameSchema = z.object({ name: z.string() });
const answerWith = (body: string, status = 200) => {
  const fetchStandIn = vi.fn(() => Promise.resolve(new Response(body, { status })));
  vi.stubGlobal('fetch', fetchStandIn);
  return fetchStandIn;
};
afterEach(() => vi.unstubAllGlobals());

test('sends the input as JSON and returns the checked answer', async () => {
  const sent = answerWith('{"name":"Sam"}');
  await expect(callBrok('profile', { firstName: 'Sam' }, nameSchema)).resolves.toEqual({ name: 'Sam' });
  expect(sent).toHaveBeenCalledWith('/brok/app/profile', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: '{"firstName":"Sam"}',
  });
});

test('an answer with an error fails with its words, also when the status is fine', async () => {
  answerWith('{"error":"No such Bot","name":"Sam"}');
  await expect(callBrok('profile', {}, nameSchema)).rejects.toThrow('No such Bot');
});

test('a failure without words, or an answer that is not JSON, still says something', async () => {
  answerWith('<html>', 500);
  await expect(callBrok('profile', {}, nameSchema)).rejects.toThrow('Something went wrong');
});

test('an answer of the wrong shape is refused', async () => {
  answerWith('{"name":7}');
  await expect(callBrok('profile', {}, nameSchema)).rejects.toThrow();
});

test('reads an address and checks its answer the same way', async () => {
  answerWith('{"name":"Sam"}');
  await expect(getFromBrok('/brok/update', nameSchema)).resolves.toEqual({ name: 'Sam' });
  answerWith('{"name":"Sam","error":"No internet"}');
  await expect(getFromBrok('/brok/update', nameSchema)).rejects.toThrow('No internet');
});
