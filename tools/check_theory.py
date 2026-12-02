#!/usr/bin/env python3
"""
Checks Pixel Piano's notes a second way, sharing no code and no method with the app.

    KEYS_THEORY_DUMP=dump.json node --test tests/theory.test.ts   (writes every scale and chord on every root)
    python3 tools/check_theory.py dump.json

The app spells notes by counting letters up from the root (src/theory.ts). This script gets the same notes from
key signatures instead: the order of sharps (F C G D A E B) and of flats (B E A D G C F) gives the fifteen major
keys; a mode is its parent major key started on another note; harmonic and melodic minor raise notes of the
natural minor. Where both methods give the same names for every root, a slip in either would show.

It also reads every name the app produced back into a piano key with its own reader, and checks the keys against
tables of semitones typed here by hand.
"""

import json
import sys

LETTERS = "CDEFGAB"
NATURAL = {"C": 0, "D": 2, "E": 4, "F": 5, "G": 7, "A": 9, "B": 11}


def key_of(name):
    """The piano key (0 to 11) a note name stands for."""
    return (NATURAL[name[0]] + name.count("#") - name[1:].count("b")) % 12


def raised(name):
    """A note one semitone higher under the same letter: Eb to E, E to E#, F# to F##."""
    return name[:-1] if name.endswith("b") else name + "#"


# ---- the fifteen major keys, from their key signatures

SHARPS = "FCGDAEB"
FLATS = "BEADGCF"
SHARP_KEYS = ["C", "G", "D", "A", "E", "B", "F#", "C#"]
FLAT_KEYS = ["C", "F", "Bb", "Eb", "Ab", "Db", "Gb", "Cb"]


def major_key(tonic):
    if tonic in SHARP_KEYS:
        bent, mark = SHARPS[: SHARP_KEYS.index(tonic)], "#"
    else:
        bent, mark = FLATS[: FLAT_KEYS.index(tonic)], "b"
    start = LETTERS.index(tonic[0])
    return [letter + (mark if letter in bent else "") for letter in (LETTERS[(start + n) % 7] for n in range(7))]


MAJOR_KEYS = {tonic: major_key(tonic) for tonic in SHARP_KEYS + FLAT_KEYS[1:]}

# Which note of its parent major key each mode starts on (0 the tonic).
MODE_STARTS = {"major": 0, "dorian": 1, "phrygian": 2, "lydian": 3, "mixolydian": 4, "minor": 5, "locrian": 6}


def mode(root, name):
    """A mode on a root, from the major key it belongs to, and how many sharps or flats that key has."""
    start = MODE_STARTS[name]
    for notes in MAJOR_KEYS.values():
        if notes[start] == root:
            return notes[start:] + notes[:start], sum(len(n) - 1 for n in notes)
    return None, None


def by_signature(root, name):
    if name in MODE_STARTS:
        return mode(root, name)
    notes, count = mode(root, "minor")
    if notes is None:
        return None, None
    if name == "harmonic":
        return notes[:6] + [raised(notes[6])], count
    if name == "melodic":
        return notes[:5] + [raised(notes[5]), raised(notes[6])], count
    if name == "minpent":
        return [notes[n] for n in (0, 2, 3, 4, 6)], count
    return None, None


# ---- semitones above the root, typed by hand

SEMITONES = {
    "major": "0 2 4 5 7 9 11", "minor": "0 2 3 5 7 8 10", "harmonic": "0 2 3 5 7 8 11", "melodic": "0 2 3 5 7 9 11",
    "dorian": "0 2 3 5 7 9 10", "phrygian": "0 1 3 5 7 8 10", "lydian": "0 2 4 6 7 9 11",
    "mixolydian": "0 2 4 5 7 9 10", "locrian": "0 1 3 5 6 8 10", "majpent": "0 2 4 7 9", "minpent": "0 3 5 7 10",
    "blues": "0 3 5 6 7 10", "phrygdom": "0 1 4 5 7 8 10", "whole": "0 2 4 6 8 10",
    "maj": "0 4 7", "min": "0 3 7", "dim": "0 3 6", "aug": "0 4 8", "sus2": "0 2 7", "sus4": "0 5 7",
    "7": "0 4 7 10", "maj7": "0 4 7 11", "min7": "0 3 7 10", "m7b5": "0 3 6 10", "dim7": "0 3 6 9",
    "6": "0 4 7 9", "min6": "0 3 7 9", "mMaj7": "0 3 7 11", "maj7#5": "0 4 8 11",
}

# What a chord symbol's ending says the chord is.
SYMBOLS = {"": "maj", "m": "min", "dim": "dim", "aug": "aug", "7": "7", "maj7": "maj7", "m7": "min7",
           "m7b5": "m7b5", "dim7": "dim7", "mM7": "mMaj7", "+M7": "maj7#5"}


def main():
    entries = json.load(open(sys.argv[1]))
    checks, failures, compared = 0, [], 0

    def check(what, got, want):
        nonlocal checks
        checks += 1
        if got != want:
            failures.append(f"{what}: got {got}, expected {want}")

    for entry in entries:
        names = entry["names"]
        what = f'{names[0]} {entry["id"]}'
        keys = [key_of(name) for name in names]
        if entry["type"] in ("scale", "chord"):
            check(f"{what}: root is the key asked for", keys[0], entry["pc"])
            check(f"{what}: semitones", " ".join(str((k - keys[0]) % 12) for k in keys), SEMITONES[entry["id"]])
        if entry["type"] == "scale":
            expected, count = by_signature(names[0], entry["id"])
            if entry["id"] in MODE_STARTS or entry["id"] in ("harmonic", "melodic", "minpent"):
                check(f"{what}: the root's name belongs to a real key", expected is not None, True)
            if expected is not None:
                compared += 1
                check(f"{what}: same notes as the key signature gives", names, expected)
                check(f"{what}: the key has at most six sharps or flats", count <= 6, True)
        if entry["type"] == "keychord":
            what = f'{entry["symbol"]} in {entry["id"]} on key {entry["pc"]}'
            root = names[0]
            check(f"{what}: the symbol starts with the root", entry["symbol"].startswith(root), True)
            kind = SYMBOLS.get(entry["symbol"][len(root):])
            check(f"{what}: a known chord", kind is not None, True)
            if kind is not None:
                check(f"{what}: its notes are that chord", " ".join(str((k - keys[0]) % 12) for k in keys), SEMITONES[kind])
                third = (keys[1] - keys[0]) % 12
                check(f"{what}: numeral's case says major or minor third", entry["numeral"].islower(), third == 3)

    if failures:
        print(f"{len(failures)} of {checks} checks FAILED:")
        for failure in failures[:40]:
            print("  " + failure)
        sys.exit(1)
    print(f"All {checks} checks passed; {compared} scales compared note for note with their key signatures.")


if __name__ == "__main__":
    main()
