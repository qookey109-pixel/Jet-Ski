// A1: original, deterministic, seamless visual-only water normal fallback.
(function(root){
  'use strict';
  const SIZE=64;
  function createPixels(){
    const pixels=new Uint8Array(SIZE*SIZE*4);
    const tau=2*Math.PI;
    for(let y=0;y<SIZE;y++)for(let x=0;x<SIZE;x++){
      const u=tau*x/SIZE,v=tau*y/SIZE;
      const a=Math.cos(3*u+2*v+0.7);
      const b=Math.cos(-2*u+5*v+1.9);
      const c=Math.cos(7*u-3*v+2.4);
      const dx=0.14*a-0.07*b+0.05*c;
      const dy=0.093*a+0.175*b-0.021*c;
      const z=1/Math.sqrt(1+dx*dx+dy*dy);
      const i=(y*SIZE+x)*4;
      pixels[i]=Math.round((1-dx*z)*127.5);
      pixels[i+1]=Math.round((1-dy*z)*127.5);
      pixels[i+2]=Math.round((1+z)*127.5);
      pixels[i+3]=255;
    }
    return pixels;
  }
  const api=Object.freeze({SIZE,createPixels,visualOnly:true});
  if(typeof module!=='undefined'&&module.exports)module.exports=api;
  root.JETSKI_WATER_NORMAL_FALLBACK=api;
})(typeof window!=='undefined'?window:globalThis);
