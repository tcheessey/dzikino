import { fileURLToPath } from "node:url";
import type { PlaybackDescriptor } from "@dzikino/playback-contracts";

export const predefinedScreening = {
  id: "predefined-screening",
  itemId: "predefined-item",
  duration: 30,
  descriptor: {
    type: "http",
    url: "/api/playback/video",
    format: "mp4",
  } satisfies PlaybackDescriptor,
  fixturePath: fileURLToPath(
    new URL("./playback-timecode.mp4", import.meta.url),
  ),
};
