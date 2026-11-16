import { Controller, Get, Res } from '@nestjs/common';
import { predefinedScreening } from './predefined-screening.js';

@Controller('playback')
export class PlaybackController {
  @Get()
  descriptor() {
    return predefinedScreening.descriptor;
  }

  @Get('video')
  video(@Res() response: { sendFile(path: string): void }) {
    response.sendFile(predefinedScreening.fixturePath);
  }
}
