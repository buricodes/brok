import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { GeneralSettings, type GeneralSettingsProps } from './GeneralSettings.tsx';

const UP_TO_DATE = { current: '1.0.0', latest: '1.0.0', available: false, error: null };
let answers: Record<string, object>;
let sent: { address: string; body: unknown }[];

function show(changes: Partial<GeneralSettingsProps> = {}) {
  const props: GeneralSettingsProps = {
    name: 'Sam',
    onNameSaved: vi.fn(() => Promise.resolve()),
    onPreferenceChange: vi.fn(),
    onInterview: vi.fn(),
    onGettingStarted: vi.fn(),
    onUpdateChecked: vi.fn(() => Promise.resolve()),
    onShowUpdate: vi.fn(),
    onProblem: vi.fn(),
    ...changes,
  };
  render(
    <QueryClientProvider client={new QueryClient()}>
      <GeneralSettings {...props} />
    </QueryClientProvider>,
  );
  return props;
}
const nameField = () => screen.getByRole<HTMLInputElement>('textbox', { name: 'Your name' });

beforeEach(() => {
  sent = [];
  answers = {
    '/brok/update': UP_TO_DATE,
    '/brok/update/check': UP_TO_DATE,
    '/brok/app/profile': { name: 'Alex' },
  };
  vi.stubGlobal('fetch', (address: string, options?: { body: string }) => {
    if (options) sent.push({ address, body: JSON.parse(options.body) });
    return Promise.resolve(Response.json(answers[address]));
  });
});
afterEach(() => {
  cleanup();
  localStorage.clear();
  vi.unstubAllGlobals();
});

test('leaving the name field saves the name without spaces around it', async () => {
  const props = show();
  fireEvent.change(nameField(), { target: { value: ' Alex ' } });
  fireEvent.blur(nameField());
  await waitFor(() => expect(nameField().value).toBe('Alex'));
  expect(sent).toEqual([{ address: '/brok/app/profile', body: { firstName: 'Alex' } }]);
  expect(props.onNameSaved).toHaveBeenCalledOnce();
});

test('leaving the name field without a change sends nothing', () => {
  show();
  fireEvent.focus(nameField());
  fireEvent.blur(nameField());
  expect(sent).toEqual([]);
});

test('Return saves once, also when the field is left afterwards', async () => {
  show();
  fireEvent.change(nameField(), { target: { value: 'Alex' } });
  fireEvent.keyDown(nameField(), { key: 'Enter' });
  fireEvent.blur(nameField());
  await waitFor(() => expect(sent).toHaveLength(1));
});

test('a name that could not be saved stays in the field, says why and can be tried again', async () => {
  answers['/brok/app/profile'] = { error: 'The disk is full' };
  const props = show();
  fireEvent.change(nameField(), { target: { value: 'Alex' } });
  fireEvent.blur(nameField());
  await waitFor(() => expect(props.onProblem).toHaveBeenCalledWith('The disk is full'));
  expect(nameField().value).toBe('Alex');
  expect(props.onNameSaved).not.toHaveBeenCalled();
});

test('switches start as the old window had them and keep the choice', () => {
  localStorage.setItem('brok.links', '0');
  const props = show();
  const isOn = (name: string) => screen.getByRole('switch', { name }).getAttribute('aria-checked');
  expect(isOn('Check spelling while typing')).toBe('true');
  expect(isOn('Send with ⌘↵')).toBe('false');
  expect(isOn('Show a preview of links')).toBe('false');
  fireEvent.click(screen.getByRole('switch', { name: 'Send with ⌘↵' }));
  expect(isOn('Send with ⌘↵')).toBe('true');
  expect(localStorage.getItem('brok.cmdEnter')).toBe('1');
  expect(props.onPreferenceChange).toHaveBeenCalledOnce();
});

test('Start and Open do what they say', () => {
  const props = show();
  fireEvent.click(screen.getByRole('button', { name: 'Start' }));
  fireEvent.click(screen.getByRole('button', { name: 'Open' }));
  expect(props.onInterview).toHaveBeenCalledOnce();
  expect(props.onGettingStarted).toHaveBeenCalledOnce();
});

test('looks for an update and then offers it', async () => {
  const props = show();
  await screen.findByText('You have the latest version');
  answers['/brok/update'] = { ...UP_TO_DATE, latest: '1.1.0', available: true };
  fireEvent.click(screen.getByRole('button', { name: 'Check for updates' }));
  fireEvent.click(await screen.findByRole('button', { name: 'Update' }));
  expect(screen.getByText('Version 1.1.0 is ready to install')).toBeTruthy();
  expect(props.onUpdateChecked).toHaveBeenCalledOnce();
  expect(props.onShowUpdate).toHaveBeenCalledOnce();
});

test('a failed look for updates says why and can be tried again', async () => {
  answers['/brok/update/check'] = { error: 'No internet' };
  const props = show();
  await screen.findByText('Brok 1.0.0');
  fireEvent.click(screen.getByRole('button', { name: 'Check for updates' }));
  await waitFor(() => expect(props.onProblem).toHaveBeenCalledWith('No internet'));
  await waitFor(() =>
    expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Check for updates' }).disabled).toBe(false),
  );
});
