"use strict";

const {readFileSync}=require("node:fs");
const assert=require("node:assert/strict");
const T=require("../assets/vendor/three.min.js");
const {aimFlightCamera,flightShot,createFlightOrbit,actorPixels}=Function(
  ["motion","sky-stage"].map(name=>readFileSync(__dirname+"/../"+name+".js","utf8")).join("\n")+
  "\nreturn {aimFlightCamera,flightShot,createFlightOrbit,actorPixels};")();

const camera=new T.PerspectiveCamera(18,1.42,80,90000);
const point=new T.Vector3();
const pose=createFlightOrbit();
let samples=0;
function frame(t,auto,detail,cast=0,calm=false) {
  const shot=flightShot(t,1920,1080,cast);
  pose.apply(shot,t,1/60,1080,auto,detail,calm);
  const height=1080*1.115;
  aimFlightCamera(camera,shot,height);
  camera.updateMatrixWorld();
  const screenY=y=>shot.y-point.set(0,y,0).project(camera).y*height/2;
  assert(screenY(1531)>0,"头顶越界 "+[t,shot.elevation,detail,screenY(1531)]);
  assert(detail || screenY(0)<1080,"脚底越界");
  assert.equal(Math.sign(camera.position.y-(765+401*shot.focus)),Math.sign(shot.elevation));
  samples++;
  return shot;
}
for(const close of [false,true]) {
  pose.reset();
  let last,initial,min=0,max=0;
  for(let i=0;i<=60*64;i++) {
    const shot=frame(i/60,true,close);
    min=Math.min(min,shot.elevation);
    max=Math.max(max,shot.elevation);
    if(i===360) initial=shot.orbit;
    if(i===360+56*60) assert(Math.abs(shot.orbit-initial-2*Math.PI)<1e-8);
    if(i>0) assert(Math.abs(shot.orbit-last)<.004);
    last=shot.orbit;
  }
  assert(min<-.08 && max>(close ? .11:.2));
  for(const sign of [-1,1]) {
    pose.drag(sign*2*Math.PI,sign*2,true);
    for(let i=0;i<100;i++) frame(70+i/60,false,close);
    const fixed=frame(72,false,close);
    assert(Math.abs(fixed.elevation-(sign<0?-.23:.52)*(close ? .55:1))<1e-8);
    let previous=fixed.orbit;
    for(let i=0;i<=240;i++) {
      const cast=1-Math.abs(1-i/120);
      const shot=frame(72,false,close,cast);
      if(i===120) assert(Math.abs(Math.sin(shot.orbit+.31))<1e-8);
      assert(Math.abs(shot.orbit-previous)<.05);
      previous=shot.orbit;
    }
    assert(Math.abs(previous-fixed.orbit)<1e-8);
    pose.resume();
    const again=frame(72,true,close);
    assert(Math.abs(Math.sin(again.orbit-previous))<.004);
    assert(Math.abs(again.elevation-fixed.elevation)<.03);
  }
}
pose.reset();
pose.drag(Math.PI/4,.1,false);
assert(Math.abs(frame(6,false,false,0,true).orbit+.94-Math.PI/4)<1e-8);
assert.equal(actorPixels(1080*1.115,0,1,true),1216);
assert.equal(actorPixels(1080*1.115,3,1,true),736);
assert.equal(actorPixels(2160*1.115,0,2,false),1536);
console.log({samples});
