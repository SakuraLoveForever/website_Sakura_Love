"""Build display artwork without touching originals. Requires Pillow with WebP support."""
import hashlib
import json
from pathlib import Path
import subprocess

from PIL import Image, ImageOps

ROOT = Path(__file__).resolve().parent.parent
DATA = ROOT / "assets/editorial/site-data.js"
OUTPUT = ROOT / "assets/music-artwork/display"
LONG_EDGE = 2560
QUALITY = 95


def main():
    source = DATA.read_text(encoding="utf-8")
    data = json.loads(subprocess.check_output([
        "node", "-e",
        "const fs=require('fs'),vm=require('vm'),ctx={window:{}};"
        "vm.runInNewContext(fs.readFileSync(process.argv[1],'utf8'),ctx);"
        "process.stdout.write(JSON.stringify(ctx.window.sakuraEditorialData));",
        str(DATA),
    ], text=True, encoding="utf-8"))
    records = []
    for group in data["musicGroups"]:
        displays = []
        for original in group["images"]:
            path = ROOT / original
            raw = path.read_bytes()
            with Image.open(path) as opened:
                image = ImageOps.exif_transpose(opened)
                original_size = image.size
                image.thumbnail((LONG_EDGE, LONG_EDGE), Image.Resampling.LANCZOS)
                display = OUTPUT / Path(original).relative_to("assets").with_suffix(".webp")
                display.parent.mkdir(parents=True, exist_ok=True)
                image.save(display, "WEBP", quality=QUALITY, method=6)
                # Several tiny JPEGs are already smaller than a high-quality WebP.
                # Keep those exact source bytes rather than degrade or enlarge them.
                if display.stat().st_size >= len(raw):
                    display.unlink()
                    display = path
                    display_size = original_size
                else:
                    display_size = image.size
            relative = display.relative_to(ROOT).as_posix()
            displays.append(relative)
            records.append({
                "original": original, "display": relative,
                "originalSha256": hashlib.sha256(raw).hexdigest(),
                "originalBytes": len(raw), "displayBytes": display.stat().st_size,
                "originalSize": original_size, "displaySize": display_size,
            })
        group["displayImages"] = displays
    # Preserve the independent quote collection and all original image mappings.
    marker = "window.sakuraEditorialQuotes ="
    DATA.write_text("window.sakuraEditorialData = " + json.dumps(data, ensure_ascii=False, indent=2)
                    + ";\n\n" + marker + source.split(marker, 1)[1], encoding="utf-8")
    OUTPUT.mkdir(parents=True, exist_ok=True)
    (OUTPUT / "manifest.json").write_text(json.dumps({
        "longEdge": LONG_EDGE, "quality": QUALITY, "format": "WebP",
        "resampling": "LANCZOS", "images": records,
    }, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"{len(records)} images: {sum(row['originalBytes'] for row in records):,} -> "
          f"{sum(row['displayBytes'] for row in records):,} bytes; originals unchanged")


if __name__ == "__main__":
    main()
