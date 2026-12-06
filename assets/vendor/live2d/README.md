# Pinned local Live2D runtime dependencies

These are unmodified local copies of the exact versions previously loaded from jsDelivr. This removes the two external script requests; it does not upgrade the runtime, add a CDN fallback, or change the model, Cubism Core or UI.

| Package | Version | Distribution | Upstream | License |
|---|---|---|---|---|
| pixi.js | 6.5.10 | `pixi-6.5.10.min.js` | [pixijs/pixijs](https://github.com/pixijs/pixijs) | MIT, `pixi-6.5.10.LICENSE.txt` |
| pixi-live2d-display | 0.4.0 | `cubism4-0.4.0.min.js` | [guansss/pixi-live2d-display](https://github.com/guansss/pixi-live2d-display) | MIT, `pixi-live2d-display-0.4.0.LICENSE.txt` |

`SOURCES.json` records the exact version-pinned download URLs, byte counts and SHA-256 hashes of both distributions and their original license files. Existing local `live2d-widget-v3-main/Core` and `assets/live2d/tutu` are separate dependencies and remain unchanged.

Offline regression blocks all external requests and checks real nontransparent rendered pixels. Model/WebGL failures still use the existing UI message; the console now retains model context and the original exception, and script-load errors include their source URL. This removes a reproduced CDN failure mode without claiming the user's original browser failure was independently identified.
