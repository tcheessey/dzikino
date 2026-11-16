import { positionAt, type PlaybackCommand, type PlaybackSnapshot } from "@dzikino/playback-contracts";
import type { PlaybackAdapter } from "./adapter";
import { ServerClock } from "./clock";
import type { ConnectPlayback } from "./transport";

export type PlaybackControls = {
  enabled: boolean;
  playing: boolean;
  duration?: number;
  notice?: "media-error" | "disconnected" | "rejected" | "loading" | "synchronising" | "autoplay-blocked";
  autoplayBlocked?: boolean;
};

const alignmentTolerance = 0.04;
const rateThreshold = 0.12;
const rateRecoveryThreshold = 0.06;
const seekThreshold = 0.65;

export function synchronise(
  adapter: PlaybackAdapter,
  connect: ConnectPlayback,
  update: (controls: PlaybackControls) => void,
  now = () => performance.now(),
) {
  const clock = new ServerClock();
  let snapshot: PlaybackSnapshot | undefined;
  let connection: "connecting" | "connected" | "disconnected" = "connecting";
  let ready = adapter.ready;
  let align = true;
  let autoplayBlocked = false;
  let playPending = false;
  let failed = false;
  let rejected = false;
  let disposed = false;
  let controls: PlaybackControls | undefined;

  function canControl() {
    return connection === "connected" && ready && snapshot !== undefined && clock.at(now()) !== undefined && !failed;
  }

  function report() {
    const enabled = canControl();
    let notice: PlaybackControls["notice"];
    if (failed) notice = "media-error";
    else if (connection === "disconnected") notice = "disconnected";
    else if (rejected) notice = "rejected";
    else if (!ready) notice = "loading";
    else if (!enabled) notice = "synchronising";
    else if (autoplayBlocked) notice = "autoplay-blocked";
    const playing = snapshot?.status === "playing";
    const duration = snapshot?.duration;
    const showEnablePlayback = autoplayBlocked && !failed;
    if (controls?.enabled === enabled && controls.playing === playing && controls.duration === duration &&
        controls.autoplayBlocked === showEnablePlayback && controls.notice === notice) return;
    controls = { enabled, playing, duration, autoplayBlocked: showEnablePlayback, notice };
    update(controls);
  }

  function play() {
    if (playPending || !adapter.paused) return;
    playPending = true;
    void adapter.play().then(result => {
      if (disposed) return;
      playPending = false;
      if (result === "blocked") autoplayBlocked = snapshot?.status === "playing";
      if (result === "failed") failed = true;
      if (result !== "interrupted") report();
    });
  }

  function setRate(rate: number) {
    if (adapter.rate !== rate) adapter.setRate(rate);
  }

  function reconcile(userGesture = false) {
    if (!snapshot || !ready || failed) return;
    if (snapshot.status === "paused") {
      autoplayBlocked = false;
      if (!adapter.paused) adapter.pause();
      setRate(1);
      if (adapter.canSeek && !adapter.seeking && Math.abs(snapshot.position - adapter.position) > alignmentTolerance) {
        adapter.seek(snapshot.position);
      }
      return;
    }

    const serverTime = clock.at(now());
    if (serverTime === undefined) return;
    const target = positionAt(snapshot, serverTime);
    if (target >= snapshot.duration) {
      if (!adapter.paused) adapter.pause();
      setRate(1);
      return;
    }
    if (autoplayBlocked) return;
    if (!adapter.canSeek || adapter.seeking) {
      if (userGesture) play();
      return;
    }

    const drift = target - adapter.position;
    if ((align && Math.abs(drift) > alignmentTolerance) || Math.abs(drift) > seekThreshold) {
      setRate(1);
      adapter.seek(target);
    } else if (adapter.ready && Math.abs(drift) > (
      Math.sign(drift) === Math.sign(adapter.rate - 1) ? rateRecoveryThreshold : rateThreshold
    )) {
      setRate(drift > 0 ? 1.1 : 0.9);
    } else {
      setRate(1);
    }
    align = false;
    if (adapter.position < snapshot.duration && (adapter.ready || userGesture)) play();
  }

  function ping() {
    if (connection === "connected") transport.send({ type: "ping", id: clock.probe(now()) });
  }

  const transport = connect(event => {
    switch (event.type) {
      case "connected":
        connection = "connected";
        ping();
        break;
      case "disconnected":
        connection = "disconnected";
        break;
      case "snapshot":
        if (snapshot && (
          event.snapshot.screeningId !== snapshot.screeningId ||
          event.snapshot.itemId !== snapshot.itemId ||
          event.snapshot.version <= snapshot.version
        )) return;
        snapshot = event.snapshot;
        align = true;
        rejected = false;
        reconcile();
        break;
      case "pong":
        if (clock.accept(event.id, event.serverTime, now())) reconcile();
        break;
      case "rejected":
        rejected = true;
        break;
    }
    report();
  });

  const unsubscribePlayer = adapter.subscribe(event => {
    if (event === "error") failed = true;
    else if (event === "ready") {
      ready = true;
      reconcile();
    } else return;
    report();
  });

  const correctionTimer = setInterval(() => reconcile(), 250);
  const clockTimer = setInterval(ping, 2000);
  report();

  return {
    command(command: PlaybackCommand) {
      if (canControl()) {
        rejected = false;
        transport.send({ type: "command", command });
        report();
      }
    },
    enablePlayback() {
      if (!autoplayBlocked || snapshot?.status !== "playing") return;
      autoplayBlocked = false;
      align = true;
      reconcile(true);
      report();
    },
    dispose() {
      disposed = true;
      clearInterval(correctionTimer);
      clearInterval(clockTimer);
      unsubscribePlayer();
      transport.close();
    },
  };
}
