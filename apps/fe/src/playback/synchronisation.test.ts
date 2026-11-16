import { afterEach, expect, test, vi } from 'vitest';
import type { ClientMessage, PlaybackSnapshot } from '@dzikino/playback-contracts';
import type { PlaybackAdapter } from './adapter';
import { synchronise } from './synchronisation';
import type { ConnectPlayback, TransportEvent } from './transport';

function setup() {
  vi.useFakeTimers();
  let time = 0;
  let receive: (event: TransportEvent) => void = () => {};
  const sent: ClientMessage[] = [];
  const video: PlaybackAdapter = {
    ready: true,
    canSeek: true,
    paused: true,
    seeking: false,
    position: 0,
    rate: 1,
    play: async () => {
      Object.assign(video, { paused: false });
      return 'playing';
    },
    pause: () => { Object.assign(video, { paused: true }); },
    seek: position => { Object.assign(video, { position }); },
    setRate: rate => { Object.assign(video, { rate }); },
    subscribe: () => () => {},
  };
  const connect: ConnectPlayback = listener => {
    receive = listener;
    return { send: message => { sent.push(message); }, close: () => {} };
  };
  const controls = synchronise(video, connect, () => {}, () => time);
  receive({ type: 'connected' });

  function snapshot(overrides: Partial<PlaybackSnapshot>) {
    receive({
      type: 'snapshot',
      snapshot: {
        screeningId: 'screening', itemId: 'item', status: 'paused', position: 0,
        duration: 30, updatedAt: 10000, version: 1, ...overrides,
      },
    });
  }

  return { video, sent, snapshot, receive, controls, setTime: (value: number) => { time = value; } };
}

afterEach(() => {
  vi.clearAllTimers();
  vi.useRealTimers();
});

test('rejects stale snapshots without moving the local player back', () => {
  const { video, snapshot } = setup();
  snapshot({ position: 9, version: 2 });
  snapshot({ position: 2, version: 1 });
  expect(video.position).toBe(9);
});

test('accounts for elapsed server time using the midpoint of the clock round trip', () => {
  const { video, sent, snapshot, receive, setTime } = setup();
  expect(sent[0]).toMatchObject({ type: 'ping' });
  if (sent[0].type !== 'ping') throw new Error('Expected clock probe');
  setTime(200);
  receive({ type: 'pong', id: sent[0].id, serverTime: 10100 });

  setTime(1200);
  snapshot({ status: 'playing', position: 5, updatedAt: 10500 });
  expect(video.position).toBeCloseTo(5.7);
  expect(video.paused).toBe(false);
});

test('adjusts moderate drift, seeks on large drift, and restores normal playback rate', async () => {
  const { video, sent, snapshot, receive } = setup();
  if (sent[0].type !== 'ping') throw new Error('Expected clock probe');
  receive({ type: 'pong', id: sent[0].id, serverTime: 10000 });
  snapshot({ status: 'playing', position: 5 });

  Object.assign(video, { position: 4.7 });
  await vi.advanceTimersByTimeAsync(250);
  expect(video.position).toBe(4.7);
  expect(video.rate).toBeGreaterThan(1);

  Object.assign(video, { position: 2 });
  await vi.advanceTimersByTimeAsync(250);
  expect(video.position).toBe(5);
  expect(video.rate).toBe(1);
});

test('resumes a stalled player at the current position when a delayed correction runs', async () => {
  const { video, sent, snapshot, receive, setTime } = setup();
  const probe = sent[0];
  if (probe.type !== 'ping') throw new Error('Expected clock probe');
  receive({ type: 'pong', id: probe.id, serverTime: 10000 });
  snapshot({ status: 'playing', position: 5 });
  await Promise.resolve();

  video.pause();
  setTime(3000);
  expect(video.position).toBe(5);
  await vi.advanceTimersByTimeAsync(250);

  expect(video.position).toBe(8);
  expect(video.paused).toBe(false);
  expect(video.rate).toBe(1);
});

test('waits for a user gesture after autoplay is blocked and then joins the current position', async () => {
  const { video, sent, snapshot, receive, controls, setTime } = setup();
  const originalPlay = video.play;
  video.play = vi.fn()
    .mockResolvedValueOnce('blocked')
    .mockImplementation(originalPlay);

  if (sent[0].type !== 'ping') throw new Error('Expected clock probe');
  receive({ type: 'pong', id: sent[0].id, serverTime: 10000 });
  snapshot({ status: 'playing', position: 5 });
  await Promise.resolve();

  setTime(4000);
  await vi.advanceTimersByTimeAsync(250);
  expect(video.position).toBe(5);
  expect(video.paused).toBe(true);
  controls.enablePlayback();
  expect(video.position).toBe(9);
  expect(video.paused).toBe(false);
});

test('seeks backward from the end of media without waiting for future frame data', () => {
  const { video, snapshot } = setup();
  snapshot({ position: 30 });
  Object.assign(video, { ready: false });
  snapshot({ position: 2, version: 2 });
  expect(video.position).toBe(2);
});

test('starts shared playback when the first clock reply arrives after the next probe', async () => {
  const { video, sent, snapshot, receive, setTime } = setup();
  const firstProbe = sent[0];
  if (firstProbe.type !== 'ping') throw new Error('Expected clock probe');
  snapshot({ status: 'playing', position: 5 });

  setTime(2000);
  await vi.advanceTimersByTimeAsync(2000);
  expect(sent[1]).toMatchObject({ type: 'ping' });

  setTime(2100);
  receive({ type: 'pong', id: firstProbe.id, serverTime: 11050 });
  expect(video.position).toBeCloseTo(7.1);
  expect(video.paused).toBe(false);
});

test('keeps the same correction rate while drift shrinks, then restores normal speed', async () => {
  const { video, sent, snapshot, receive } = setup();
  const firstProbe = sent[0];
  if (firstProbe.type !== 'ping') throw new Error('Expected clock probe');
  receive({ type: 'pong', id: firstProbe.id, serverTime: 10000 });
  snapshot({ status: 'playing', position: 5 });

  Object.assign(video, { position: 5.35 });
  await vi.advanceTimersByTimeAsync(250);
  const correctionRate = video.rate;
  expect(correctionRate).toBeLessThan(1);

  Object.assign(video, { position: 5.22 });
  await vi.advanceTimersByTimeAsync(250);
  expect(video.rate).toBe(correctionRate);

  Object.assign(video, { position: 5.04 });
  await vi.advanceTimersByTimeAsync(250);
  expect(video.rate).toBe(1);
});
