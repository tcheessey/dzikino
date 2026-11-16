import type { PlaybackDescriptor } from '@dzikino/playback-contracts';

export type PlayerEvent = 'ready' | 'buffering' | 'playing' | 'paused' | 'seeking' | 'ended' | 'error';

type PlayResult = 'playing' | 'blocked' | 'interrupted' | 'failed';

export interface PlaybackAdapter {
  readonly ready: boolean;
  readonly canSeek: boolean;
  readonly paused: boolean;
  readonly seeking: boolean;
  readonly position: number;
  readonly rate: number;
  play(): Promise<PlayResult>;
  pause(): void;
  seek(position: number): void;
  setRate(rate: number): void;
  subscribe(listener: (event: PlayerEvent) => void): () => void;
}

const videoEvents: Record<string, PlayerEvent> = {
  canplay: 'ready',
  waiting: 'buffering',
  playing: 'playing',
  pause: 'paused',
  seeking: 'seeking',
  ended: 'ended',
  error: 'error',
};

export class NativeVideoAdapter implements PlaybackAdapter {
  constructor(private readonly video: HTMLVideoElement, descriptor: PlaybackDescriptor) {
    video.src = descriptor.url;
  }

  get ready() { return this.video.readyState >= HTMLMediaElement.HAVE_FUTURE_DATA; }
  get canSeek() { return this.video.readyState >= HTMLMediaElement.HAVE_METADATA; }
  get paused() { return this.video.paused; }
  get seeking() { return this.video.seeking; }
  get position() { return this.video.currentTime; }
  get rate() { return this.video.playbackRate; }

  async play(): Promise<PlayResult> {
    try {
      await this.video.play();
      return 'playing';
    } catch (error) {
      if (error instanceof DOMException) {
        if (error.name === 'NotAllowedError') return 'blocked';
        if (error.name === 'AbortError') return 'interrupted';
      }
      return 'failed';
    }
  }

  pause() { this.video.pause(); }
  seek(position: number) { this.video.currentTime = position; }
  setRate(rate: number) { this.video.playbackRate = rate; }

  subscribe(listener: (event: PlayerEvent) => void) {
    const onEvent = (event: Event) => listener(videoEvents[event.type]);
    for (const event of Object.keys(videoEvents)) this.video.addEventListener(event, onEvent);
    return () => {
      for (const event of Object.keys(videoEvents)) this.video.removeEventListener(event, onEvent);
    };
  }

  dispose() {
    this.video.pause();
    this.video.removeAttribute('src');
    this.video.load();
  }
}
