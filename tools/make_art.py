#!/usr/bin/env python3
"""
Draws Pixel Piano's animations (every .anim under src/animations) and, with --icons, its two app icons.

    python3 tools/make_art.py [--sheets <folder>]
    python3 tools/make_art.py --icons [--icon-sheet <picture.png>]

    intro       the app opens: the keyboard lights up key by key from left to right (as large as the display)

The first launch's cards picture their buttons with still pictures drawn by the app itself (src/buttons.ts, the
contest project's shared button patterns), so they need no animation here.

Everything is drawn by this code, pixel by pixel. The frames are packed with the BUSY Bar firmware's own encoder
(scripts/seq2anim.py of github.com/busy-app/busybar-firmware), so the script needs those scripts and Pillow:

    BUSY_FIRMWARE_SCRIPTS=<path to busybar-firmware/scripts> python3 tools/make_art.py

--sheets also writes each animation as one enlarged picture, a frame after another, to look at without a bar.

--icons writes src/appmeta/icon_front_8x8.png (three piano keys in ivory and slate, the root lit orange and a note
aqua, each colour in three tones lit from the top right) and icon_back_11x11.png (the same keys in one grey,
#888888). It needs only Pillow. --icon-sheet also writes the icons there before and after, side by side.

Why animation files: the firmware plays a .anim by itself, 25 frames a second, while the app only names the file.
"""

import json
import math
import os
import sys
import tempfile
import types
from pathlib import Path

from PIL import Image

HERE = Path(__file__).resolve().parent
APP = HERE.parent
ENCODER = Path(os.environ.get("BUSY_FIRMWARE_SCRIPTS", APP.parent / ".tools/firmware-encoder/scripts"))
OUT = APP / "src/animations"

FPS = 25
CLEAR = (0, 0, 0, 0)
# The app's own colors (src/views.ts): an unlit key, a note, the root, the key that sounds.
COLORS = {
    "w": "#383838", "n": "#28C8FF", "r": "#FF7814", "p": "#FFFFFF",
    "W": "#FFFFFF", "g": "#909090", "d": "#505050", "m": "#1470A0",
}


def color(letter):
    h = COLORS[letter].lstrip("#")
    return (int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16), 255)


class Frame:
    """One frame: a grid of letters, '.' for nothing (what is under the animation shows through)."""

    def __init__(self, width, height, fill="."):
        self.width, self.height = width, height
        self.cells = [[fill] * width for _ in range(height)]

    def dot(self, x, y, letter):
        if 0 <= x < self.width and 0 <= y < self.height:
            self.cells[y][x] = letter
        return self

    def box(self, x, y, width, height, letter):
        for yy in range(y, y + height):
            for xx in range(x, x + width):
                self.dot(xx, yy, letter)
        return self

    def rows(self, text, dx=0, dy=0, letter=None):
        """Paints a picture written as rows of letters; '.' leaves what is there."""
        for y, row in enumerate(text.strip("\n").split("\n")):
            for x, mark in enumerate(row):
                if mark != ".":
                    self.dot(x + dx, y + dy, letter or mark)
        return self

    def image(self):
        im = Image.new("RGBA", (self.width, self.height), CLEAR)
        for y, row in enumerate(self.cells):
            for x, letter in enumerate(row):
                if letter != ".":
                    im.putpixel((x, y), color(letter))
        return im


# ---------------------------------------------------------------- the opening
#
# The piano exactly as the app draws it (src/piano.ts), so that when the animation ends and the app's own display
# takes its place, the keyboard does not move. A light runs over the 24 keys from the lowest to the highest, a key a frame;
# each key glows on for a few frames behind it, and every C is orange as it passes. Above, the app's name.

SCREEN = (72, 16)
PIANO_Y, PIANO_LEFT, BLACK_ROWS = 8, 2, 5
WHITE = [0, 2, 4, 5, 7, 9, 11]
HAS_BLACK = [True, True, False, True, True, True, False]

