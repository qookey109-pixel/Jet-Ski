# Music and sound effects

The nine races use individually mastered instrumental tracks. The menu, grid and two result pieces use offline renders of the original score. All thirteen play as MP3 recordings. `src/audio/audio-runtime.js` decides what plays; nothing in `src/audio/` writes physics, race rules, AI or saves.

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
| Pacific Crown Final | Beyond the Breakers (championship brass) | |
| Final lap, or the last quarter of a start-to-finish route | same recording, playback rate eased to 1.05 | rising horn figure when a last lap starts |
| Finish in first place / other places | First Across / Back at the Dock, once | cheer |

While driving: two engine loops cross-fade with speed, throttle and Boost, and rev freely in the air; water rush and wind follow speed; Boost has a launch hit and a jet loop; landings splash by how hard they are; hard turns throw spray; the two nearest rivals are heard to the left or right, with a whoosh when they pass close; gaining or losing a place has its own short cue. Gate chimes rise in steps. The music and continuous sounds dip briefly to leave space for race cues.

## Playback and mix

The two controls are 音效 (effects, 85%) and 背景音樂 (background music, 50%). Effects groups the engine, jet, race cues, splashes, sea, wind, rain and thunder. Internal trims preserve their balance. Music controls all thirteen recordings, including menu and results. Use device volume to adjust both together.

The menu and pause screen share `swimRing.audio.v0117`. On load the old master scales both visible levels with a fixed internal master of 80%. An old sea mute persists until the next effects adjustment. An effects mute now silences all non-musical sounds.

The effects bank loads after the menu appears or on the first tap. Data saver defers loading until interaction. A leading marker locates all the effects after MP3 decoding. Rain and wind use continuous loops. A separate thunder sample follows the lightning delay and distance. The effects volume also controls sounds that are already queued.

The player loads recordings from `assets/audio/tour/`. Once menu music is playing, it preloads the short countdown unless data saver is active. A decoded countdown is reused for subsequent races. The selected race loads during the countdown independently of the countdown recording. If that short file arrives too late, it is cached for the next countdown, never played over the race. Data saver skips menu prefetch. No race waits for a download. Each race recording has 120 ms of circular padding on either side of the loop. A track download failure leaves the effects active and allows another attempt after 15 seconds. Missing core audio assets or an unsupported decoder trigger the old offline fallback. A hidden page suspends the audio context. A tap resumes it if the browser requires another gesture.

The nine race masters measure −17.1 to −17.0 LUFS integrated after MP3 encoding. This is the level of each file before in-game volume controls. A master compressor and output trim leave headroom when cues, weather and Boost coincide.

## Production assets

The tour stems for surf, harbor, sunset, lagoon, glacier, jungle, bluewater, volcano and crown were created for this project with OpenAI Sound. The same tool supplied the marine engine, water, weather, Boost and chime source recordings. These are generated sounds. The editing pass isolated the low and high engine ranges, separated splashes from the sea bed, trimmed cue tails and crossfaded loop boundaries. The mixed effects bank also retains legacy recordings listed below. The generated parts are separate from the third-party licences in the table.

The four other recordings (menu, grid, win and done) use the project score and the instrument sources below. The source repository retains the instrument bank and note player for offline authoring. The production build omits them and uses the checked-in final masters. The content hashes in `src/audio/audio-bank.js` identify the exact recordings used for playback.

## Sources and licences

Checked 2026-12-25 in the licence file of each repository. All are free for commercial use, changes and redistribution, and none requires attribution. `assets/audio/SOURCES-SHA256.txt` lists each legacy source file with its hash.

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
| Legacy engine reference | [Racing car engine sound loops](https://opengameart.org/content/racing-car-engine-sound-loops), domasx2 | mirror `a9b33a0416af` | CC0 1.0 |
| Gulls | [Solo Seagull Sound Effects](https://opengameart.org/content/solo-seagull-sound-effects), Rango Mango | mirror `538d3bddc49a` | CC0 1.0 |
| Cheer | [Cheers](https://opengameart.org/content/cheers-0), Nocturnal_Vanguard | mirror `f6a6985c6e6a` | CC0 1.0 |

The four OpenGameArt packs were taken from the [zuujis-cc0](https://github.com/zuujis-cc0) copies, which name author, source page and licence for each pack; the original pages could not be opened from the build machine.

## Verification

- Run `npm run test:audio` to check asset hashes, effect offsets, song mappings and mixing helpers.
- Run `npm run build && npm run test:audio-browser` to exercise mobile landscape controls, effects and music mutes, app switching, racing, a finish, persisted preferences and missing audio. The server delays countdown requests by 3.3 seconds; a separate cold data-saver race delays the file by 7 seconds and checks that race music is requested during countdown and never interrupted by the late file.
- Measure the shipped MP3 files with `ffmpeg -i file.mp3 -af ebur128=peak=true -f null -`.
- Use `node scripts/audio/render-preview.js <out folder> menu grid win done` to audition the original arrangements. The legacy `build_bank.py` generates the pre-tour sample tables only. Run it in a disposable checkout to avoid overwriting the mixed effects and track manifest.

Real-device listening on iPhone speakers and headphones remains a separate acceptance step.
