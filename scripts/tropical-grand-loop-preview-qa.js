'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {chromium,webkit}=require('playwright');
const {startStaticServer}=require('./static-server');
const out=path.join(__dirname,'../artifacts/hands-on-acceptance-qa');
const port=4198, server=startStaticServer(path.join(__dirname,'../dist'),port);
const url='http://127.0.0.1:'+port+'/';
const receipt={syntheticGateTraversal:true,physicalAcceptance:false,engines:[]};
async function visit(browser,engine){
  const page=await browser.newPage({viewport:{width:844,height:390},hasTouch:true});
  const errors=[];page.on('pageerror',e=>errors.push(String(e)));
  await page.addInitScript(()=>{localStorage.setItem('swimRing.onboarding.v01112',JSON.stringify({version:1,seen:true,opens:0}));});
  await page.goto(url+'?qa=grand-loop');
  await page.waitForFunction(()=>window.JETSKI_RELEASE&&window.JETSKI_RACE_MANAGER);
  assert.equal(await page.locator('#tropical-grand-loop-preview').count(),0);
  assert.equal(await page.evaluate(()=>JETSKI_RACE_MANAGER.selectEvent('tropical-grand-loop-v1')),false);
  await page.goto(url+'?qa=grand-loop&preview=grand-loop');
  await page.waitForFunction(()=>window.JETSKI_GRAND_LOOP_PREVIEW&&window.JETSKI_PROGRESSION&&window.JETSKI_TROPICAL_ARCADE);
  const stored=()=>page.evaluate(()=>Object.fromEntries(Object.keys(localStorage).filter(k=>/progression|ghosts|challenge/i.test(k)).map(k=>[k,localStorage.getItem(k)])));
  const before=await stored();
  await page.locator('#tropical-grand-loop-preview').click();
  await page.waitForFunction(()=>JETSKI_RACE_MANAGER.state.phase==='racing',null,{timeout:30000});
  const route=await page.evaluate(()=>({id:JETSKI_RACE_MANAGER.course.id,count:JETSKI_RACE_MANAGER.course.checkpoints.length,visible:JETSKI_GRAND_LOOP_PREVIEW.group.visible,sections:JETSKI_GRAND_LOOP_PREVIEW.sections.length,coverage:JETSKI_TROPICAL_ARCADE.state.coveredSegments}));
  assert.equal(route.id,'tropical-grand-loop-v1');assert.equal(route.count,16);assert.equal(route.visible,true);assert.equal(route.sections,4);assert.equal(route.coverage,16);
  await page.screenshot({path:path.join(out,'grand-loop-'+engine+'-start.png')});
  for(let i=0;i<32;i++){
    const prev=await page.evaluate(()=>{const M=JETSKI_RACE_MANAGER,c=M.course.checkpoints[M.state.nextCheckpointIndex];ski.position.x=c.x+48;ski.position.z=c.z;return M.state.checkpointsPassed;});
    await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
    await page.evaluate(()=>{const M=JETSKI_RACE_MANAGER,c=M.course.checkpoints[M.state.nextCheckpointIndex];ski.position.x=c.x;ski.position.z=c.z;});
    await page.waitForFunction(n=>JETSKI_RACE_MANAGER.state.checkpointsPassed>n,null===prev?0:prev,{timeout:10000});
  }
  await page.waitForFunction(()=>JETSKI_RACE_MANAGER.state.phase==='finished');
  await page.waitForTimeout(300);
  assert.deepEqual(await stored(),before,'preview changed legacy race records');
  await page.screenshot({path:path.join(out,'grand-loop-'+engine+'-finish.png')});
  await page.evaluate(()=>JETSKI_RACE_MANAGER.showMainMenu());
  assert.equal(await page.evaluate(()=>JETSKI_RACE_MANAGER.selectedEvent.id),'open-sea-circuit');
  assert.deepEqual(errors,[]);
  receipt.engines.push({engine,route,checkpoints:32,legacyRecordsUnchanged:true,returnToOldCourse:true});
  await page.close();
}
(async()=>{fs.mkdirSync(out,{recursive:true});try{for(const [engine,type] of [['chromium',chromium],['webkit',webkit]]){const browser=await type.launch({headless:true});try{await visit(browser,engine);}finally{await browser.close();}}console.log('Grand Loop preview synthetic browser QA PASS');}catch(e){receipt.error=String(e.stack||e);console.error(e);process.exitCode=1;}finally{fs.writeFileSync(path.join(out,'grand-loop-preview-receipt.json'),JSON.stringify(receipt,null,2));await new Promise(r=>server.close(r));}})();
