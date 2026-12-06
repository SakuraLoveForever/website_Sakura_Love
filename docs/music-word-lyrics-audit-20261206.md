# Word-lyric source recheck · 2026-12-06

Queried all current untimed playable audio, not only cached entries: the original 18 cached non-instrumental records plus all 3 current uncached tracks (21 queried records total). The JSON includes an explicit currentAudioCoverage inventory of all 30 playable URLs. Detailed per-record URLs and duration evidence: [JSON audit](music-word-lyrics-audit-20261206.json). Original provider JSON responses are retained as local evidence under `artifacts/missing-word-lyrics-*.json` (not published).

- Cached history: 37 records, 14 → 21 with word timing. Six additions are historical duplicate character audio records, not six new current songs.
- Current playable unique audio: 30 tracks, including 5 instrumental. Word timing: 13/30 → 14/30, or 13/25 → 14/25 excluding instrumentals. The one newly covered current song is **Stay Alive** (ordinary romanized lyrics → genuine Japanese YRC).
- Remaining cached non-instrumental records without word timing: 11. Current playable non-instrumental audio without word timing: 11 (8 cached + 3 uncached).
- Existing verified lyric text/source matches and existing 14 word-timed records remain intact. Only seven previously word-untimed records and the index were augmented. All timings come directly from provider YRC; no uniform per-character estimates.
- Stay Alive: searched title + 高橋李依, selected original artist ID426502173 (267.066s) against local267.238458s, delta0.172458s; provider starts actual first vocal row at15430ms and retains its nonuniform words and pauses. This verifies metadata/version suitability, not a fresh manual acoustic alignment of every syllable.

| Cached record | Local seconds | Provider seconds | Absolute delta | Result |
|---|---:|---:|---:|---|
| audio-02-1 / Beautiful World | 261.215 | 258.586 | 2.629000 | Kept previous verified record: provider version duration differs by 2.629000 s. |
| audio-chitanda-1 / 優しさの理由 | 91.011 | 90.984 | 0.027000 | Kept previous verified record: provider has no YRC. |
| audio-elaina-1 / リテラチュア（《魔女之旅》OP） | 238.054 | 238 | 0.054000 | Kept previous verified record: provider has no YRC. |
| audio-eriyi-1 / 最后的旅行 - 记《龙族》绘梨衣（日语版） | 287.138 | 286.839 | 0.299000 | Kept previous verified record: provider has no YRC. |
| audio-eriyi-2 / IVORY TOWER (龙族动画OP) | 177.864 | 177.802 | 0.062000 | Kept previous verified record: provider has no YRC. |
| audio-esdeath-1 / Skyreach | 270.002 | 269.931 | 0.071000 | Added genuine YRC: 30 rows. |
| audio-esdeath-2 / 月灯り | 261.329 | 261.27 | 0.059000 | Added genuine YRC: 25 rows. |
| audio-esdeath-3 / こんな世界、知りたくなかった | 257.985 | 257.927 | 0.058000 | Added genuine YRC: 50 rows. |
| audio-iroha-1 / 星降る海 | 253.512 | 253.441 | 0.071000 | Kept previous verified record: provider has no YRC. |
| audio-kaguya-1 / 星降る海 | 253.512 | 253.441 | 0.071000 | Kept previous verified record: provider has no YRC. |
| audio-mine-1 / Skyreach | 270.002 | 269.931 | 0.071000 | Added genuine YRC: 30 rows. |
| audio-mine-2 / 月灯り | 261.329 | 261.27 | 0.059000 | Added genuine YRC: 25 rows. |
| audio-mine-3 / こんな世界、知りたくなかった | 257.985 | 257.927 | 0.058000 | Added genuine YRC: 50 rows. |
| audio-violet-2 / Sincerely | 275.252 | 275.2 | 0.052000 | Kept previous verified record: provider has no YRC. |
| audio-yachiyo-1 / 星降る海 | 253.512 | 253.441 | 0.071000 | Kept previous verified record: provider has no YRC. |
| netease-1475841362 / Memento | 304.483 | 304.483 | 0.000000 | Kept previous verified record: provider has no YRC. |
| audio-emilia-1 / Stay Alive | 267.238458 | 267.066 | 0.172458 | Added genuine YRC: 19 rows. |
| audio-emilia-2 / STYX HELIX | 289.622494 | — | — | Kept previous verified line lyrics: searched same-title/artist candidates 474739193 (289.573s), 1428688949 (288.224s), 413961906 (291.160s); all had no YRC. |

