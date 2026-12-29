# Security Specification — Nocturne

## Data Invariants
1. Public music profiles (`/profiles/{userId}`) contain zero PII (`email`, `phone`, `address`). Only the verified profile owner can write or update their profile.
2. Private account info (`/usersPrivate/{userId}`) is strictly isolated to `request.auth.uid == userId` for both reads and writes.
3. Customized playlists (`/playlists/{playlistId}`) can be read publicly only when `visibility == 'public'`; private playlists are owner-only. Only the owner may create, update, or delete their playlists.
4. Follow edges (`/follows/{followId}`) must have document ID `${followerId}_${targetUserId}`, forbid self-follows, verify the target profile exists, and only permit the follower to create or delete their own follow edge.
5. Listening history events (`/listeningEvents/{eventId}`) are strictly owner-only for reads, creates, and deletes.
6. All creation timestamps (`createdAt`, `playedAt`) and update timestamps (`updatedAt`) must equal server `request.time`.

## Dirty Dozen Adversarial Payloads
1. **Identity Spoofing on Profile Create**: User A tries to write `/profiles/userB` with `ownerId: 'userB'`. -> `PERMISSION_DENIED`.
2. **Shadow Field Injection (PII leak)**: User A writes `/profiles/userA` with extra key `email: 'leak@example.com'`. -> `PERMISSION_DENIED` (`hasOnly`).
3. **Unverified Email Write**: User with `email_verified: false` tries to create a playlist. -> `PERMISSION_DENIED`.
4. **Cross-User PII Read**: User A reads `/usersPrivate/userB`. -> `PERMISSION_DENIED`.
5. **Private Playlist Snooping**: User A reads `/playlists/secretId` where `visibility == 'private'`. -> `PERMISSION_DENIED`.
6. **Playlist Ownership Hijack**: User A updates `/playlists/userBPlaylist` trying to alter `ownerId`. -> `PERMISSION_DENIED`.
7. **Unbounded Track Array Poisoning**: User A creates a playlist with `tracks` array of size 500. -> `PERMISSION_DENIED` (`size() <= 25`).
8. **Self-Follow Abuse**: User A creates `/follows/userA_userA`. -> `PERMISSION_DENIED` (`followerId != targetUserId`).
9. **Ghost Follow Edge**: User A creates `/follows/userA_nonexistentUser`. -> `PERMISSION_DENIED` (`exists(/profiles/...)`).
10. **Forged Follow ID**: User A creates `/follows/randomId` with `followerId: 'userA'`, `targetUserId: 'userB'`. -> `PERMISSION_DENIED`.
11. **Backdated Listening Event Timestamp**: User A creates `/listeningEvents/e1` with `playedAt: 2020-01-01`. -> `PERMISSION_DENIED` (`== request.time`).
12. **Resource Poisoning via Oversized ID**: User A creates `/playlists/<200-char-invalid-id>`. -> `PERMISSION_DENIED` (`isValidId`).
