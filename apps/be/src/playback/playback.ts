import { positionAt, type PlaybackCommand, type PlaybackSnapshot } from '@dzikino/playback-contracts';

export class PlaybackService {
  private readonly state = new Map<string, PlaybackSnapshot>();

  constructor(private readonly now: () => number) {}

  initialise(screeningId: string, itemId: string, duration: number): void {
    if (!Number.isFinite(duration) || duration <= 0) throw new RangeError('Invalid playback duration');
    if (this.state.get(screeningId)) return;
    this.save({ screeningId, itemId, duration, status: 'paused', position: 0, updatedAt: this.now(), version: 0 });
  }

  snapshot(screeningId: string, now = this.now()): PlaybackSnapshot | undefined {
    const snapshot = this.state.get(screeningId);
    if (!snapshot || snapshot.status === 'paused' || positionAt(snapshot, now) < snapshot.duration) return snapshot;

    return this.save({
      ...snapshot,
      status: 'paused',
      position: snapshot.duration,
      updatedAt: snapshot.updatedAt + (snapshot.duration - snapshot.position) * 1000,
      version: snapshot.version + 1,
    });
  }

  command(screeningId: string, command: PlaybackCommand): PlaybackSnapshot | undefined {
    const now = this.now();
    const snapshot = this.snapshot(screeningId, now);
    if (!snapshot) return;

    const currentPosition = positionAt(snapshot, now);
    let status = snapshot.status;
    let position = currentPosition;
    switch (command.type) {
      case 'play':
        if (status === 'playing') return snapshot;
        status = 'playing';
        if (position === snapshot.duration) position = 0;
        break;
      case 'pause':
        if (status === 'paused') return snapshot;
        status = 'paused';
        break;
      case 'seek':
        if (!Number.isFinite(command.position) || command.position < 0 || command.position > snapshot.duration) return;
        position = command.position;
        if (position === snapshot.duration) status = 'paused';
        break;
    }

    return this.save({ ...snapshot, status, position, updatedAt: now, version: snapshot.version + 1 });
  }

  private save(snapshot: PlaybackSnapshot): PlaybackSnapshot {
    this.state.set(snapshot.screeningId, Object.freeze(snapshot));
    return snapshot;
  }
}
