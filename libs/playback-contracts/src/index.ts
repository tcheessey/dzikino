export type PlaybackDescriptor = {
  type: 'http';
  url: string;
  format: 'mp4';
};

export type PlaybackCommand =
  | { type: 'play' }
  | { type: 'pause' }
  | { type: 'seek'; position: number };

export type PlaybackSnapshot = Readonly<{
  screeningId: string;
  itemId: string;
  duration: number;
  status: 'playing' | 'paused';
  position: number;
  updatedAt: number;
  version: number;
}>;

export function positionAt(snapshot: PlaybackSnapshot, serverTime: number): number {
  const elapsed = snapshot.status === 'playing'
    ? Math.max(0, serverTime - snapshot.updatedAt) / 1000
    : 0;
  return Math.min(snapshot.duration, snapshot.position + elapsed);
}

export type ClientMessage =
  | { type: 'command'; command: PlaybackCommand }
  | { type: 'ping'; id: number };

export type ServerMessage =
  | { type: 'snapshot'; snapshot: PlaybackSnapshot }
  | { type: 'pong'; id: number; serverTime: number }
  | { type: 'rejected' };

export function readJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

function isSequence(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0;
}

export function isPlaybackDescriptor(value: unknown): value is PlaybackDescriptor {
  if (!isRecord(value) || value.type !== 'http' || value.format !== 'mp4' ||
      typeof value.url !== 'string' || value.url.trim() === '') return false;

  try {
    const { protocol } = new URL(value.url, 'http://localhost');
    return protocol === 'http:' || protocol === 'https:';
  } catch {
    return false;
  }
}

export function isClientMessage(value: unknown): value is ClientMessage {
  if (!isRecord(value)) return false;
  if (value.type === 'ping') return isSequence(value.id);
  if (value.type !== 'command' || !isRecord(value.command)) return false;

  const command = value.command;
  return command.type === 'play' || command.type === 'pause' ||
    (command.type === 'seek' && isFiniteNumber(command.position) && command.position >= 0);
}

function isSnapshot(value: unknown): value is PlaybackSnapshot {
  return isRecord(value) && typeof value.screeningId === 'string' && typeof value.itemId === 'string' &&
    (value.status === 'playing' || value.status === 'paused') &&
    isFiniteNumber(value.duration) && value.duration > 0 &&
    isFiniteNumber(value.position) && value.position >= 0 && value.position <= value.duration &&
    isFiniteNumber(value.updatedAt) && isSequence(value.version);
}

export function isServerMessage(value: unknown): value is ServerMessage {
  if (!isRecord(value)) return false;
  switch (value.type) {
    case 'snapshot': return isSnapshot(value.snapshot);
    case 'pong': return isSequence(value.id) && isFiniteNumber(value.serverTime);
    case 'rejected': return true;
    default: return false;
  }
}
