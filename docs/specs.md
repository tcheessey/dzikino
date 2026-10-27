# Dzikino product specification

See the [domain glossary](glossary.md) for definitions of the terms used here.

## 1. Overview

Dzikino lets registered users organise private film screenings with friends. A host creates a screening, selects a video source, invites participants, and watches it together with synchronised playback and a screening-specific text chat. Participants can use different subtitle tracks. An unfinished screening can be resumed on another day; the host explicitly marks it completed.

The initial release is deliberately limited to a single uploaded, browser-compatible video per screening. The data model and playback contracts should allow playlists and interchangeable media providers later without requiring those features now. Uploaded media remains the MVP source; direct HTTP video may be used first as a development proof of concept. External sources should preferably deliver video directly to participants without server-side storage or relay.

## 2. Product boundaries

### MVP

- Account registration and sign-in; **no anonymous guests**.
- Create and manage a screening; assign a title and upload one video file.
- Invite other registered users and control access to the screening.
- Start a screening when its media is ready; lock its media selection when it first starts.
- Shared play, pause and seek; server-authoritative playback position.
- Participants can join late, disconnect and reconnect without losing synchronisation.
- Screening-specific persistent text chat (no standalone messaging system).
- Upload subtitle files and allow each participant to select subtitles independently.
- Persist enough playback state to resume an unfinished screening later.
- Host marks the screening **Completed** using a Done action; history and chat remain available.
- Manual server-side deletion of uploaded media is acceptable during early development.
- Basic authorisation for host and participants, including protected video access.

### Explicitly deferred

- Multiple films or episodes in a screening / playlists.
- Direct HTTP MP4/HLS/DASH sources, external catalogue APIs, Stremio-compatible providers, torrents, peer-to-peer file delivery and YouTube/Vimeo or other embedded players.
- External subtitle discovery and independent audio-track selection where supported.
- Google Calendar invitations or calendar synchronisation.
- Automatic media cleanup and retention policies.
- Native mobile application; advanced mobile playback behaviour.
- Advanced codecs, MKV handling, transcoding and adaptive bitrate streaming.

## 3. Screening lifecycle

1. **Draft** — Host creates the screening, uploads media, edits the title and media selection, and invites participants. Source readiness and upload/processing status are tracked separately.
2. **Open** — Host starts the screening after the media is ready. The item list and selected source identities are locked. Expiring playback URLs may be refreshed without changing the selected edition. Participants can watch, leave, return and resume. Chat and invitations remain available; subtitle tracks can still be added or adjusted.
3. **Completed** — Host explicitly marks Done. Playback is disabled; screening details, attendance and messages remain visible as history.

The screening does **not** complete automatically when playback reaches the end or everyone disconnects. An Open screening remains resumable. Reopening a Completed screening can be considered later if its selected source remains available.

During early development, marking Done does not need to delete the file automatically. Media removal is manual, and the application should tolerate a missing/deleted asset without deleting the screening record.

## 4. Playback and synchronisation

- Backend is authoritative for the current item, position, play/pause status, timestamp and monotonically increasing state version.
- WebSockets deliver commands, authoritative updates, presence and chat messages.
- Clients estimate the current position from server state and elapsed time, accounting for clock offset and network latency.
- Small drift is ignored; moderate drift may be corrected with temporary playback-rate adjustment where supported; large drift triggers a seek. Thresholds should be tuned during testing.
- Playback commands must be validated against membership and control permissions.
- Playback state is periodically persisted, and also persisted on important transitions such as pause, seek or item change.
- When everyone disconnects, save the current position and pause. Returning users explicitly resume.
- For uploaded and independently delivered sources, host disconnection does **not** end the screening or stop playback for connected participants; the server retains authority and other authorised participants can continue controlling playback.
- A late joiner synchronises to the current shared position after their player is ready.
- Client connection identity is distinct from user identity to handle reconnects and multiple tabs/devices.

### Buffering policy (initial proposal, subject to testing)

