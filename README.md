# Pixel Piano

Which keys do I press? Pixel Piano turns the BUSY Bar's front display into a two-octave piano. Dial a root note
and a scale or chord, and the right keys light up: the root in orange and hollow, the other notes in solid aqua,
so the root stands out by shape as well as colour. For producers at the keyboard, and for anyone learning it. It works offline and sends nothing anywhere.

<img src="screenshots/front-1@8x.png" width="576" alt="Eb Dorian lit across two octaves">
<img src="screenshots/front-2@8x.png" width="576" alt="Chord ii of Eb Dorian, the rest of the key glowing dimly">
<img src="screenshots/back-1@8x.png" width="480" alt="The back display: notes, degrees and steps of the scale">

## Three pages

- **Scale:** 14 scales on any of the 12 roots: major, natural, harmonic and melodic minor, the modes, both
  pentatonics, blues, Phrygian dominant and whole tone. Every key of the scale lights, in both octaves.
- **Chord:** 15 chords, from triads to sevenths, sixths and suspended chords, each with all its inversions. The
  chord lights as you would play it.
- **Key:** the seven chords that belong to the scale, with their Roman numerals, as triads or sevenths. The
  chord is lit brightly and the rest of the key glows dimly behind it.

## Controls

| Control | Does |
|---|---|
| Wheel turn | Changes the underlined word: the root, the scale or chord, or the page |
| OK (press the wheel) | Moves the line to the next word: root, kind, page |
| Start/Pause | Plays the lit notes one by one, from the lowest up; each key turns white and its name shows as it sounds. Again: stop |
| Hold OK | Plays them the other way, from the highest down to the lowest. Again: stop |
| Hold Start/Pause | Chord page: the next inversion. Key page: opens that chord on the Chord page. Scale page: plays, as a press does |
| Back | Back to the Scale page (or to the Key page, for a chord opened from there); from Scale, leaves |

The back display shows a larger piano with each lit key's degree beside it (1, b3, 5: over a black key, under a white
one), every note's name, and on the Key page all seven chords at once. At its foot, the controls for that page:
presses on the first line, then holds and Back.

After the opening animation, a first launch shows five short tip cards, one control each, with a picture of that control's button: the wheel
(its ring lit to turn, its centre lit to press, amber to hold), the Start/Pause plate (amber when held). The control's
name on each card is drawn in blue, the colour every app of this author uses for a button's name. Any control moves on
to the next card and does nothing else; Back puts them away and stays in the app. Once the last card has shown or Back has ended them, they do not show
again (unless **Show tips** is set to Always); an app closed partway through the cards shows them again next time.

Every change is saved at once (then at most every 2 seconds while the wheel turns), so it is kept even when another
app is started. A setting changed in the web page shows within a few seconds.

## Settings

Set on the BUSY Bar (Apps, Pixel Piano, Setup) or in its web page.

- **Note names** (default: By key). By key spells every note the way its key does: one letter per step, so
  C minor has Eb and F# major has E#; a black-key root takes the name that gives the simpler key (Db major,
  C# minor). Sharps or Flats give every piano key one fixed name, as a piano roll does. Names are ASCII:
  `#`, `b`, and `##` / `bb` for doubles.
- **Sounds** (default: on). Start/Pause plays a short computed note for each key, middle C to the B above the next C.
- **Show tips** (default: Once). Once: the tips show the first time the app opens. Always: they show every time it
  opens.

## How it is built

The app is TypeScript for the BUSY Bar's JavaScript runtime. The music is data and pure functions, kept apart
from the displays so it can be tested on any computer.

| File | Job |
|---|---|
| `src/theory.ts` | Scales and chords as degree formulas (`1 b3 5 b7`), spelling, voicings, the chords of a key |
| `src/model.ts` | What every display shows for where the wheel stands |
| `src/input.ts` | What an input event means: a turn, a press or a hold |
| `src/controls.ts` | What each control does to that state |
| `src/hints.ts` | The tip cards: one after another, a control moves them on, and when they count as seen |
| `src/layout.ts`, `src/widths.ts` | Where the words go on the 72 px line, from the fonts' own widths |
| `src/piano.ts` | The piano as one XPM bitmap, built a row at a time and redrawn in a single element; the larger one on the back display |
| `src/views.ts`, `src/buttons.ts` | The display elements for the front and back displays; the tip cards' button pictures |
| `src/screen.ts` | Sends only what changed, one request at a time, the front display first; a new frame replaces the old one in a single request (what goes is moved off the display, then cleared), so the two never mix; carries on if the bar refuses a clear or a draw |
| `src/store.ts`, `src/throttle.ts`, `src/config.ts`, `src/sound.ts`, `src/later.ts` | Saved state and when to write it, settings, notes, timers |
| `shared/device.ts` | The five calls the app makes to the bar, as plain HTTP requests |
| `src/main.ts` | Wires the controls, displays, sound and saved state together |

The app talks to the bar through its own small client rather than busy-lib's full one, which loads all 52 of the
bar's API calls. That keeps the app within the default 128 KiB heap; the library is still used for its types.

### How it is checked

The tests run outside the bar on Node 24, which runs TypeScript as it is, with nothing to install but the project
itself. A second check of the music needs Python 3 and nothing else.

```sh
npm test                                                     # every test in tests/
KEYS_THEORY_DUMP=dump.json node --test tests/theory.test.ts  # also writes every scale and chord on every root
python3 tools/check_theory.py dump.json                      # the same notes rebuilt a second way
```

| Test | Checks |
|---|---|
| `tests/theory.test.ts` | Interval formulas, whole and half step patterns, 80 spellings typed from a theory book, every inversion of every chord and every chord of every key |
| `tests/controls.test.ts` | Every control on every page, Back's path through the pages, saved data read back, including saved data gone wrong |
| `tests/input.test.ts`, `tests/hints.test.ts` | What each input event means; the tip cards' order, the wheel's guard, and when they count as seen |
| `tests/layout.test.ts` | Every name fits, every line sits under its word, no degrees touch, every tip card fits beside its picture |
| `tests/screen.test.ts` | The display helper against a stand-in bar that refuses clears and draws |

`check_theory.py` shares no code with the app: it builds the major keys from the order of sharps and flats and
compares 120 scales note for note.

### Art and sounds

Everything is drawn or computed by the scripts in `tools/`; nothing is downloaded.

Letter widths are measured from the BUSY Bar's built-in fonts (SIL Open Font License 1.1, based on Ark Pixel Font, © 2021 TakWolf, © 2024-2026 Flipper FZCO).

- `tools/make_art.py` draws the opening animation pixel by pixel and packs it with the
  BUSY Bar firmware's own encoder (`scripts/seq2anim.py` of the busybar-firmware repository). Point
  `BUSY_FIRMWARE_SCRIPTS` at that `scripts` folder. Needs Pillow.
- `tools/make_art.py --icons` draws the app icons: three piano keys in ivory and slate, the root lit orange and a
  note aqua, each colour in three tones lit from the top right (8x8), and the same keys in one grey (11x11).
- `tools/make_sounds.py` computes the 24 notes in equal temperament from A4 = 440 Hz, as raw 16-bit PCM.

## Build and install

```sh
npm ci
npm run build         # dist/io.github.deepshift-dev.pxlpiano.tgz
npm run app:install   # on a BUSY Bar connected over USB
```

Emulator-tested in the BUSY Bar Emulator on firmware 1.5.1 and 1.4.1.

## Support

Questions, bugs and ideas are welcome: open an issue in this repository on GitHub.

## License

MIT: see [LICENSE](LICENSE).

Made for [BUSY Bar](https://busy.app).
