// V0.11.16 T15 vendored CC0 venue helpers. Pure visual placement only.
(function(root){
'use strict';
const Race=root.JETSKI_RACE_COURSE||(typeof require==='function'?require('../game/race-course.js'):null);
const VERSION='V0.11.16-T15';
const DEFAULTS=Object.freeze({
  laneHalfWidth:11.5,
  buoySideOffset:13.8,
  buoySpacing:42,
  maxBuoysDesktop:18,
  maxBuoysMobile:10,
  finishForwardOffset:9.0,
  finishScaleX:2.55,
  // 9.8 m tall: the chase camera rides about 4 m up, so it passes under the arch
  // instead of looking down on a low white ring that hides the first gate.
  finishScaleY:2.1,
  finishScaleZ:0.85,
  flagSideOffset:10.8,
  flagForwardOffset:2.5
});
function finite(v,fallback){const n=Number(v);return Number.isFinite(n)?n:(fallback==null?0:fallback);}
function startPose(course){
  const cps=course&&Array.isArray(course.checkpoints)?course.checkpoints:[];
  if(cps.length<2)return null;
  const a=cps[0]||{},b=cps[1]||a;
  const dx=finite(b.x)-finite(a.x),dz=finite(b.z)-finite(a.z);
  const len=Math.max(0.001,Math.hypot(dx,dz));
  const fx=dx/len,fz=dz/len,rx=fz,rz=-fx;
  return {x:finite(a.x),z:finite(a.z),fx,fz,rx,rz,yaw:Math.atan2(fx,fz)};
}
// On a loop the finish arch stands just past the start line, clear of the launch camera.
// A sprint has its own finish at the last gate.
function finishPose(course){
  if(!Race.isSprint(course))return startPose(course);
  const cps=course.checkpoints,last=cps[cps.length-1]||{};
  if(cps.length<2)return null;
  const yaw=Race.gateYaw(course,cps.length-1),fx=Math.sin(yaw),fz=Math.cos(yaw);
  return {x:finite(last.x),z:finite(last.z),fx,fz,rx:fz,rz:-fx,yaw};
}
function laneExtra(course){
  return Math.max(0,finite(course&&course.laneHalfWidth,DEFAULTS.laneHalfWidth)-DEFAULTS.laneHalfWidth);
}
function finishSeed(course,options){
  const pose=finishPose(course); if(!pose)return null;
  const cfg=Object.assign({},DEFAULTS,options||{});
  const d=Race.isSprint(course)?0:finite(cfg.finishForwardOffset,DEFAULTS.finishForwardOffset);
  return {x:pose.x+pose.fx*d,z:pose.z+pose.fz*d,yaw:pose.yaw};
}
function flagSeeds(course,options){
  const pose=finishPose(course); if(!pose)return [];
  const cfg=Object.assign({},DEFAULTS,options||{});
  const side=Math.max(4,finite(cfg.flagSideOffset,DEFAULTS.flagSideOffset))+laneExtra(course);
  const forward=finite(cfg.flagForwardOffset,DEFAULTS.flagForwardOffset);
  return [-1,1].map(sign=>({
    x:pose.x+pose.fx*forward+pose.rx*side*sign,
    z:pose.z+pose.fz*forward+pose.rz*side*sign,
    yaw:pose.yaw,
    side:sign
  }));
}
function buoySeeds(course,options){
  const cps=course&&Array.isArray(course.checkpoints)?course.checkpoints:[];
  if(cps.length<2)return [];
  const cfg=Object.assign({},DEFAULTS,options||{});
  const max=Math.max(2,Math.floor(finite(cfg.maxBuoys,DEFAULTS.maxBuoysDesktop)));
  const side=Math.max(DEFAULTS.laneHalfWidth,finite(cfg.buoySideOffset,DEFAULTS.buoySideOffset))+laneExtra(course);
  const spacing=Math.max(18,finite(cfg.buoySpacing,DEFAULTS.buoySpacing));
  const out=[];
  for(let i=0;i<Race.segmentCount(course)&&out.length<max;i++){
    const {a,b}=Race.segmentAt(course,i);
    const ax=finite(a.x),az=finite(a.z),dx=finite(b.x)-ax,dz=finite(b.z)-az;
    const len=Math.max(0.001,Math.hypot(dx,dz)),fx=dx/len,fz=dz/len,rx=fz,rz=-fx;
    const segments=Math.max(1,Math.ceil(len/spacing));
    for(let s=0;s<segments&&out.length<max;s++){
      const t=(s+0.5)/segments;
      const cx=ax+dx*t,cz=az+dz*t;
      for(const sign of [-1,1]){
        if(out.length>=max)break;
        out.push({x:cx+rx*side*sign,z:cz+rz*side*sign,yaw:Math.atan2(fx,fz),side:sign});
      }
    }
  }
  return out;
}
function shouldShow(event,realWorld3DActive){
  if(realWorld3DActive)return false;
  return Race.hasVenue(event);
}
const api={
  VERSION,DEFAULTS,startPose,finishPose,finishSeed,flagSeeds,buoySeeds,shouldShow,
  visualOnly:true,collisionAdded:false,physicsUntouched:true,gameplayUntouched:true,
  raceRulesUntouched:true,checkpointAuthorityUntouched:true,aiUntouched:true,saveUntouched:true
};
if(typeof module!=='undefined'&&module.exports)module.exports=api;
root.JETSKI_VENDOR_VENUE_CORE=api;
})(typeof window!=='undefined'?window:globalThis);
