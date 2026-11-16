import { performance } from 'node:perf_hooks';
import { Module } from '@nestjs/common';
import { HttpAdapterHost } from '@nestjs/core';
import { PlaybackSocket } from './playback-socket.js';
import { PlaybackController } from './playback.controller.js';
import { PlaybackService } from './playback.js';
import { predefinedScreening } from './predefined-screening.js';

@Module({
  controllers: [PlaybackController],
  providers: [
    {
      provide: PlaybackSocket,
      inject: [HttpAdapterHost],
      useFactory: (host: HttpAdapterHost) => {
        const now = () => performance.timeOrigin + performance.now();
        const playback = new PlaybackService(now);
        const { id, itemId, duration } = predefinedScreening;
        playback.initialise(id, itemId, duration);
        return new PlaybackSocket(host, playback, now, url => url === '/api/playback/socket' ? id : undefined);
      },
    },
  ],
})
export class PlaybackModule {}
