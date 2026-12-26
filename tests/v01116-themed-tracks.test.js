// V0.11.16 T17 themed scenery: catalog, visual-only placement and theme identity on the
// integrated tour. Routes, rules and AI are covered by tour-routes.test.js.
const assert = require('assert');
const Progression = require('../src/game/progression-core.js');
const Themed = require('../src/rendering/themed-track-core.js');
const Models = require('../src/rendering/scenery-models.js');
const Art = require('../src/rendering/art-direction-core.js');
const Arcade = require('../src/rendering/tropical-arcade-core.js');
const Islands = require('../src/rendering/tropical-island-core.js');
const Polish = require('../src/rendering/tropical-polish-core.js');
const Landmarks = require('../src/rendering/route-landmark-core.js');
const Audio = require('../src/audio/audio-core.js');
const Presentation = require('../src/ui/race-presentation-core.js');

const EXPECTED = {
  'harbor-city-sprint': 'harbor',
  'jungle-canyon-run': 'jungle',
  'volcano-isle-loop': 'volcano',
  'sunset-coast-cruise': 'sunset',
  'glacier-drift': 'glacier'
};

// Catalog: the themed tracks are ordinary tour stops, and every scenery id is used.
assert.equal(Themed.VERSION, 'V0.11.16-T17');
const THEMED_EVENTS = Progression.EVENTS.filter(event => EXPECTED[event.id]);
assert.equal(THEMED_EVENTS.length, 5);
for (const event of THEMED_EVENTS) {
  assert.equal(EXPECTED[event.id], event.theme, event.id + ' theme');
  assert.equal(event.worldMode, 'open-sea', 'these tracks need no coast data');
  assert.equal(event.relative, false);
  assert(['calm', 'normal'].includes(event.seaState));
}
assert.deepEqual(Object.keys(Themed.THEMES).sort(), Progression.EVENTS.map(e => e.theme).filter(Boolean).sort());

// Scenery: deterministic, budgeted, outside the race corridor, course never mutated.
for (const event of THEMED_EVENTS) {
  const course = Progression.buildCourse(event);
  const before = JSON.stringify(course);
  const desktop = Themed.derivePlacements(event, course, { mobile: false });
  const again = Themed.derivePlacements(event, course, { mobile: false });
  const mobile = Themed.derivePlacements(event, course, { mobile: true });
  const low = Themed.derivePlacements(event, course, { mobile: false, budgetScale: 0.6 });
  assert.equal(JSON.stringify(course), before, 'placement must not mutate the course');
  assert.deepEqual(desktop, again, 'placement must be deterministic');
  assert.equal(desktop.length, Themed.THEMES[event.theme].props.length);
  const budgetDesktop = Themed.budget(event.theme, false);
  assert(budgetDesktop.parts <= 20, event.id + ' draw-call budget');
  let desktopProps = 0, mobileProps = 0, lowProps = 0;
  desktop.forEach((entry, i) => {
    // Loops place their full budget; long sprints may drop a few props that do not fit.
    if (event.format === 'loop') assert.equal(entry.placements.length, entry.prop.desktop, `${event.id}/${entry.prop.id} should place its full desktop budget`);
    else assert(entry.placements.length >= entry.prop.desktop * 0.5, `${event.id}/${entry.prop.id} mostly missing`);
    assert(mobile[i].placements.length <= entry.placements.length);
    assert(mobile[i].placements.length >= 1, `${event.id}/${entry.prop.id} missing on mobile`);
    desktopProps += entry.placements.length;
    mobileProps += mobile[i].placements.length;
    lowProps += low[i].placements.length;
    for (const p of entry.placements.concat(mobile[i].placements)) {
      if (p.over) continue;
      assert(Number.isFinite(p.x) && Number.isFinite(p.z) && Number.isFinite(p.yaw) && p.scale > 0);
      const edge = Themed.minDistanceToCourse(p.x, p.z, course) - p.radius;
      assert(edge >= Arcade.DEFAULTS.laneHalfWidth + 8, `${event.id}/${entry.prop.id} intrudes on the race corridor (${edge.toFixed(1)} m)`);
    }
  });
  assert(mobileProps < desktopProps && lowProps < desktopProps, event.id + ' mobile/low budgets');
  for (const entry of desktop) for (const part of entry.prop.parts) {
    assert.equal(part.shape, 'model');
    assert(Models.MODELS.includes(part.model), 'every prop is a code-made model');
    assert(['solid', 'lava', 'mist'].includes(part.kind) && part.variant < entry.prop.variants);
  }
}
const volcanoCourse = Progression.buildCourse('volcano-isle-loop');
const volcano = Themed.derivePlacements(Progression.getEvent('volcano-isle-loop'), volcanoCourse, {})[0];
assert.equal(volcano.prop.id, 'volcano');
assert.equal(volcano.placements.length, 1, 'the volcano stands inside the lava ring');
assert(Themed.shouldShowForEvent(Progression.getEvent('glacier-drift'), false));
assert(!Themed.shouldShowForEvent(Progression.getEvent('glacier-drift'), true), 'Google 3D preview layer is respected');
const openSea = Progression.getEvent('open-sea-circuit');
assert(!Themed.shouldShowForEvent(openSea, false), 'the Open Sea Circuit keeps its tropical islands');
assert.deepEqual(Themed.derivePlacements(openSea, Progression.buildCourse(openSea), {}), []);
// Without coastline data there is no shore to dress, and nothing is left floating.
const coast = Progression.getEvent('waikiki-offshore');
for (const entry of Themed.derivePlacements(coast, Progression.buildCourse(coast), {})) {
  if (entry.prop.placement === 'shore') assert.equal(entry.placements.length, 0);
}

