# M1 playback spike

Prove that two independent browser sessions can synchronise one test video through a server-authoritative playback session. Keep the spike local and use the findings to guide M5. See the [roadmap](../roadmap.md) and [playback spec](../specs.md#4-playback-and-synchronisation).

## Working agreement

- Use one branch and one PR. Implement the slices below in order, with a reviewable commit and recorded verification for each.
- Use a short, redistributable H.264/AAC MP4 with visible timecode. Record its provenance. Make the spike opt-in and verify both servers bind to loopback in spike mode.
- Use one in-memory playback session. Authentication, persistent screenings, uploads, group buffering, and reconnect/resume stay in their roadmap milestones. Document any new dependency and add it with pnpm.
- Follow the project-wide TDD workflow in [AGENTS.md](../../AGENTS.md). Use real browsers for media behaviour and timing measurements.

## 1. Play and share playback state

Add a dev-only React view with a native video element and a fixed fixture. Use Chrome and Firefox in independent browser sessions.

Add Vitest as a dev dependency in each app when its first test lands. Expose a root `pnpm test` that runs both suites once and supports app-local watch mode through `pnpm exec vitest`.

Test the NestJS playback state transitions with a controlled clock first. Cover play, pause, seek while playing, and invalid commands leaving state unchanged. Keep one state snapshot with position in seconds, playing status, server timestamp, and increasing version. Validate commands at the WebSocket boundary, broadcast accepted snapshots, and send the current snapshot on join. Keep any shared contract independent of React and NestJS.

Wire both browsers to send explicit user commands and apply server snapshots. Test that an older snapshot cannot replace a newer one. Keep remote updates from emitting another command and wait for player readiness before applying the initial snapshot.

**Done when** either browser can play, pause, and seek both players, both show the latest server version, and a late joiner follows the current state. Closing the browser that started playback leaves the other playing and able to issue commands.

## 2. Measure synchronisation

Add `@playwright/test` as a root dev dependency once the shared playback flow works. Expose `pnpm test:e2e` and have Playwright start the local spike. Start with one codec-verified browser in CI and isolated contexts for two viewers. Assert that the second viewer follows play and seek and that a late joiner catches up. Wait for observable state and retain traces on failure. Keep the cross-browser timing measurements below.

Test position estimation and drift decisions with synthetic timestamps. Estimate clock offset with a server round trip, start with a drift tolerance and seek correction, and expose player position, estimated server position, drift, and state version. Give users a local click to enable playback if autoplay is blocked.

**Done when** the local run measures whether the browsers get within 500 ms of each other within 2 seconds of play or seek. For late join, start the timer after player readiness and any required click. Repeat with added latency on one client. Record the latency settings, browser versions, convergence time, steady-state drift, and correction frequency. Treat the local numbers as provisional targets and report any misses explicitly.

## Closeout

Run `pnpm test`, `pnpm test:e2e`, `pnpm typecheck`, `pnpm build`, and the `pnpm dev` smoke check. Run the automated checks in CI and document the test commands and browser setup in the README. Add the demo commands and measured results to the PR, along with fixture provenance, known limits, and what M5 should carry forward or revisit. Introduce React Testing Library for the first component interaction test, `@nestjs/testing` for Nest wiring, and Supertest for HTTP integration coverage when those cases arise.
