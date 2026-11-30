#!/usr/bin/env python3
"""Join the frames drawn by make_gif.mjs into a looping GIF. Needs Pillow.

    python scripts/assemble_gif.py <frames folder> <out.gif> <width>
"""

import json
import sys
from itertools import combinations
from pathlib import Path

from PIL import Image


def rgb(colour):
    return tuple(int(colour[i : i + 2], 16) for i in (1, 3, 5))


def mix(a, b, share):
    return tuple(round(x + (y - x) * share) for x, y in zip(a, b))


def palette_for(colours):
    """One palette for every frame, so that colours do not flicker. It is built from the exact colours of the parties,
    which a palette taken from the picture would lose where a party covers little of it, and their mixes at edges."""
    parties = [rgb(c) for c in colours]
    white, page = (255, 255, 255), rgb("#f6f3ec")
    entries = [page, white, *parties]
    # greys for text, stopping short of the light colours so that the background stays pure
    entries += [(v, v, v) for v in range(0, 240, 6)]
    entries += [mix(c, white, share) for c in parties for share in (0.2, 0.4, 0.6, 0.8)]
    entries += [mix(c, page, 0.5) for c in parties]
    entries += [mix(a, b, 0.5) for a, b in combinations(parties, 2)]
    entries = list(dict.fromkeys(entries))[:256]
    palette = Image.new("P", (1, 1))
    palette.putpalette([v for colour in entries + [page] * (256 - len(entries)) for v in colour])
    return palette


def main():
    folder, out, width = Path(sys.argv[1]), Path(sys.argv[2]), int(sys.argv[3])
    data = json.loads((folder / "frames.json").read_text(encoding="utf-8"))
    images = []
    palette = palette_for(data["colors"])
    for frame in data["frames"]:
        image = Image.open(folder / frame["file"]).convert("RGB")
        image = image.resize((width, round(width * image.height / image.width)), Image.LANCZOS)
        images.append(image.quantize(palette=palette, dither=Image.Dither.NONE))
    out.parent.mkdir(parents=True, exist_ok=True)
    images[0].save(
        out,
        save_all=True,
        append_images=images[1:],
        duration=[frame["ms"] for frame in data["frames"]],
        loop=0,
        optimize=True,
        disposal=1,
    )
    print(f"{out} ({images[0].width} x {images[0].height}, {out.stat().st_size / 1e6:.1f} MB)")


if __name__ == "__main__":
    main()
