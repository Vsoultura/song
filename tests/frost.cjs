"use strict";

// 两个景别使用各自的原始像素。覆盖不同直播比例、全身转镜和切换途中的回退。
const assert=require("node:assert/strict");
const {readFileSync}=require("node:fs");
const T=require("../assets/vendor/three.min.js");
const file=path=>readFileSync(__dirname+"/../"+path);
const scripts=["motion.js","frost.js"].map(path=>file(path).toString()).join("\n");

class TestImage {
  async decode() {
    const bytes=file(this.src);
    assert.equal(bytes.readUInt32BE(0),0x89504e47);
    assert.equal(bytes[25],6);
    this.width=bytes.readUInt32BE(16);
    this.height=bytes.readUInt32BE(20);
  }
}
const controls={};
const toggle=()=>{};
function $(selector) {
  return controls[selector]??=Object.assign(new TestImage(),{
    hidden:false,style:{},querySelector:()=>({}),classList:{toggle},
    setAttribute:toggle,addEventListener:toggle,getContext:()=>null
  });
}
const doc={documentElement:{classList:{add:toggle,remove:toggle}}};
const {frostFrame,buildFrost,flightShot,createFrost,aimFlightCamera}=Function(
  "$","Image","storageKey","document",scripts+
  "\nreturn {frostFrame,buildFrost,flightShot,createFrost,aimFlightCamera}")($,TestImage,"test",doc);
const rig=buildFrost(T,null);
const camera=new T.PerspectiveCamera(18,1.42,80,90000);
const point=new T.Vector3();
let samples=0;
for(const [w,h] of [[1920,1080],[1024,768],[390,844],[768,1024],[2560,1080]]) {
  for(let i=0;i<=600;i++) {
    const t=i/10;
    const shot=flightShot(t,w,h);
    rig.update(t,shot);
    rig.group.updateMatrixWorld();
    aimFlightCamera(camera,shot,shot.span);
    camera.updateMatrixWorld();
    for(const anchor of Object.values(rig.anchors)) {
      point.copy(anchor).applyMatrix4(rig.group.matrixWorld).project(camera);
      const x=(shot.x+.5*point.x*camera.aspect*shot.span)/w;
      const y=(shot.y-.5*point.y*shot.span)/h;
      assert(x>0 && x<1 && y>0 && y<1,"全身锚点越界 "+[w,h,t,x,y]);
    }
    const {x,y,scale}=frostFrame(w,h,t,shot.tall);
    const eyes=(x+947*scale)/w;
    assert(eyes>.45 && eyes<.64);
    assert(y<0 && y+1024*scale>h*(shot.tall ? .62:1));
    assert(y+180*scale>0 && y+550*scale<h*.64);
    samples++;
  }
}
async function test() {
  const frost=createFrost(toggle);
  frost.preload();
  await Promise.resolve();
  const image=$("#frostPortrait");
  assert.deepEqual([image.width,image.height],[1536,1024]);
  const tick=(t,cast=false,three=false,calm=false)=>{
    const actor=frost.frame(t,1/60,cast,three,calm);
    frost.present(1920,1080,t,{tall:false},2);
    return actor;
  };
  frost.reset(true);
  const actor=tick(0);
  assert.deepEqual([actor.image.width,actor.image.height],[1024,1536]);
  for(let i=0;i<420;i++) tick(i/60);
  assert.equal(frost.visibility,1);
  for(let i=420;i<600;i++) tick(i/60);
  assert.equal(frost.visibility,0);
  assert.equal(image.style.opacity,1);
  assert.equal($("#frostLayer").hidden,false);
  for(let i=0;i<56;i++) tick(10,true);
  assert.equal(frost.visibility,1);
  assert($("#frostLayer").hidden);
  for(let i=0;i<110;i++) tick(12);
  assert.equal(frost.visibility,0);
  assert.equal(tick(15,false,true),null);
  assert($("#frostLayer").hidden);
  frost.zoom();
  tick(20,false,false,true);
  assert.equal(frost.visibility,1);
  frost.toggle();
  assert.equal(tick(30),null);
  frost.release();
  assert.equal($("#frostWind").width,0);
  console.log({samples,portrait:"1536×1024",full:"1024×1536"});
}
test().catch(e=>{console.error(e);process.exitCode=1;});
