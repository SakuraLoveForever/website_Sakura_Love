# Music artwork performance · 2026-12-06

## Implementation
- Preserve all 53 original images and original `images` mappings. SHA-256 and dimensions are recorded in `assets/music-artwork/display/manifest.json`.
- Add separate `displayImages` mappings: 49 WebP derivatives, quality 95, long edge at most 2560, Lanczos resizing without cropping. Four already-small JPEGs remain exact original bytes because their high-quality WebP encoding would be larger.
- Total selected display payload: 101,948,442 → 10,283,682 bytes (89.9% less). Originals remain available and are not replaced.
- Role cards reuse existing thumbnails. The transport cover uses the selected display image rather than accidentally fetching a full original again.
- Native `Image.decode()` warms only the current role's adjacent images after the selected image loads. The cache retains at most two adjacent images; no whole-library prefetch. Completion callbacks never change the selected DOM image, avoiding stale selection races.
- No CSS/layout changes, package installation, new browser dependency, commit or push.

## Reproducible cold comparison
Run the existing server, then:

```powershell
node server.js --port 8089
node tools/benchmark-music-artwork.cjs http://127.0.0.1:8089
```

Chromium CDP shaping: **2 MiB/s**, **40 ms latency**, fresh context for every original/derivative sample, cache disabled. Three samples per variant. Same browser, source server and display dimensions. Measure start to successful decode plus two animation frames; this is a render-scheduling proxy, not a physical screen measurement.

| Representative image | Original mean | Display mean | Reduction |
|---|---:|---:|---:|
| 02 first image | 13,197 ms | 293 ms | 97.8% |
| Eriyi first image | 5,609 ms | 428 ms | 92.4% |
| Esdeath third image | 4,808 ms | 521 ms | 89.2% |
| Rem second image | 789 ms | 163 ms | 79.3% |

Actual app warm previous/next navigation, ten samples after neighbor decode: maximum **32.3 ms** to two frames (target <=100 ms). Raw measurements: `artifacts/music-artwork-20261206/benchmark.json`.

## Visual checks
Viewed actual browser screenshots at 1440×900 (DPR1) and 1920×1080 (DPR2). Compared original/derivative Esdeath face crops at DPR2: facial outlines, mouth, eyelashes, hair highlights and clothing linework remain visually clear at the displayed size. No obvious compression artifacts observed. WebP derivatives are lossy and downsampled, not byte-identical; unchanged originals preserve full source quality.

- `artifacts/music-artwork-20261206/optimized-1440-rem.png`
- `artifacts/music-artwork-20261206/optimized-1920-rem.png`
- `artifacts/music-artwork-20261206/optimized-1920-esdeath.png`
- `artifacts/music-artwork-20261206/original-1920-esdeath.png`
- `artifacts/music-artwork-20261206/detail-original.png`
- `artifacts/music-artwork-20261206/detail-optimized.png`

Existing desktop layout, image `object-fit: contain`, full composition, visible labels and controls are retained. Music tests also check 1280/1440/1808/1920 layouts across the existing themes.

## Reuse
Uses existing browser APIs and already-installed Pillow 12.2.0, no new library. References checked before implementation:
- [Native image decode](https://developer.mozilla.org/en-US/docs/Web/API/HTMLImageElement/decode)
- [Pillow WebP options](https://pillow.readthedocs.io/en/stable/handbook/image-file-formats.html#webp)
- [Pillow thumbnail/resampling](https://pillow.readthedocs.io/en/stable/reference/Image.html#PIL.Image.Image.thumbnail)

Generation: `python tools/prepare-music-artwork.py`. Original hash and lyric preservation checks and the regression test commands are recorded in the implementation handoff. Independent acceptance and live Pages deployment are separate; this report does not claim either.

## Regression results
```powershell
npx playwright test tests/music-artwork-performance.spec.js tests/music-library.spec.js tests/compact-player.spec.js tests/word-lyrics.spec.js tests/music-library-data.spec.js tests/local-lyrics.spec.js tests/word-lyrics-data.spec.js --workers=2 --retries=0
```
Final run: **54 passed (48.1s)**. TDD initial artwork run: three expected failures before the derivative/thumbnail implementation. Word-data regression also failed before new source timing was added. An interim lyric run had 18 pass / 2 fail because old tests expected Stay Alive to remain plain text; the real-cache test now verifies its genuine word timing, while the plain-text scroll-reset test keeps every assertion with an explicit prior plain-text fixture. Final run retains both paths.

Additional checks: `git diff --check` passed; all 53 original image SHA-256 values matched the manifest; no original background/Re:0 artwork path was modified; all original verified lyric text/source/version fields and all prior 14 word-timed records remained unchanged. Chromium only was exercised; live GitHub Pages has not received these local changes.
