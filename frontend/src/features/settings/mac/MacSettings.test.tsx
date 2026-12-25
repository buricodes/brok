import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import type { Computer } from '@shared/computer.ts';
import { MacSettings } from './MacSettings.tsx';

let computer: Computer;
let permissions: Record<string, string>;
let refusal: string;
let sent: { address: string; body: Record<string, unknown> }[];

function answerTo(address: string, body: Record<string, unknown>) {
  if (address === '/brok/status') return computer;
  if (address === '/brok/permissions') return permissions;
  if (address === '/brok/app/prefs' && !Object.keys(body).length)
    return { rightClick: true, dayTracking: false };
  sent.push({ address, body });
  if (refusal) return { error: refusal };
  if (address === '/brok/app/prefs') return { rightClick: true, dayTracking: false, ...body };
  if (address !== '/brok/config') return { ok: true };
  const { machine, maxParallel, useChrome, mac } = computer;
  return {
    machine,
    maxParallel,
    useChrome,
    mac,
    ...('useChrome' in body ? { useChrome: body.useChrome } : {}),
  };
}

function show() {
  const props = { onPermissionsUnknown: vi.fn(), onSaid: vi.fn() };
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MacSettings {...props} />
    </QueryClientProvider>,
  );
  return props;
}

beforeEach(() => {
  computer = {
    machine: { chip: 'Apple M9', cores: 10, memGB: 24, suggestedParallel: 5 },
    maxParallel: 4,
    useChrome: false,
    mac: { speed: 'normal', rules: '' },
    box: {
      enabled: true,
      dockerRunning: true,
      imageReady: false,
      build: 'idle',
      budget: { freeDisk: 100, auto: 2, picked: false, max: 2 },
    },
  };
  permissions = { accessibility: 'granted', microphone: 'not-determined' };
  refusal = '';
  sent = [];
  vi.stubGlobal('fetch', (address: string, options?: { body: string }) =>
    Promise.resolve(Response.json(answerTo(address, options ? JSON.parse(options.body) : {}))),
  );
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

test('each permission says what it needs, and only the pressed one is asked for', async () => {
  show();
  expect(await screen.findAllByText('Allowed')).toHaveLength(1);
  screen.getByRole('button', { name: 'Open settings for Contacts' });
  fireEvent.click(screen.getByRole('button', { name: 'Allow Microphone' }));
  expect(sent).toEqual([{ address: '/brok/permissions/open', body: { kind: 'microphone' } }]);
});

test('without the notch app the reason is shown and nothing about using the Mac', async () => {
  permissions = { error: 'The notch is not open' };
  const { onPermissionsUnknown } = show();
  await screen.findByText('The notch is not open');
  expect(screen.queryByText('When Brok uses your Mac')).toBeNull();
  await waitFor(() => expect(onPermissionsUnknown).toHaveBeenCalledWith('The notch is not open'));
});

test('too many Bots at once gets a warning, and is saved when let go', async () => {
  show();
  const slider = await screen.findByRole('slider', { name: 'Bots at the same time' });
  fireEvent.input(slider, { target: { value: '9' } });
  await screen.findByText('More than 5 may make this computer hot and slow');
  expect(sent).toEqual([]);
  slider.dispatchEvent(new Event('change'));
  expect(sent).toEqual([{ address: '/brok/config', body: { maxParallel: 9 } }]);
});

test('Chrome is only on once Brok has said so', async () => {
  const { onSaid } = show();
  const chrome = await screen.findByRole('switch', { name: 'Let Bots use my Chrome' });
  refusal = 'Not today';
  fireEvent.click(chrome);
  await waitFor(() => expect(onSaid).toHaveBeenCalledWith('Not today'));
  expect(chrome.getAttribute('aria-checked')).toBe('false');
  refusal = '';
  fireEvent.click(chrome);
  await waitFor(() => expect(chrome.getAttribute('aria-checked')).toBe('true'));
});

test('rules for using the Mac are saved when the field is left', async () => {
  const { onSaid } = show();
  const rules = await screen.findByRole('textbox', { name: 'Your rules' });
  fireEvent.change(rules, { target: { value: 'Never open Mail' } });
  fireEvent.blur(rules);
  await waitFor(() => expect(onSaid).toHaveBeenCalledWith('Rules saved'));
  expect(sent).toEqual([{ address: '/brok/config', body: { macRules: 'Never open Mail' } }]);
});