Participants report `ready`, `buffering` and `disconnected` states. Brief stalls are debounced (e.g. ~2 seconds). A sustained stall can pause the group, show who is buffering, and resume when ready. The host should be able to choose **Continue without waiting** so one unstable connection cannot block everyone indefinitely. Late joiners should not automatically pause the existing group. Keep this policy configurable in code rather than embedding it into the timeline model.

## 5. Media and subtitles

- Initial input: a browser-compatible MP4, preferably H.264 video and AAC audio.
- Host uploads the file completely before playback is enabled. Upload progress and failure states should be visible.
- Serve video using HTTP byte-range requests for seeking; authorise access to media endpoints.
- File storage may initially be local disk on the server; store a storage key/path rather than exposing physical paths to clients.
- Manual deletion is acceptable initially. Track whether a media asset is available so deleted files do not break history pages.
- Subtitle files: start with WebVTT, optionally accept SRT and convert it to WebVTT. Associate tracks with the screening item and its selected edition. Allow multiple uploaded tracks and independent selection per participant. If subtitle offsets are supported, keep them local to the participant or device.
- Do not assume browser support for arbitrary video/audio codecs or embedded MKV subtitles.

### Source-independent media architecture

Keep catalogue identity, selected source, uploaded asset and runtime playback separate. A source identifies a specific edition and timeline, not merely a film title. All participants must resolve the same edition; different cuts, advertisements or intros may invalidate synchronisation even if the titles match.

- Persist a stable `provider_key`, optional external identifier, validated provider-specific configuration and availability status. Do not persist short-lived playback URLs as permanent identifiers.
- Resolve playback on authorised join/resume and refresh expiring descriptors as necessary. A provider may return different delivery mechanisms for the same edition.
- Keep provider-specific logic out of screening, chat, membership and synchronisation modules.
- Distinguish source readiness from individual player readiness. A temporarily unavailable source must not delete screening history or silently substitute another edition.
- Prefer direct delivery to each participant. Server-side proxying, storage or transcoding is not a default requirement for external sources.
- Future audio and subtitle selections are participant-specific; only the common timeline is synchronised. Track availability depends on the selected source and player.

## 6. Membership and permissions

- Every viewer must be authenticated and authorised for the screening; an invite URL alone must not grant unrestricted video access.
- Host can edit a Draft, manage invitations, start the screening and mark it Done.
- Shared playback controls can initially be available to all participants, subject to backend validation. Host-only controls may be added as a screening setting later.
- Membership and active WebSocket presence are separate.
- New participants may be invited after a screening starts; the locked item list cannot be changed.
- Plan for host disconnection without depending on the host's browser to stream the uploaded file. Future peer-hosted sources may become unavailable when the supplying peer disconnects; handle this as source unavailability rather than screening completion.

## 7. Proposed data model

This is a starting point, not a final SQL schema.

| Entity                   | Key fields / purpose                                                                                                                                                                          |
| ------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `users`                  | `id`, `email`, `display_name`, credentials/auth provider metadata                                                                                                                             |
| `screenings`             | `id`, `host_user_id`, `title`, `status`, `created_at`, `started_at`, `completed_at`                                                                                                           |
| `screening_participants` | `screening_id`, `user_id`, `role`, `invitation_status`, `joined_at`                                                                                                                           |
| `screening_items`        | `id`, `screening_id`, `position`, `title`, `media_source_id` (required before opening)                                                                                                        |
| `media`                  | `id`, `title`, `original_title`, `type`, optional `imdb_id`, `tmdb_id`, `release_year`, `metadata`                                                                                            |
| `media_sources`          | `id`, optional `media_id`, `provider_key`, optional `external_id`, `label`, `provider_data`, `config_version`, `status`, optional `duration_seconds`, optional `media_asset_id`, `created_at` |
| `media_assets`           | `id`, `storage_key`, `upload_status`, `mime_type`, `size_bytes`, `duration_seconds`, `deleted_at`                                                                                             |
| `subtitle_tracks`        | `id`, `screening_item_id`, optional `storage_key`, `language`, `label`, optional provider reference                                                                                           |
| `messages`               | `id`, `screening_id`, `sender_user_id`, `body`, `created_at`, optional `playback_position`                                                                                                    |
| `screening_playback`     | `screening_id`, `current_item_id`, `position_seconds`, `status`, `updated_at`, `version`                                                                                                      |

