# Domain glossary

See the [product specification](specs.md) for lifecycle, permissions, and playback rules.

| Term | Meaning |
| --- | --- |
| User | A registered account. |
| Screening | A private watch event that persists across connections and can span multiple days. It owns the title, host, membership, chat, and history. |
| Host | The participant who manages the screening. |
| Participant | A registered user granted access to a screening. |
| Presence | The current connection status of participants in a screening. Membership persists independently of presence. |
| Live room / playback session | The real-time context for sharing playback state and presence in an open screening. |
| Screening item | An ordered entry in a screening that identifies the video being watched and references its selected media source. |
| Media | Optional catalogue identity and descriptive metadata for a film, episode, or other video. Multiple editions can share the same catalogue identity. |
| Media source | A persistent reference to a specific playable edition and timeline, managed by a media provider. |
| Media asset | An uploaded file and its storage and processing metadata. An asset can be removed while the screening item and its source remain identifiable. |
| Media provider | A backend adapter that validates source configuration and resolves playback descriptors. |
| Playback descriptor | Runtime instructions for playing a media source. They can be participant-specific and can contain an expiring URL. |
| Playback adapter | A frontend abstraction that translates shared playback commands and player events for a particular player implementation. |
| Message | A text entry in a screening's chat history. |
| Subtitle track | A timed text track for a screening item and its selected edition. |
