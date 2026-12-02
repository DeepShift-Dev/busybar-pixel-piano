#!/usr/bin/env python3
"""
Makes Pixel Piano's sounds: one short note for each of the piano's 24 keys, src/sounds/n00.snd (the lowest C) to n23.snd.

    python3 tools/make_sounds.py

A .snd file is plain sound samples with no header: 16-bit, little-endian, one channel, 44100 a second (what the
BUSY Bar firmware's own converter, scripts/audio.py, writes). The notes are computed outright from their pitch;
nothing else is needed, not even the firmware.

The lowest key is middle C (C4, 261.63 Hz) and the highest the B of the octave above (B5, 987.77 Hz), in equal
temperament from A4 = 440 Hz: low enough to sound like a piano's middle, high enough for a small speaker. Each note
is a struck string of sorts: its pitch and a few overtones that die away, the higher ones sooner.

Every note lasts 0.25 s (src/sound.ts counts on that), which makes 22,050 bytes a note and 529 KB in all. The
first version lasted 0.30 s with each overtone dying away more slowly; this one dies away faster in proportion,
so it reaches the same quiet level as before, 50 ms sooner. The BUSY Bar plays only 16-bit mono at 44,100 Hz, so
the length is the one thing to save on.
"""

import math
import struct
from pathlib import Path

RATE = 44100
OUT = Path(__file__).resolve().parent.parent / "src/sounds"

KEYS = 24
SECONDS = 0.25
A4 = 440.0
# Middle C is nine semitones below A4.
LOWEST = A4 * 2 ** (-9 / 12)

# The overtones of a note: (how many times the pitch, how loud, how fast it dies away per second).
PARTIALS = ((1, 1.0, 8.4), (2, 0.45, 12.0), (3, 0.22, 16.8), (4, 0.10, 21.6), (5, 0.05, 26.4))


def pitch(key):
    """The pitch of a key in Hz: each key is a twelfth root of two above the one before."""
    return LOWEST * 2 ** (key / 12)


def note(hz, volume=0.6):
    count = int(RATE * SECONDS)
    attack, release = int(RATE * 0.004), int(RATE * 0.03)
    samples = []
    for i in range(count):
        t = i / RATE
        wave = sum(level * math.exp(-decay * t) * math.sin(2 * math.pi * hz * times * t) for times, level, decay in PARTIALS)
        # A soft start and end, so a note neither clicks in nor is cut off.
        envelope = min(1.0, i / attack, (count - i) / release)
        samples.append(envelope * wave)
    # Every note is as loud as the next: its highest peak is brought to the same level.
    peak = max(abs(value) for value in samples)
    return [volume * value / peak for value in samples]


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    total = 0
    for key in range(KEYS):
        samples = note(pitch(key))
        data = b"".join(struct.pack("<h", int(max(-1.0, min(1.0, value)) * 32767)) for value in samples)
        (OUT / f"n{key:02d}.snd").write_bytes(data)
        total += len(data)
        print(f"  src/sounds/n{key:02d}.snd: {pitch(key):7.2f} Hz, {len(samples) / RATE:.2f} s, {len(data)} bytes")
    print(f"  {KEYS} notes, {total} bytes in all")


if __name__ == "__main__":
    main()
