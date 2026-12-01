const assert=require('assert');
const Core=require('../src/rendering/water-normal-fallback.js');
const pixels=Core.createPixels();
assert.equal(Core.SIZE,64);
assert.equal(Core.visualOnly,true);
assert.equal(pixels.length,64*64*4);
assert.deepStrictEqual(pixels,Core.createPixels());
const reds=new Set(), greens=new Set();
for(let i=0;i<pixels.length;i+=4){
  reds.add(pixels[i]); greens.add(pixels[i+1]);
  assert.equal(pixels[i+3],255);
  assert(pixels[i+2]>=245);
  const x=pixels[i]/127.5-1,y=pixels[i+1]/127.5-1,z=pixels[i+2]/127.5-1;
  assert(Math.abs(Math.hypot(x,y,z)-1)<0.012);
}
assert(reds.size>10&&greens.size>10,'normal texture must not be flat');
for(let y=0;y<64;y++)for(let c=0;c<3;c++){
  assert(Math.abs(pixels[(y*64)*4+c]-pixels[(y*64+63)*4+c])<22);
}
for(let x=0;x<64;x++)for(let c=0;c<3;c++){
  assert(Math.abs(pixels[x*4+c]-pixels[(63*64+x)*4+c])<22);
}
console.log('A1 procedural water normal fallback PASS');
