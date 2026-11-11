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

## Temporary dependencies

- In-memory playback state.
- Development screening and screening item identities.
- HTTP playback descriptor referencing the existing test fixture.
- Local, opt-in development access without authentication.

Compose these dependencies outside the reusable playback modules.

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

- The development screening uses the actual application playback modules.
- Integrating real screenings, media resolution and persistence does not require replacing the core playback implementation.
- Unauthenticated development access is unavailable in production.
- Behaviour is covered by automated tests and cross-browser measurements.
- Measurement results and known limitations are documented.