NAME = """
WWW..WWW.W..W.WWWW.W.......WWW..WWW..WW..W..W..WW.
W..W..W..W..W.W....W.......W..W..W..W..W.WW.W.W..W
WWW...W...WW..WWW..W.......WWW...W..WWWW.W.WW.W..W
W.....W..W..W.W....W.......W.....W..W..W.W..W.W..W
W....WWW.W..W.WWWW.WWWW....W....WWW.W..W.W..W..WW.
"""


def piano(frame, lit):
    """lit: key (0 to 23) -> the letter of its color."""
    for white in range(14):
        key = 12 * (white // 7) + WHITE[white % 7]
        x = PIANO_LEFT + white * 5
        frame.box(x, PIANO_Y, 4, BLACK_ROWS, "w")
        frame.box(x, PIANO_Y + BLACK_ROWS, 4, 8 - BLACK_ROWS, lit.get(key, "w"))
    for white in range(14):
        if not HAS_BLACK[white % 7]:
            continue
        key = 12 * (white // 7) + WHITE[white % 7] + 1
        x = PIANO_LEFT + white * 5 + 3
        for dx in range(3):
            for dy in range(BLACK_ROWS):
                # An unlit black key is dark: nothing is drawn where it is.
                frame.cells[PIANO_Y + dy][x + dx] = lit.get(key, ".")


def intro():
    frames = []
    run = 31  # frames in which the light runs: a key a frame, six more for its glow to pass the last key, one at rest
    for t in range(run):
        f = Frame(*SCREEN)
        f.rows(NAME, PIANO_LEFT, 0, "r" if t < 4 else "W")
        lit = {}
        for behind, letter in ((0, "p"), (1, "n"), (2, "n"), (3, "n"), (4, "m"), (5, "m")):
            key = t - behind
            if 0 <= key < 24:
                lit[key] = "r" if key % 12 == 0 and behind > 0 else letter
        piano(f, lit)
        frames.append(f)
    # It ends on the keyboard at rest: the app's own display takes over from there, its piano in the same place.
    return frames, []


WIDE = {"intro": intro}

# ---------------------------------------------------------------- packing


def encoder():
    """The firmware's converter. Its command line part wants colorlog, which the converter itself does not use."""
    sys.modules.setdefault("colorlog", types.ModuleType("colorlog"))
    sys.path.insert(0, str(ENCODER))
    try:
        from seq2anim import BSBAnimConverter
    except ImportError as e:
        raise SystemExit(f"The firmware's encoder was not found in {ENCODER} ({e}). Set BUSY_FIRMWARE_SCRIPTS.")
    return BSBAnimConverter()


def save_anim(convert, name, frames, sections):
    OUT.mkdir(parents=True, exist_ok=True)
    path = OUT / f"{name}.anim"
    with tempfile.TemporaryDirectory(prefix="keys-art-") as tmp:
        folder = Path(tmp)
        for i, frame in enumerate(frames):
            frame.image().save(folder / f"frame_{i}.png")
        meta = {"fps": FPS, "color_mode": "argb8888", "sections": [{"name": n, "start": a, "end": b} for n, a, b in sections]}
        (folder / "meta.json").write_text(json.dumps(meta))
        convert.convert_dir(folder, path)
    print(f"  {path.relative_to(APP)}: {len(frames)} frames, {path.stat().st_size} bytes")


def save_sheet(folder, name, frames, scale, step, per_row):
    """Every `step`-th frame on dark grey, enlarged, `per_row` to a row."""
    shown = frames[::step]
    width, height = shown[0].width, shown[0].height
    rows = math.ceil(len(shown) / per_row)
    sheet = Image.new("RGBA", (per_row * (width + 1) * scale, rows * (height + 1) * scale), (40, 40, 40, 255))
    for i, frame in enumerate(shown):
        im = Image.new("RGBA", (width, height), (0, 0, 0, 255))
        im.alpha_composite(frame.image())
        sheet.paste(im.resize((width * scale, height * scale), Image.NEAREST), ((i % per_row) * (width + 1) * scale, (i // per_row) * (height + 1) * scale))
    folder.mkdir(parents=True, exist_ok=True)
    sheet.save(folder / f"{name}.png")


# ---------------------------------------------------------------- the app icons
#
# A piece of the piano's keyboard, as the app shows it: three white keys and the two black keys between them, the
# first white key lit orange (the root) and the last aqua (a note), on their lower part, where the finger goes.
# BUSY's rules: the front icon 8x8, a filled object on a clear background, each material in three tones lit from the
# top right (highlight on the top and right, shadow on the bottom and left); the back icon 11x11 in one grey.

ICON_FRONT = APP / "src/appmeta/icon_front_8x8.png"
ICON_BACK = APP / "src/appmeta/icon_back_11x11.png"
# Each material: highlight, base, shadow. The front face of each key (its bottom row) is its shadow.
ICON_TONES = {
    "I": (255, 255, 250), "i": (200, 198, 186), "j": (112, 108, 98),     # ivory: the white keys
    "E": (116, 128, 156), "e": (58, 64, 82), "f": (26, 28, 38),         # ebony, a cool slate: the black keys
    "O": (255, 196, 120), "o": (255, 120, 20), "q": (150, 60, 0),        # the root's orange (the app's #FF7814)
    "A": (170, 240, 255), "a": (40, 200, 255), "b": (10, 100, 150),      # a note's aqua (the app's #28C8FF)
}
# Columns: white key, black key (2), white key (2), black key (2), white key. The lower part: three white keys of
# 2 px with a 1 px gap. Each key is lit on its right column and shaded on its bottom row.
FRONT_ICON = (
    "ieEiIeEI",
    "ieEiIeEI",
    "ieEiIeEI",
    "ieEiIeEI",
    "iffiIffI",
    "oO.iI.aA",
    "oO.iI.aA",
    "qq.jj.bb",
)
# The same keys in one grey, the black keys left clear between the white ones.
BACK_ICON = (
    "##...#...##",
    "##...#...##",
    "##...#...##",
    "##...#...##",
    "##...#...##",
    "##...#...##",
    "###.###.###",
    "###.###.###",
    "###.###.###",
    "###.###.###",
    "###.###.###",
)
BACK_GREY = (0x88, 0x88, 0x88)


def icon(rows, tones):
    img = Image.new("RGBA", (len(rows[0]), len(rows)), CLEAR)
    for y, row in enumerate(rows):
        for x, mark in enumerate(row):
            if mark != ".":
                img.putpixel((x, y), (*tones[mark], 255))
    return img


def icon_sheet(path, tiles):
    """The icons side by side at 8x on black, each named under it, to compare."""
    from PIL import ImageDraw

    scale, gap = 8, 32
    width = sum(t.width * scale + gap for _, t in tiles) + gap
    sheet = Image.new("RGBA", (width, 11 * scale + 44), (0, 0, 0, 255))
    draw = ImageDraw.Draw(sheet)
    x = gap
    for name, tile in tiles:
        sheet.alpha_composite(tile.resize((tile.width * scale, tile.height * scale), Image.NEAREST), (x, 12))
        draw.text((x, 11 * scale + 22), name, fill=(200, 200, 200, 255))
        x += tile.width * scale + gap
    path.parent.mkdir(parents=True, exist_ok=True)
    sheet.save(path)


def make_icons(sheet):
    front, back = icon(FRONT_ICON, ICON_TONES), icon(BACK_ICON, {"#": BACK_GREY})
    if sheet:
        old = [Image.open(f).convert("RGBA") for f in (ICON_FRONT, ICON_BACK)]
        icon_sheet(sheet, [("old front", old[0]), ("new front", front), ("old back", old[1]), ("new back", back)])
    front.save(ICON_FRONT)
    back.save(ICON_BACK)
    print(f"  {ICON_FRONT.relative_to(APP)}, {ICON_BACK.relative_to(APP)}")


def main():
    args = sys.argv[1:]
    if "--icons" in args:
        make_icons(Path(args[args.index("--icon-sheet") + 1]) if "--icon-sheet" in args else None)
        return
    sheets = Path(args[args.index("--sheets") + 1]) if "--sheets" in args else None
    convert = encoder()
    for name, draw in WIDE.items():
        frames, sections = draw()
        save_anim(convert, name, frames, sections)
        if sheets:
            save_sheet(sheets, name, frames, 4, 2, 3)


if __name__ == "__main__":
    main()
