import { Module } from '@nestjs/common';
import { HealthController } from './health.controller.js';
import { PlaybackModule } from './playback/playback.module.js';

@Module({ imports: [PlaybackModule], controllers: [HealthController] })
export class AppModule {}
