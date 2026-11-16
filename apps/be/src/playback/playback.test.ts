import { expect, test } from 'vitest';
import { PlaybackService } from './playback.js';

test('playback advances while playing and holds its position while paused', () => {
  let now = 1000;
  const playback = new PlaybackService(() => now);
  playback.initialise('screening', 'item', 30);
  expect(playback.command('screening', { type: 'play' })).toMatchObject({
    status: 'playing', position: 0, version: 1, updatedAt: 1000,
  });

  now = 3250;
  expect(playback.command('screening', { type: 'pause' })).toMatchObject({
    status: 'paused', position: 2.25, version: 2, updatedAt: 3250,
  });
  now = 5000;
  expect(playback.snapshot('screening')?.position).toBe(2.25);
});

test('natural playback completion settles at the end and play restarts the item', () => {
  let now = 1000;
  const playback = new PlaybackService(() => now);
  playback.initialise('screening', 'item', 30);
  playback.command('screening', { type: 'seek', position: 28 });
  playback.command('screening', { type: 'play' });
  now = 4000;

  expect(playback.snapshot('screening')).toMatchObject({
    status: 'paused', position: 30, updatedAt: 3000, version: 3,
  });
  expect(playback.snapshot('screening')?.version).toBe(3);
  expect(playback.command('screening', { type: 'play' })).toMatchObject({
    status: 'playing', position: 0, version: 4,
  });
});

test('rejects invalid seeks and keeps screenings isolated', () => {
  const playback = new PlaybackService(() => 1000);
  playback.initialise('first', 'item-a', 30);
  playback.initialise('second', 'item-b', 20);
  const initial = playback.snapshot('first');

  for (const position of [-1, 31, NaN, Infinity]) {
    expect(playback.command('first', { type: 'seek', position })).toBeUndefined();
  }
  expect(playback.command('missing', { type: 'play' })).toBeUndefined();
  expect(playback.snapshot('first')).toEqual(initial);
  playback.command('first', { type: 'seek', position: 9 });
  expect(playback.snapshot('second')).toMatchObject({ itemId: 'item-b', position: 0, version: 0 });
});

test('prevents a caller from changing the authoritative position through a published snapshot', () => {
  const playback = new PlaybackService(() => 1000);
  playback.initialise('screening', 'item', 30);
  const snapshot = playback.command('screening', { type: 'seek', position: 5 });

  if (!snapshot) throw new Error('Expected a playback snapshot');
  Reflect.set(snapshot, 'position', 20);
  expect(playback.snapshot('screening')).toMatchObject({ position: 5, version: 1 });
});
