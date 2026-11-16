# Roadmap

Development follows a risk-driven, incremental approach. Each milestone delivers a tested, integrated foundation that subsequent milestones extend.

Production-intended code must follow the application's architectural boundaries, even when some dependencies are temporarily replaced with development fixtures or in-memory implementations.

Technical spikes are separate, explicitly experimental tasks. Their primary deliverables are findings and decisions rather than reusable application code.

## M1 — Playback foundation

Establish the reusable playback and synchronisation subsystem.

Two independent browser sessions synchronise a test video using the application's shared playback contracts, backend playback module, frontend playback adapter and synchronisation controller.

Validate synchronisation accuracy and browser behaviour. The application uses a predefined screening, an in-memory timeline and a fixture playback descriptor. It listens on localhost while authentication is pending.

## M2 — Authentication

Users can register and sign in. Establish authenticated HTTP and WebSocket connection handling.

## M3 — Screening management

Introduce persistent screenings, screening items, lifecycle and membership. Replace temporary screening identities with domain-backed identities.

## M4 — Media integration

Host uploads and participants access a video through the media architecture. Replace fixture playback descriptors with descriptors resolved from actual media sources.

## M5 — Playback integration and resilience

Extend the playback foundation from M1 with screening authorisation, persistent playback state, reconnect, resume and group buffering behaviour.

Validate the complete screening playback flow.

## M6 — Chat

Participants can communicate through screening-specific persistent chat.

## M7 — Subtitles

Participants can select subtitle tracks independently.

## M8 — Screening completion

Implement the Done action, screening history and missing media handling.

## M9 — Prepare the first testable release

Validate the complete MVP, address reliability and usability issues, and prepare deployment.

## M10 — Provider experiments

Investigate additional media providers and playback mechanisms through bounded technical experiments. Integrate successful approaches through existing extension points.
