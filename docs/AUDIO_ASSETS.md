# Music and sound effects

The menu, every race and the finish have original music played by recorded instruments, and the main moments have recorded effects. `src/audio/audio-runtime.js` decides what plays; nothing in `src/audio/` writes physics, race rules, AI or saves.

## What plays where

| Moment | Music | Effects |
| --- | --- | --- |
| Menu, results after the finish piece | Harbour Morning | sea, wind, a gull now and then |
| Loading and countdown | On the Grid | one steel-pan note per number, horns and cymbal on the start |
| Open Sea | Blue Swell (surf guitar) | |
| Harbor City | Neon Quay (funk) | |
| Sunset Coast | Last Light (disco) | |
| Waikīkī | Lagoon Parade (steel pan) | |
| Glacier | Blue Ice (bells, pads) | |
| Jungle Canyon | Green Canyon (hand drums, marimba) | |
| Qixingtan | Seven Star Water (pentatonic surf) | |
| Volcano | Magma Line (distorted guitar) | |
| Pacific Crown Final | Magma Line, faster, a minor third higher, starting on the chorus | |
| Final lap, or the last quarter of a start-to-finish route | same song, 5% faster with tambourine | rising horn figure when a last lap starts |
| Finish in first place / other places | First Across / Back at the Dock, once | cheer |

While driving: two engine loops cross-fade with speed, throttle and Boost, and rev freely in the air; water rush and wind follow speed; Boost has a launch hit and a jet loop; landings splash by how hard they are; hard turns throw spray; the two nearest rivals are heard to the left or right, with a whoosh when they pass close; gaining or losing a place has its own short cue. Gate cues climb a little and follow the key of the running song.

Settings: 音效 in the menu and the pause screen, four sliders as before (`swimRing.audio.v0117`). Music at 0 stops the sequencer completely.

## Loading

Nothing about sound is requested before the menu is up. About 1.5 s after the page has loaded, or at the first tap, the browser fetches three small scripts and two files: `sfx.mp3` (202 KB) and `music.mp3` (234 KB). With data saver on it waits for the first tap. If a file is missing or cannot be decoded, and when the page runs from `file://`, the synthesised sounds from V0.11.7 to T13 play instead.

The songs are note data (`score-core.js`), not recordings, so nine tracks and the menu share 234 KB. Decoded, the two banks take about 12 MB of memory.

Browsers only allow sound after a tap, and iOS can stop it during a call; every tap therefore checks that sound is running. Leaving the page suspends all sound, and it continues at the same bar on return.

## Sources and licences

Checked 2026-12-25 in the licence file of each repository. All are free for commercial use, changes and redistribution, and none requires attribution. `assets/audio/SOURCES-SHA256.txt` lists every source file with its hash.

| Used for | Source, author | Commit | Licence |
| --- | --- | --- | --- |
| Drum kit | [Virtuosity Drums](https://github.com/sfzinstruments/virtuosity_drums), Versilian Studios and Karoryfer Samples | `9f04cf9a7345` | CC0 1.0 |
| Electric guitar (rhythm, lead, distorted) | [Black And Green Guitars](https://github.com/sfzinstruments/karoryfer.black-and-green-guitars), Karoryfer Samples | `b3b3249d37dc` | CC0 1.0 |
| Bass | [Growlybass](https://github.com/sfzinstruments/karoryfer.growlybass), Karoryfer Samples | `4f483268fc66` | CC0 1.0 |
| Alto saxophone in the horn section | [Weresax](https://github.com/sfzinstruments/karoryfer.weresax), Karoryfer Samples | `a4d756b21d2a` | CC0 1.0 |
| Synth brass in the horn section | [Synth Brass 1](https://github.com/freepats/synth-brass-1), FreePats, roberto@zenvoid.org | `a2d2111daae3` | CC0 1.0 |
| Steel pan, race cues | [jSteelDrum](https://github.com/sfzinstruments/jlearman.SteelDrum), Jeff Learman | `dc15a36ad69a` | Unlicense (public domain) |
| Congas, shaker, claves, claps, tambourine | [World Percussion](https://github.com/freepats/world-percussion), FreePats | `e54eb2912a0d` | CC0 1.0 |
| Splashes, spray, water | [40 CC0 water / splash / slime SFX](https://opengameart.org/content/40-cc0-water-splash-slime-sfx), rubberduck | mirror `538d3bddc49a` | CC0 1.0 |
| Part of the engine | [Racing car engine sound loops](https://opengameart.org/content/racing-car-engine-sound-loops), domasx2 | mirror `a9b33a0416af` | CC0 1.0 |
| Gulls | [Solo Seagull Sound Effects](https://opengameart.org/content/solo-seagull-sound-effects), Rango Mango | mirror `538d3bddc49a` | CC0 1.0 |
| Cheer | [Cheers](https://opengameart.org/content/cheers-0), Nocturnal_Vanguard | mirror `f6a6985c6e6a` | CC0 1.0 |

The four OpenGameArt packs were taken from the [zuujis-cc0](https://github.com/zuujis-cc0) copies, which name author, source page and licence for each pack; the original pages could not be opened from the build machine.

Made for this game in `scripts/audio/build_bank.py`: all melodies and arrangements, bells, marimba, pads, most of the engine, the jet, the Boost hit, the passing whoosh and the noise under sea and spray.

## Rebuilding and checking

- `python3 scripts/audio/build_bank.py <folder with the clones>` writes both MP3 files and `src/audio/audio-bank.js` (needs numpy, scipy, ffmpeg).
- `node scripts/audio/render-preview.js <out folder> [song ...]` renders songs to WAV with the game's own player.
- `npm run test:audio` checks the bank, every note of every song and the mixing helpers.
- `npm run build && npm run test:audio-browser` plays a race in Chromium and WebKit and measures the output: silence with the volume at 0, level range, app switching, finish piece, and the fallback without audio files.

Songs are trimmed to about -16 LUFS each. With default settings a race measures about -20 LUFS for music alone and about -23 for effects alone, with peaks below -2.9 dBFS.

**Not verified:** nobody has listened to this mix yet, and it has not run on a real phone.