Reproducible queries: each entry in the JSON records the exact song-detail and two lyric endpoints. The two former null-ID entries were also searched via `/api/search/get/web` with title + original artist. STYX HELIX source candidates above provide no YRC; its existing line lyrics were kept. LRCLIB supplies ordinary/LRC text rather than genuine per-word timing and was not used to invent word timing.

## Rework: current tracks missing from the cache index

The earlier 18-record cache-only query scope missed these three actual playable audio files. All three have now been checked. The inventory test derives scope from current `tracks[].url`, so an uncached song can no longer silently disappear from the audit. No additional matching source timeline was found; cached counts and current coverage remain 14/30 (14/25 excluding instrumentals).

| Current uncached audio | Local seconds | Verified original-artist candidates | Result |
|---|---:|---|---|
| audio-02-3 / トリカゴ (鸟笼) | 106.998 | 547971231: 219.924s (Δ112.926000s), YRC 30/30; 536622447: 72.127s (Δ34.871000s), YRC 12/10 | Rejected version mismatch >2s; kept explicit missing state. |
| audio-akame-4 / ライアーマスク | 293.695 | 29758107: 291.271s (Δ2.424000s), YRC 0/0 | Rejected version mismatch >2s; kept explicit missing state. |
| audio-rem-4 / Wishing | 311.249688 | 426501183: 360.133s (Δ48.883312s), YRC 29/26; 1832365845: 358.9s (Δ47.650312s), YRC 31/28; 2718641359: 359.432s (Δ48.182312s), YRC 0/0 | Rejected version mismatch >2s; kept explicit missing state. |

### Default Re:0 Wishing

- Local `assets/music/rem/4.mp3`: actual ffprobe duration311.249688s; embedded title Wishing, artist レム(CV.水瀬いのり), album Stay Alive.
- Public original-artist candidates426501183 /1832365845 /2718641359 are360.133s /358.9s /359.432s. Some supply genuine YRC, but all differ from the local recording by over47s. Their genuine timing is for a different audio version and was deliberately not copied or uniformly rescaled.
- Browser check selects the Re:0/rem saved role: title Wishing, audio duration311.249688s, status 当前版本暂无同步歌词, zero word nodes. This is an explicitly unfilled source dependency, not a claim that default Wishing now has word lyrics.
- The other uncached tracks are トリカゴ (assets/music/02/3.mp3,106.998s) and ライアーマスク (assets/music/akame/4.mp3,293.695s). Original-artist candidates fail the same existing version threshold; no threshold was relaxed.
- Raw evidence: `artifacts/wishing-word-lyrics-search.json`, `artifacts/uncached-word-lyrics-search.json`, `artifacts/uncached-word-lyrics-candidates.json`. The committed JSON records every search/detail/lyric URL, response status, candidate identity, duration delta and returned YRC row count.
- Rework verification: the new scope-inventory test first failed on missing `assets/music/02/3.mp3` evidence, then passed after including all current uncached URLs. `npx playwright test tests/word-lyrics-data.spec.js tests/word-lyrics.spec.js tests/local-lyrics.spec.js --workers=2 --retries=0`: **23 passed (9.2s)**, including the real default Re:0 Wishing state and all earlier timing/version tests. No production code, audio, images or lyric cache record changed during this rework.
