// Query-gated original landmark blockout. Visual only; no network or save writes.
(function(root) {
  'use strict';
  const M=root.JETSKI_RACE_MANAGER, T=root.JETSKI_TROPICAL_GRAND_LOOP_CORE, THREE=root.THREE;
  if(!M||!M.previewEnabled||!T||!THREE||typeof scene==='undefined')return;
  const menu=document.querySelector('[data-jr-screen="menu"] .jr-card');
  const actions=menu&&menu.querySelector('.jr-actions');
  if(!actions)return;
  const button=document.createElement('button');
  button.type='button';button.className='jr-btn primary';button.id='tropical-grand-loop-preview';
  button.textContent='熱帶群島試玩 · 1.43 km';
  button.style.cssText='min-height:44px;margin:6px 0;width:100%;background:#08766d;color:white';
  button.addEventListener('click',()=>M.startRace(T.COURSE.id));
  actions.before(button);
  const note=document.createElement('small');
  note.textContent='開發試玩 · 不計入正式錦標賽或個人紀錄';
  note.style.cssText='display:block;color:#e4fffa;font-weight:700;margin-bottom:6px';
  actions.before(note);
  const group=new THREE.Group();group.name='TropicalGrandLoopPreview';scene.add(group);group.visible=false;
  const geometry={box:new THREE.BoxGeometry(1,1,1),rock:new THREE.IcosahedronGeometry(1,0),cyl:new THREE.CylinderGeometry(1,1.12,1,12),cone:new THREE.ConeGeometry(1,1,10)};
  const mats={sand:0xf2ce80,green:0x46a66a,wood:0xb76b36,white:0xfff3d9,red:0xe94444,rock:0x8d95a6,water:0x81dcf7,leaf:0x137b49};
  for(const k of Object.keys(mats))mats[k]=new THREE.MeshStandardMaterial({color:mats[k],roughness:.9,flatShading:true});
  const sites=T.landmarkSites();
  const sections=sites.map(s=>{
    const g=new THREE.Group();g.name=s.id;group.add(g);
    function mesh(type,mat,x,y,z,sx,sy,sz,rot=0){
      const m=new THREE.Mesh(geometry[type],mats[mat]);m.position.set(x,y,z);m.scale.set(sx,sy,sz);m.rotation.y=rot;g.add(m);return m;
    }
    mesh('cyl','sand',0,-.2,0,s.radius*.68,1.7,s.radius*.58);
    mesh('cyl','green',0,.8,0,s.radius*.58,1.3,s.radius*.48);
    if(s.id==='marina'){
      mesh('box','wood',0,2,0,18,2,8);
      for(const x of [-6,6])mesh('box','white',x,5,0,6,5,6);
      mesh('cyl','white',0,9,-5,2.2,15,2.2);
      mesh('cyl','red',0,13,-5,2.25,2,2.25);
      mesh('cone','red',0,18,-5,3,4,3);
    }else if(s.id==='island-slalom'){
      for(let i=0;i<5;i++){
        const a=i*1.2566,x=Math.cos(a)*8,z=Math.sin(a)*8;
        mesh('cyl','wood',x,5,z,.65,9,.65);
        mesh('cone','leaf',x,10,z,4.3,3,4.3,a);
      }
      mesh('rock','rock',0,4,0,6,6,6);
    }else if(s.id==='cliff-channel'){
      for(let i=0;i<5;i++)mesh('rock','rock',(i-2)*4,8+i%2*3,0,5,11+i%2*4,5,i);
      mesh('box','water',0,9,5,3,15,.35);
    }else{
      mesh('rock','rock',-7,5,0,6,8,6);
      mesh('rock','rock',7,5,0,6,8,6);
      mesh('box','wood',0,7,0,14,1.6,4);
      mesh('box','white',0,9,0,12,.7,.5);
      mesh('box','red',0,10,0,5,1.4,.7);
    }
    return g;
  });
  function sync(){
    group.visible=M.previewActive&&['countdown','racing','paused','finished'].includes(M.state.phase);
    if(!group.visible)return;
    // Origin shifts are translations. Reference the mutable start point to keep
    // all previously verified landmark envelopes aligned with the race.
    const cp=M.course.checkpoints[0],origin=T.COURSE.checkpoints[0];
    const dx=cp.x-origin.x,dz=cp.z-origin.z;
    sections.forEach((g,i)=>g.position.set(sites[i].x+dx,0,sites[i].z+dz));
  }
  root.addEventListener('jetski:race-ready',sync);
  root.addEventListener('jetski:race-origin-shift',sync);
  root.addEventListener('jetski:race-selected',sync);
  root.addEventListener('jetski:preview-finished',()=>{
    const summary=document.querySelector('.jr-progression-result');
    if(summary)summary.style.display='none';
    const next=document.querySelector('[data-next-event-id]');
    if(next){next.style.display='none';next.dataset.nextEventId='';}
    sync();
  });
  root.setInterval(()=>{const active=M.previewActive&&['countdown','racing','paused','finished'].includes(M.state.phase);if(group.visible!==active)sync();},250);
  root.JETSKI_GRAND_LOOP_PREVIEW={group,sections,visualOnly:true,sync};
})(window);
