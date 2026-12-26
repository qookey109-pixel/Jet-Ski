# Waves and weather

The player picks both in one panel (海浪與天氣), opened from the menu, the pause screen and the
選項 button of Free Ride. The choice is stored in `swimRing.conditions.v1` and is part of Save Data.

| File | Does |
| --- | --- |
| `src/game/conditions-core.js` | The lists, the record rule, weather colours, drop counts, flash curve. No DOM. |
| `src/ui/conditions-runtime.js` | Panel, buttons, storage. |
| `src/rendering/weather-runtime.js` | Rain, snow, splashes, lightning. |
| `src/audio/weather-audio.js` | Rain, wind and thunder from filtered noise, through the ambience volume. |

## Waves
`track` keeps the size each track was made with. The others are `GAME_CONFIG.water.seaStates` keys.
`gentle` and `storm` are new and no track uses them; `swellScale` multiplies the height of the swell in
the shader and in both gameplay samplers, so craft and rivals ride what is drawn. The old `calm` state is short and
steep (more jumps than `normal`), so it is not offered as the calm choice; tracks that use it are unchanged.

A race keeps the waves it started with. A new choice from the pause screen applies on the next start.

## Free Ride
On screen: speed, Boost, the driving buttons and 選項 (Esc). The same panel then also holds the place
(外海, 七星潭, 威基基, 日月潭), the one-off giant waves (瘋狗浪, 海嘯) and the way back to the menu. Free Ride
stores its own wave size (`freeWaves`), so trying a storm there never affects race records.

Development controls (physics models, disaster and capture tools, 3D map, read-outs, number keys) only
show with `?dev=1` in the address.

## Records
Waves change lap times, so a best time or ghost is only stored, shown and compared in the track's own
waves (`course.recordEligible`). Choosing the size the track already has counts. Stars, unlocks, and the other
challenges always count. Weather never changes physics, rivals or records.

## Weather
Weather pulls each track's own sky, light, fog and sea colours towards the weather's (`weatherProfile`), so
tracks stay recognisable. Fog never closes in further than 300 m, which keeps the next gate visible.
Falling rain or snow is one instanced draw call moved in the vertex shader, splashes a second and a bolt a third.
Nothing is created until a weather needs it, the sea's mirror pass skips it, and the graphics
preset sets the number of drops.

Lightning: one swell of light per strike (0.14 s up, about 1 s down, no flicker), at least 7 s apart, and well
under full white. 閃電閃光 switches the sky flash off; it starts off when the device asks for reduced motion.

Rogue wave and tsunami (`src/v01052-natural-disaster-events.js`) are a separate experiment and are unchanged.
