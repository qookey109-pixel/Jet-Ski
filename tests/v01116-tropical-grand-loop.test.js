'use strict';
const assert=require('node:assert/strict');
const Race=require('../src/game/race-course.js');
const Progression=require('../src/game/progression-core.js');
const T=require('../src/game/tropical-grand-loop-core.js');
const c=T.COURSE, old=Race.OPEN_SEA_CIRCUIT;
assert.equal(T.prototypeOnly,true);
assert.equal(old.checkpoints.length,8);
assert.equal(Progression.EVENTS.length,4);
assert(!Progression.EVENTS.some(e=>e.id===c.id),'prototype must not overwrite PB keys');
assert(T.lengthM()>1200 && T.lengthM()<1500);
assert.equal(c.laneHalfWidth*2,34);
assert.equal(new Set(c.checkpoints.map(p=>p.id)).size,c.checkpoints.length);
const segs=T.segments();
for(const {a,b} of segs) assert(Math.hypot(b.x-a.x,b.z-a.z)>2*c.checkpointRadiusM);
const cross=(a,b,c)=>(b.x-a.x)*(c.z-a.z)-(b.z-a.z)*(c.x-a.x);
for(let i=0;i<segs.length;i++)for(let j=i+2;j<segs.length;j++){
  if(i===0&&j===segs.length-1)continue;
  const {a,b}=segs[i],{a:d,b:e}=segs[j];
  assert(!(cross(a,b,d)*cross(a,b,e)<0&&cross(d,e,a)*cross(d,e,b)<0),'route self-intersection');
}
const sites=T.landmarkSites();
assert.equal(sites.length,4);
for(const s of sites)assert(T.distanceToRoute(s.x,s.z)>=c.laneHalfWidth+s.radius+8-1e-6);
assert.deepEqual(T.landmarkSites(),sites);
const state=Race.createRaceState(c); Race.beginRace(state,0);
assert.equal(Race.passCheckpoint(state,2,100,c).accepted,false);
let now=1000;
for(let lap=0;lap<c.laps;lap++)for(let i=1;i<=c.checkpoints.length;i++){
  const k=i%c.checkpoints.length;
  assert(Race.isInsideTarget(state,c.checkpoints[k],c));
  const result=Race.passCheckpoint(state,k,now+=1000,c);
  assert(result.accepted);
}
assert.equal(state.finished,true);
assert.equal(state.checkpointsPassed,c.laps*c.checkpoints.length);
console.log('Tropical Grand Loop prototype PASS',JSON.stringify({lengthM:T.lengthM(),checkpoints:c.checkpoints.length,laneWidthM:c.laneHalfWidth*2,sites}));
