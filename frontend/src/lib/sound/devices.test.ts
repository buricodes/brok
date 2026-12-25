import { afterEach, expect, test, vi } from 'vitest';
import { device, standInSound } from '@/testing/standInSound.ts';
import { currentDevices } from './devices.ts';
import { openMicrophone } from './microphone.ts';
import { recordMeeting } from './recordMeeting.ts';
import { StandInContext, StandInSocket } from '@/testing/standInSound.ts';

const DEVICES = [
  device('audioinput', 'Default - Desk mic (Bluetooth)', 'default', 'g1'),
  device('audioinput', 'Desk mic (Bluetooth)', 'desk', 'g1'),
  device('audioinput', 'Camera', 'camera'),
  device('audioinput', 'Camera', 'camera2'),
  device('audiooutput', '', 'speaker'),
];
const CHOICES = { speaker: null, follow: true, quiet: true, writes: true, talks: true, mac: true };
const choose = (mic: object | null, more = {}) =>
  vi.stubGlobal('fetch', () => Promise.resolve(Response.json({ ...CHOICES, mic, ...more })));

afterEach(() => {
  recordMeeting(null, 'window');
  vi.unstubAllGlobals();
});

test('names devices plainly and knows the usual one', async () => {
  standInSound(DEVICES);
  choose(null);
  const { mic, speaker, now } = await currentDevices();
  expect(mic?.id).toBe('desk');
  expect(speaker?.name).toBe('Speaker 1');
  expect(now.mic.real.map(({ name, hint }) => [name, hint])).toEqual([
    ['Desk mic', 'bluetooth'],
    ['Camera', ''],
    ['Camera 2', ''],
  ]);
});

test('opens the chosen microphone, and follows the Mac when it moved on', async () => {
  const { getUserMedia } = standInSound(DEVICES);
  choose({ name: 'Camera 2', usual: 'Desk mic' });
  await openMicrophone();
  expect(getUserMedia).toHaveBeenLastCalledWith({
    audio: expect.objectContaining({ deviceId: { exact: 'camera2' }, noiseSuppression: true }) as object,
  });
  choose({ name: 'Camera 2', usual: 'Camera' });
  await openMicrophone();
  expect(getUserMedia.mock.lastCall?.[0]).not.toHaveProperty('audio.deviceId');
});

test('says in plain words why a microphone does not open', async () => {
  const { getUserMedia } = standInSound(DEVICES);
  choose(null);
  getUserMedia.mockRejectedValue(Object.assign(new Error('no'), { name: 'NotAllowedError' }));
  await expect(openMicrophone()).rejects.toMatchObject({ code: 'blocked' });
});

test('records a meeting only where it is hosted, sends what waited and stops', async () => {
  standInSound(DEVICES);
  choose(null);
  const meeting = { id: 'm1', host: 'window', mic: true };
  recordMeeting({ ...meeting, host: 'notch' }, 'window');
  expect(StandInContext.all).toHaveLength(0);
  recordMeeting(meeting, 'window');
  await vi.waitFor(() => expect(StandInSocket.all).toHaveLength(1));
  const [context] = StandInContext.all;
  const [socket] = StandInSocket.all;
  context?.hear([0.5]);
  socket?.open();
  expect(socket?.sent).toHaveLength(1);
  recordMeeting({ ...meeting, mic: false }, 'window');
  expect(context?.gains[0]?.gain.value).toBe(0);
  recordMeeting({ ...meeting, paused: true }, 'window');
  context?.hear([0.5]);
  expect(socket?.sent).toHaveLength(1);
  recordMeeting(null, 'window');
  expect(context?.isClosed).toBe(true);
});

test('leaves a meeting alone once another recorder took it over', async () => {
  standInSound(DEVICES);
  choose(null);
  const meeting = { id: 'm2', host: 'window', mic: true };
  recordMeeting(meeting, 'window');
  await vi.waitFor(() => expect(StandInSocket.all).toHaveLength(1));
  StandInSocket.all[0]?.close(4000);
  recordMeeting(meeting, 'window');
  expect(StandInContext.all).toHaveLength(1);
  recordMeeting({ ...meeting, recorder: false }, 'window');
  await vi.waitFor(() => expect(StandInSocket.all).toHaveLength(2));
});
