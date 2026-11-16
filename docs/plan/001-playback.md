# M1 — Playback foundation

## Objective

Establish the reusable playback subsystem and validate server-authoritative synchronisation between independent browser sessions.

The implementation becomes part of the application and is extended in M3–M5.

## Scope

- Shared playback contracts.
- Screening-scoped playback state and command processing.
- WebSocket communication.
- Native HTML video playback adapter.
- Client-side synchronisation and reusable playback controls.

Use the architectural boundaries defined in [specs.md](../specs.md).

## Temporary data and infrastructure

Use an in-memory playback state, a predefined screening and screening item, and the existing video fixture.

## Implementation slices

### 1. Playback state and contracts

Establish authoritative playback state, shared commands and snapshots. Support play, pause, seek, position estimation and natural playback completion.

Verify deterministic state transitions, invalid command rejection and isolation between screenings.

### 2. Local playback

Implement the native video adapter and reusable playback controls. Load media through a supplied playback descriptor.

Handle readiness, playback errors, autoplay restrictions and player lifecycle.

### 3. Shared playback

Connect the player and backend through WebSocket transport and the synchronisation controller.

Verify shared play, pause and seek, late joining, stale snapshot rejection and continued playback after another participant disconnects.

### 4. Synchronisation accuracy

Implement clock-offset estimation and drift correction.

Measure convergence time, steady-state drift and correction frequency in Chrome and Firefox, including simulated network latency.

Provisional target: players converge within 500 ms of each other within 2 seconds of play, seek or late-join readiness.

## Completion criteria

- The application opens directly to the predefined screening and uses the normal playback module.
- Integrating real screenings, media resolution and persistence does not require replacing the core playback implementation.
- The same playback feature runs in the built app and listens on localhost until authentication is implemented.
- Behaviour is covered by automated tests and cross-browser measurements.
- Measurement results and known limitations are documented.

## Results

The normal application uses a predefined screening, an in-memory timeline and an HTTP MP4 fixture. The NestJS socket provider owns upgrade and shutdown handling and broadcasts snapshots by screening. The frontend playback effect owns the player and connection lifecycle.

### Synchronisation measurements

Playwright ran independent Chrome 160 and Firefox 162 contexts against the built app on one localhost origin. With local video delivery, tests timed convergence from the play or seek action or the joining video's first `canplay` event. They sampled steady-state drift for two seconds after convergence and checked 20 seconds of sustained playback separately.

| Scenario                                                 |   Chrome |  Firefox |
| -------------------------------------------------------- | -------: | -------: |
| Local playback, maximum convergence                      |   129 ms |    83 ms |
| Symmetric latency (150 ms each way), maximum convergence |   402 ms |   427 ms |
| Variable asymmetric latency, maximum convergence         |   395 ms |   428 ms |
| Variable asymmetric latency, peak steady-state drift     |   127 ms |   115 ms |
| Continuous playback, peak drift over 20 s                |    17 ms |    40 ms |
| Moderate drift (350 ms), recovery                        | 1,412 ms | 2,406 ms |
| Large drift (1.5 s), recovery                            |   125 ms |   130 ms |

All play, seek and late-join scenarios met the provisional target of converging to within 500 ms of each other within 2 seconds.

### Findings

- Proportional rate correction caused repeated speed changes and slow recovery. Fixed 10% correction with separate activation and recovery thresholds resolved this in the tested scenarios.
- Moderate drift recovered through a temporary rate change. Large drift required one corrective seek.
- A deterministic controller test verified that a stalled player catches up when a delayed correction runs.
- No corrective seeks or rate changes occurred during sustained playback or asymmetric-latency steady-state measurements.

### Remaining limitations

- Native background tab throttling remains unverified.
- Full-length screenings, packet loss and remote media buffering remain unvalidated.
- Pause-on-empty, authentication, persistence, reconnect and resume remain deferred.
- The application is restricted to localhost pending authentication.
