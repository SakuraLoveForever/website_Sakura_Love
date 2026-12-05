# Editorial project image sources

Verified on 2026-12-05 against the observed default-branch HEAD of each corresponding public repository. Downloaded images are unmodified original bytes, not generated previews. Existing image names and project text are preserved.

## Result

- 10 projects, 24 images (previously 19). Three existing images updated, five README interface screenshots added, 15 images byte-identical to current upstream, one historical website capture retained.
- Every repository-hosted image was checked against its Git tree blob SHA-1 and its downloaded SHA-256. The Anime README attachment was downloaded from its current README link and checked by SHA-256.
- The site and `launcher/publish/` copies are byte-identical. Complete before/after hashes, downloaded bytes, repository trees and README evidence are recorded in `artifacts/project-images-20261205/`.

## Repository status

| Project | Repository / observed default branch commit | Image outcome |
| --- | --- | --- |
| MacroFlowStudio | [MacroFlowStudio-Releases](https://github.com/SakuraLoveForever/MacroFlowStudio-Releases/tree/b6c794c1f57b6b7e3a25a4299de67324460873b6) · `main` · `b6c794c1f57b6b7e3a25a4299de67324460873b6` | 5 unchanged, 1 added |
| 卷里山河，心头月色 | [Life-Insights](https://github.com/SakuraLoveForever/Life-Insights/tree/2b1b6ac2c5e5ae369db5e21809e6080b4ac806d7) · `main` · `2b1b6ac2c5e5ae369db5e21809e6080b4ac806d7` | 1 retained-unverified |
| 心灵鸡汤 - 互动语录 | [soul_quotes_archive](https://github.com/SakuraLoveForever/soul_quotes_archive/tree/1d5655cc057312151ea7ea200d8e020a5c85802e) · `main` · `1d5655cc057312151ea7ea200d8e020a5c85802e` | 2 unchanged |
| Kindle笔记导出工具 | [kindle_notes_exporter](https://github.com/SakuraLoveForever/kindle_notes_exporter/tree/3768064b0811462ea3fbce1c6eb0e0804f153728) · `main` · `3768064b0811462ea3fbce1c6eb0e0804f153728` | 1 unchanged |
| 电脑守护精灵 | [PC_System_Auto_Scripts](https://github.com/SakuraLoveForever/PC_System_Auto_Scripts/tree/73d2db711e01636989df061363ed20102fe0204d) · `main` · `73d2db711e01636989df061363ed20102fe0204d` | 3 unchanged |
| FileGo | [FileGo](https://github.com/SakuraLoveForever/FileGo/tree/2237a2390e3ec55713addb07b517b903bbe39b37) · `main` · `2237a2390e3ec55713addb07b517b903bbe39b37` | 2 unchanged |
| AppCounter | [AppCounter](https://github.com/SakuraLoveForever/AppCounter/tree/92733421dae3a2fe89dad604140659b64a31d6f0) · `master` · `92733421dae3a2fe89dad604140659b64a31d6f0` | 1 updated |
| YouTube取消点赞脚本 | [youtube_unlike_delete_script](https://github.com/SakuraLoveForever/youtube_unlike_delete_script/tree/f6ff27cf933eccdc3c1aedad1368ae6c4f952638) · `main` · `f6ff27cf933eccdc3c1aedad1368ae6c4f952638` | 1 updated |
| auto_clean | [auto_clean](https://github.com/SakuraLoveForever/auto_clean/tree/1859c12730c963993fad9bb2bcfe9bf885235d81) · `master` · `1859c12730c963993fad9bb2bcfe9bf885235d81` | 1 updated, 4 added |
| AI 追番助手 | [Anime](https://github.com/SakuraLoveForever/Anime/tree/e821195bdf7c748a900a13d86645fd5918338a49) · `main` · `e821195bdf7c748a900a13d86645fd5918338a49` | 2 unchanged |

## Retained and excluded sources

- **Life-Insights:** the corresponding repository is verified. Its current README and recursive tree contain no interface screenshot; only historical character artwork exists under `assets/`. `life-insights.webp` remains the earlier website capture, not a freshly downloaded or current-commit-verified screenshot. Do not treat its age or current deployed-page appearance as verified.
- **YouTube:** the owner repository `youtube_unlike_delete_script` README links the exact existing Greasy Fork listing. The former Greasy Fork image is replaced by `docs/images/youtube-unlike-preview.png`, the current README interface preview. The project destination remains unchanged.
- **Anime:** `pic/1.png` remains in the current tree; the second image remains the attachment linked by the current README. Attachment URLs cannot be commit-pinned, so the containing README commit is recorded above. Both downloads are byte-identical to the previous local images.
- Added MacroFlowStudio `workflows.png` and auto_clean logs, application-cache, RAMMap and settings pages because the current READMEs explicitly show these interfaces. Excluded logos, character artwork, design mockups, state-test captures and dependency assets.
- No library or application source code is redistributed. These are the site owner's project screenshots; no new dependency or license compatibility layer was introduced. GitHub repository metadata reports no detected SPDX license; the YouTube README declares MIT.

## Per-image provenance and SHA-256

| Local file | Exact source | SHA-256 | Outcome |
| --- | --- | --- | --- |
| `macroflow-scripts.png` | [source](https://github.com/SakuraLoveForever/MacroFlowStudio-Releases/blob/b6c794c1f57b6b7e3a25a4299de67324460873b6/screenshots/scripts.png) | `6c8124d87c62cf53b5a86ec8ae8e49682987d58d744b3181a96f68dae69c6e52` | unchanged |
| `macroflow-workflows.png` | [source](https://github.com/SakuraLoveForever/MacroFlowStudio-Releases/blob/b6c794c1f57b6b7e3a25a4299de67324460873b6/screenshots/workflows.png) | `8a30a22be5aa6c9940ff1e926c157585b989a6b5f64c21826a711b7607c97ce9` | added |
| `macroflow-modules.png` | [source](https://github.com/SakuraLoveForever/MacroFlowStudio-Releases/blob/b6c794c1f57b6b7e3a25a4299de67324460873b6/screenshots/modules.png) | `593228e54b7435efd247154b952b5a1d9ebea564c236a5e509b02bc48257e28b` | unchanged |
| `macroflow-plugins.png` | [source](https://github.com/SakuraLoveForever/MacroFlowStudio-Releases/blob/b6c794c1f57b6b7e3a25a4299de67324460873b6/screenshots/plugins.png) | `b10787f5c12458f2007e5c3efb863903accc30ec56ac429a76bc5e9b489759ed` | unchanged |
| `macroflow-logs.png` | [source](https://github.com/SakuraLoveForever/MacroFlowStudio-Releases/blob/b6c794c1f57b6b7e3a25a4299de67324460873b6/screenshots/logs.png) | `1272e113869cfdeb11c3e1416688c71102eeefe4b88d751116d7b5f73a3d9b44` | unchanged |
| `macroflow-settings.png` | [source](https://github.com/SakuraLoveForever/MacroFlowStudio-Releases/blob/b6c794c1f57b6b7e3a25a4299de67324460873b6/screenshots/settings.png) | `b250971c9ae3f9fdeeda75a3c4dc3693b2b5c6e41010ee50440e666db1ff03f1` | unchanged |
| `life-insights.webp` | [source](https://sakuraloveforever.github.io/Life-Insights/) | `3730d626f7bc1026bb21ff9c77382a842c674444da2aef8adcb6481ade720f35` | retained-unverified |
| `soul-quotes.png` | [source](https://github.com/SakuraLoveForever/soul_quotes_archive/blob/1d5655cc057312151ea7ea200d8e020a5c85802e/assets/preview.png) | `bebfdf95aa04bae2a39741a3d196219338ba6d0ee91a384143c6afbba78f05e2` | unchanged |
| `soul-quotes-detail.png` | [source](https://github.com/SakuraLoveForever/soul_quotes_archive/blob/1d5655cc057312151ea7ea200d8e020a5c85802e/assets/preview-detail.png) | `605535d8c321a13824da3b672ee495c77c4cfa7ecc49c6ef8dd398e7a181339d` | unchanged |
| `kindle-notes.png` | [source](https://github.com/SakuraLoveForever/kindle_notes_exporter/blob/3768064b0811462ea3fbce1c6eb0e0804f153728/docs/images/kindle-preview.png) | `d4818dba385863da5383c0fb2bd0b2eb8cc90f309d6196399b763e454c62ddad` | unchanged |
| `pc-guardian-startup.png` | [source](https://github.com/SakuraLoveForever/PC_System_Auto_Scripts/blob/73d2db711e01636989df061363ed20102fe0204d/docs/images/startup-page.png) | `3c15754c42be156dbbba0b8412564a7d07df4a4a1ef539e1bad9ac0745268f74` | unchanged |
| `pc-guardian-power.png` | [source](https://github.com/SakuraLoveForever/PC_System_Auto_Scripts/blob/73d2db711e01636989df061363ed20102fe0204d/docs/images/power-page.png) | `af99be91059114a3c1f249a9688e56725e9e1aceb4a0033e227d99cc27c11823` | unchanged |
| `pc-guardian-settings.png` | [source](https://github.com/SakuraLoveForever/PC_System_Auto_Scripts/blob/73d2db711e01636989df061363ed20102fe0204d/docs/images/settings-page.png) | `8e1f9d5961706fa53270729f244d320d5041894e694eb596f0906b01fd8515ba` | unchanged |
| `filego.png` | [source](https://github.com/SakuraLoveForever/FileGo/blob/2237a2390e3ec55713addb07b517b903bbe39b37/screenshots/main-window.png) | `cd7f7763f05feb8514f5b2ef383a98ef7f183181545a0a349d13c146343169a4` | unchanged |
| `filego-task-dialog.png` | [source](https://github.com/SakuraLoveForever/FileGo/blob/2237a2390e3ec55713addb07b517b903bbe39b37/screenshots/task-dialog.png) | `36b9479e6eaafdde3a130d5142dd1f645e0a51df4e0917ac7b66979e56defce7` | unchanged |
| `appcounter.png` | [source](https://github.com/SakuraLoveForever/AppCounter/blob/92733421dae3a2fe89dad604140659b64a31d6f0/screenshots/app-screenshot.png) | `17b997a99e6120b23ecad3278df2d1aed5c7827a5555f97847c7e98f7d608caf` | updated |
| `youtube-unlike.png` | [source](https://github.com/SakuraLoveForever/youtube_unlike_delete_script/blob/f6ff27cf933eccdc3c1aedad1368ae6c4f952638/docs/images/youtube-unlike-preview.png) | `5f96ba51f0b306718bece27cb5bc53a5c2d38c6a4385f3dd58c8e25c62d55288` | updated |
| `autoclean.png` | [source](https://github.com/SakuraLoveForever/auto_clean/blob/1859c12730c963993fad9bb2bcfe9bf885235d81/docs/images/autoclean-preview.png) | `20d55c1f72c2b8ff6eb29ea8b1ae11231b30fd53bc11b096bc601c32b9a34109` | updated |
| `autoclean-logs.png` | [source](https://github.com/SakuraLoveForever/auto_clean/blob/1859c12730c963993fad9bb2bcfe9bf885235d81/docs/images/autoclean-logs.png) | `72cda06e82217d5cc5c29d16f8ce9f282c991e3827f7bc148c8e72eef59a6f13` | added |
| `autoclean-app-cache.png` | [source](https://github.com/SakuraLoveForever/auto_clean/blob/1859c12730c963993fad9bb2bcfe9bf885235d81/docs/images/autoclean-app-cache.png) | `22c9dbdd4da4237a9c6f1b736cdf2d5a484ab299756eaa4cfaa1bf4dd1c46507` | added |
| `autoclean-rammap.png` | [source](https://github.com/SakuraLoveForever/auto_clean/blob/1859c12730c963993fad9bb2bcfe9bf885235d81/docs/images/autoclean-rammap.png) | `f118bc11d49358200751034a2279ff51b98403c3ab5cbbcfc67c00fedd6d1511` | added |
| `autoclean-settings.png` | [source](https://github.com/SakuraLoveForever/auto_clean/blob/1859c12730c963993fad9bb2bcfe9bf885235d81/docs/images/autoclean-settings.png) | `b46ac0693ae65c68e6d77a721ba369ed5ea6f8d94935cbf1c917d774981ab239` | added |
| `anime.png` | [source](https://github.com/SakuraLoveForever/Anime/blob/e821195bdf7c748a900a13d86645fd5918338a49/pic/1.png) | `048138c828fa16a36bcff0f30ecbf74e7351836f5c7acfe311f8fbac68d47281` | unchanged |
| `anime-readme.png` | [source](https://github.com/user-attachments/assets/ee20b1fb-3088-4193-ad52-da9d974d7311) | `0ae5573e67a075997fdf37aa4a921ab4daf5c21d0c50bb028436d1816025daeb` | unchanged |