Potential later additions: separate invitations/tokens, per-user subtitle preferences, screening activity log, multiple live-session records, audio track metadata, upload jobs and media expiration fields.

Even with one file in the MVP, use `screening_items` and refer to `current_item_id` in playback state. Enforce one item at the application level initially. Do not use a temporary file as the permanent identity of a film or screening item.

Use PostgreSQL `JSONB` for provider-specific configuration, validated with provider-owned schemas (e.g. Zod). Keep common fields relational. Provider keys are extensible strings rather than a database enum requiring a migration for each integration. Version provider configuration when its structure changes. Store credentials separately from source configuration and never expose them in playback responses.

`media_sources.media_asset_id` is only populated for uploaded sources. Retain source and item records after physical file deletion; mark availability accordingly. The MVP does not require a populated external catalogue or a separate audio-track table. A source shared by multiple screenings must not be physically deleted while still required by another screening.

## 8. Backend and frontend extension contracts

Use a modular monolith (NestJS/TypeScript), with a media module containing a provider registry and provider implementations. Share transport contracts with the React frontend through the monorepo. The following interfaces are illustrative, not final implementation signatures.

```ts
interface MediaProvider<TConfig = unknown> {
  readonly key: string;
  validateConfig(data: unknown): TConfig;
  resolve(
    source: MediaSource<TConfig>,
    context: PlaybackContext,
  ): Promise<PlaybackDescriptor>;
  search?(query: MediaSearchQuery): Promise<MediaSearchResult[]>;
  getSources?(media: MediaReference): Promise<MediaSourceCandidate[]>;
  prepare?(source: MediaSource<TConfig>): Promise<void>;
  cleanup?(source: MediaSource<TConfig>): Promise<void>;
}

type PlaybackDescriptor =
  | {
      type: "http";
      url: string;
      format: "mp4" | "hls" | "dash";
      expiresAt?: string;
    }
  | { type: "torrent"; infoHash: string; fileIndex: number }
  | { type: "embed"; url: string; adapterKey: string }
  | { type: "peer"; sessionId: string; hostId: string };
```

Only the HTTP descriptor and upload provider are required for the MVP. Other variants describe possible future contracts and should be refined during experiments. Provider capabilities (search, preparation, seeking, audio/subtitle support) should be discoverable where useful; actual playback capabilities may depend on the resolved source and browser.

The media service resolves a source through its registered provider. Screening services reference source IDs, not provider-specific fields. Validate external URLs and protect server-side fetching against SSRF; do not introduce an unrestricted media proxy.

The frontend player controller uses a playback adapter rather than calling a particular video implementation directly:

Normalise ready, buffering, playing, paused, seeking, ended and error events. Use seconds consistently with the existing playback model. Shared playback state remains server-authoritative; the adapter handles delivery and local player behaviour only. Sources without reliable play/pause/seek and timeline reporting are unsuitable for normal synchronised screenings.

## 9. Future source experiments

Prioritise free or inexpensive usage-based sources over recurring subscriptions, broad catalogue and language coverage, browser compatibility, reliable seeking and minimal server video traffic. No external provider has yet been selected or validated.

| Source / delivery option                    | Evaluation focus                                                                                                                            |
| ------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| Direct HTTP MP4 / HLS / DASH                | CORS, byte ranges, URL expiry, concurrent playback; HTML video or hls.js                                                                    |
| External catalogue / Stremio-compatible API | Stable identifiers, source discovery, language coverage, browser-ready streams, cost and permitted access                                   |
| Torrent delivery                            | Browser WebRTC peer availability versus ordinary BitTorrent, file selection, codecs, seeking, buffering and possible local companion client |
| Peer-to-peer local file delivery            | WebRTC, host bandwidth, TURN relay costs, host disconnection                                                                                |
| Embedded players / browser extension        | Player control API, reliable timeline reporting, installation and external-site constraints                                                 |
| External subtitles                          | Language coverage, edition matching, offsets, API limits and WebVTT conversion                                                              |