// Theme identity: sky/water, gate colors, ambience and UI accent per track; tropical
// islands stay on the original Open Sea events, the route beacon stays on all open-sea events.
const gateColors = new Set(Progression.EVENTS.map(e => Arcade.coursePalette(e.id).gateA));
assert.equal(gateColors.size, 9, 'every event has its own gate palette');
const profiles = new Set();
for (const event of THEMED_EVENTS) {
  assert(Art.hasEventProfile(event.id));
  const art = Art.profileFor(event.worldMode, event.id);
  assert.notEqual(art, Art.PROFILES['open-sea']);
  profiles.add(art.horizon);
  assert.equal(Arcade.coursePalette(event.id).id, event.id);
  const ambience = Audio.atmosphereProfile(event.worldMode, event.id);
  assert.notDeepEqual(ambience, Audio.atmosphereProfile('open-sea', 'open-sea-circuit'));
  const identity = Presentation.identity(event);
  assert.equal(identity.accent, Presentation.ACCENTS[event.theme]);
  assert(!Islands.shouldShowForEvent(event, false));
  assert(!Polish.shouldShowForEvent(event, false));
  assert(Landmarks.shouldShowForEvent(event, false));
}
assert.equal(profiles.size, 5);
assert.equal(Art.profileFor('open-sea', 'open-sea-circuit'), Art.PROFILES['open-sea']);
assert.equal(Art.profileFor('hawaii-coast', 'waikiki-offshore'), Art.PROFILES['hawaii-coast']);
assert.equal(Art.profileFor('open-sea', 'pacific-crown-final'), Art.PROFILES['pacific-crown-final']);
assert(!Art.hasEventProfile('open-sea'));
assert(Islands.shouldShowForEvent(Progression.getEvent('open-sea-circuit'), false));
assert(Polish.shouldShowForEvent(Progression.getEvent('open-sea-circuit'), false));
assert.equal(Presentation.identity(Progression.getEvent('open-sea-circuit')).accent, Presentation.ACCENTS.open);

console.log('V0.11.16 T17 themed tracks regression PASS');
