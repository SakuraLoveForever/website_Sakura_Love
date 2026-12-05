# Compact Karaoke Player Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Implement the approved compact simultaneous playlist/lyrics/spectrum and precise word-timed karaoke.
**Architecture:** Keep the existing native audio player and data model; use explicit shared anime playlist groups. Extend local lyric records with word-timed lines, synchronizing visual fill to the same audio clock.
**Tech Stack:** Native JS/CSS, HTMLAudioElement, existing lrc-file-parser/audioMotion, Playwright.
**Spec:** docs/superpowers/specs/2026-12-05-compact-karaoke-player.md

## Global Constraints
Desktop only; retain contain artwork, theme tokens, saved state, <=2s audio-version matching. Preserve dirty unrelated work and all MP3 originals. No automatic sound playback or fake word timing. No commits by implementers; root stages only reviewed task paths.

## Review Focus
- Duplicate songs deduplicate playback order too, not only display; no title-only merging of different versions.
- Hidden/offscreen/paused state must not leave animation timers or stale highlights running.
- Long Japanese lines and Memento source links remain accessible in compact layout.
- Late lyric responses after a track change must not overwrite new state.
- Existing dirty lyrics.css formatting survives; UI and lyric ownership must not overlap.

## Task 1: Compact live layout and shared anime playlist
Files: index.html, assets/editorial/music.css, app.js, site-data.js, tests/music-library.spec.js, music-library-data.spec.js, editorial-spectrum.spec.js, new tests/compact-player.spec.js. UI implementer owns these paths, no lyric renderer changes.
- [ ] Add RED assertions for default visible three panels, akame4 tracks3roles, hover background/icon contrast and uninterrupted role change; verify fail.
- [ ] Share akame playlist for esdeath/mine, iroha for kaguya/yachiyo, and krul for shinoa using existing playlistGroup mechanism (all identical source SHA verified). Remove tab machinery, add semantic section headings, compact rows and right live column. Existing IDs for lyric/spectrum preserved.
- [ ] Update only tests whose tab/count contracts intentionally changed; preserve playback, spectrum and image assertions.
- [ ] Run targeted tests and inspect real screenshots across supported sizes/themes; report exact changes and results.

## Task 2: Real word-timed lyric data and renderer
Files: assets/editorial/lyrics.js, lyrics.css, tools/fetch-lyrics.js, assets/lyrics/**, tests/local-lyrics.spec.js, new tests/word-lyrics.spec.js; optional small parser/import module owned by lyric implementer. No index.html/app.js edits.
- [ ] Investigate public word-timed source support and exact audio matching; use established parser capability where applicable without a new player. Record provenance and actual coverage; don't overwrite known good cache on source failure.
- [ ] Add RED word-timing fixtures with unequal word durations/pauses, currentTime-progress, seeking both directions, pause/resume, track race, plain/instrumental/line status. Remove obsolete tab actions only from owned lyric tests.
- [ ] Extend local records with normalized wordLines [{startTime,endTime,words:[{text,startTime,endTime}]} in milliseconds. Existing lyric/translation fields retained. Renderer consumes this optional field; incomplete/missing word data remains honest line mode.
- [ ] Implement minimal word spans and fill linked to audio.currentTime, active sentence centering and frame lifecycle. Preserve local identity/<=2s duration check and plain scroll behavior.
- [ ] Run affected tests plus real-source import checks; record counts, unverified items and source licensing.

## Task 3: Integration and independent gate
Root owns documentation, dependency approval, integration/release. Fresh reviewer is read-only.
- [ ] Update design-system rules and README, assemble exact candidate with dirty unrelated changes excluded.
- [ ] Run current suite and repository checks; retain any existing failures distinctly. Fresh reviewer validates complete scoped changes and real UI in at most3 rounds.
- [ ] Only reviewed version may be committed/pushed within existing user authorization; verify remote commit and actual Pages behavior. Report actual word-timed coverage, not just fixture success.
