// Original Tropical Grand Loop route prototype. Not registered in the live event catalog.
(function(root) {
  'use strict';
  const coords = [[0,198],[95,198],[181,155],[211,82],[163,22],[202,-56],[163,-133],[73,-176],[-22,-159],[-112,-202],[-194,-146],[-211,-56],[-155,22],[-202,99],[-129,181],[-65,198]];
  const checkpoints = Object.freeze(coords.map(([x,z],i)=>Object.freeze({id:i?'cp'+i:'start',label:i?'GATE '+i:'START / FINISH',x,z})));
  const COURSE = Object.freeze({
    id:'tropical-grand-loop-v1',name:'Tropical Grand Loop',worldMode:'open-sea',seaState:'normal',
    laps:2,checkpointRadiusM:16,laneHalfWidth:17,checkpoints
  });
  const SECTIONS = Object.freeze([
    Object.freeze({id:'marina',from:0,to:3}),
    Object.freeze({id:'island-slalom',from:4,to:7}),
    Object.freeze({id:'cliff-channel',from:8,to:11}),
    Object.freeze({id:'lagoon-return',from:12,to:15})
  ]);
  function segments(course=COURSE) {
    return course.checkpoints.map((a,i)=>({a,b:course.checkpoints[(i+1)%course.checkpoints.length],index:i}));
  }
  function lengthM(course=COURSE) {
    return segments(course).reduce((sum,{a,b})=>sum+Math.hypot(b.x-a.x,b.z-a.z),0);
  }
  function distanceToRoute(x,z,course=COURSE) {
    return Math.min(...segments(course).map(({a,b})=>{
      const dx=b.x-a.x,dz=b.z-a.z;
      const t=Math.max(0,Math.min(1,((x-a.x)*dx+(z-a.z)*dz)/(dx*dx+dz*dz||1)));
      return Math.hypot(x-a.x-t*dx,z-a.z-t*dz);
    }));
  }
  // Deterministic provisional visual sites, outside the entire route corridor.
  // These are design envelopes, not physical collision or shipping geometry.
  function landmarkSites(course=COURSE) {
    return SECTIONS.map(({id,from,to},i)=>{
      const a=course.checkpoints[from+1],b=course.checkpoints[from+2];
      const dx=b.x-a.x,dz=b.z-a.z,l=Math.hypot(dx,dz);
      const radius=[20,26,22,28][i], clearance=course.laneHalfWidth+radius+8;
      for(let offset=clearance;offset<=clearance+100;offset+=10) {
        const x=(a.x+b.x)/2-dz/l*offset,z=(a.z+b.z)/2+dx/l*offset;
        if(distanceToRoute(x,z,course)>=clearance-1e-6) return {id,from,to,x,z,radius};
      }
      throw new Error('No safe landmark envelope for '+id);
    });
  }
  const api=Object.freeze({COURSE,SECTIONS,segments,lengthM,distanceToRoute,landmarkSites,prototypeOnly:true});
  if(typeof module!=='undefined'&&module.exports)module.exports=api;
  root.JETSKI_TROPICAL_GRAND_LOOP_CORE=api;
})(typeof window!=='undefined'?window:globalThis);
