import { useEffect, useState } from "react";
import { isPlaybackDescriptor, type PlaybackDescriptor } from "@dzikino/playback-contracts";
import { Player } from "./Player";

export function Screening() {
  const [descriptor, setDescriptor] = useState<PlaybackDescriptor | null>();
  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/playback", { signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) throw new Error("Playback unavailable");
        const data: unknown = await response.json();
        if (!isPlaybackDescriptor(data)) throw new Error("Invalid playback descriptor");
        if (!controller.signal.aborted) setDescriptor(data);
      })
      .catch(() => {
        if (!controller.signal.aborted) setDescriptor(null);
      });
    return () => controller.abort();
  }, []);

  return (
    <main>
      <h1>Screening</h1>
      {descriptor ? <Player descriptor={descriptor} /> : (
        <p role="status">{descriptor === null ? "Playback is unavailable." : "Loading screening…"}</p>
      )}
    </main>
  );
}
