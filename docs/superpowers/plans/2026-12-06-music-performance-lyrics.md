# Music artwork performance and verified word lyrics

## Scope
- Preserve original images, full composition, desktop layout, playback and lyric behavior.
- Generate high-quality WebP display derivatives, reuse existing role thumbnails, and decode only the selected role's adjacent artwork.
- Requery 18 non-instrumental records without word timing. Accept only genuine provider timing matched to the existing audio version; preserve all existing verified records.

## Steps
1. Add failing regressions for derivative mapping/original hashes, thumbnail use, bounded adjacent preload, and rapid artwork navigation without audio changes.
2. Generate reproducible derivatives (Pillow, long edge at most 2560, high-quality WebP), retaining original mappings and a hash/dimension manifest.
3. Switch display URLs to derivatives and warm adjacent images using native Image.decode without blocking navigation.
4. Query missing word timing, record each provider result and duration evidence, update only newly verified timing.
5. Run focused music/lyrics suites; compare cold original/derivative loads under identical throttling, verify warm navigation within 100ms, and inspect 1440/1920 desktop screenshots.

## Acceptance
- Representative cold image load/decode improvement target >=70%, original hashes unchanged.
- Warm predecoded navigation <=100ms to two animation frames (render scheduling proxy).
- No stale image after rapid next/previous/role switches; no audio source/progress/pause regression.
- No whole-library artwork prefetch; preserve object-fit contain and layout.
- Every lyric query has evidence, no invented/evenly distributed timing, no verified lyric downgrade.
- Independent review is performed by the coordinator after implementation/self-tests. No commit or push.
