import { useEffect, useRef, useState } from "react";
import type { PlaybackDescriptor } from "@dzikino/playback-contracts";
import { NativeVideoAdapter } from "./adapter";
import { synchronise, type PlaybackControls } from "./synchronisation";
import { connectWebSocket } from "./transport";

const messages = {
  "media-error": "Video playback failed.",
  disconnected: "Disconnected from the screening.",
  rejected: "The screening rejected the playback command.",
  loading: "Loading video…",
  synchronising: "Synchronising with the screening…",
  "autoplay-blocked": "Enable playback to join the screening.",
};

const loading: PlaybackControls = { enabled: false, playing: false, notice: "loading" };

export function Player({ descriptor }: { descriptor: PlaybackDescriptor }) {
  const video = useRef<HTMLVideoElement>(null);
  const session = useRef<ReturnType<typeof synchronise> | null>(null);
  const [controls, setControls] = useState<PlaybackControls>(loading);

  useEffect(() => {
    setControls(loading);
    const adapter = new NativeVideoAdapter(video.current!, descriptor);
    const url = new URL("/api/playback/socket", location.href);
    url.protocol = location.protocol === "https:" ? "wss:" : "ws:";
    const connection = synchronise(adapter, listener => connectWebSocket(url, listener), setControls);
    session.current = connection;
    return () => {
      session.current = null;
      connection.dispose();
      adapter.dispose();
    };
  }, [descriptor]);

  const { enabled, playing, duration, notice, autoplayBlocked } = controls;

  return (
    <section aria-label="Screening playback">
      <video ref={video} preload="auto" playsInline aria-label="Screening video" />
      {notice && <p role="status">{messages[notice]}</p>}
      <div className="playback-controls">
        <button type="button" disabled={!enabled} onClick={() => session.current?.command({ type: playing ? "pause" : "play" })}>
          {playing ? "Pause" : "Play"}
        </button>
        {autoplayBlocked && (
          <button type="button" onClick={() => session.current?.enablePlayback()}>Enable playback</button>
        )}
        <form onSubmit={(event) => {
          event.preventDefault();
          const position = new FormData(event.currentTarget).get("position");
          if (typeof position === "string" && position.trim()) {
            session.current?.command({ type: "seek", position: Number(position) });
          }
        }}>
          <label>
            Position in seconds
            <input name="position" type="number" min="0" max={duration} step="any" required disabled={!enabled} />
          </label>
          <button type="submit" disabled={!enabled}>Seek</button>
        </form>
      </div>
    </section>
  );
}
