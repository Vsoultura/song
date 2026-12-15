"use strict";

// 在无显示器的环境也能用实际发行的 GLB 回归绑定、环绕、近景与施法。
const {readFileSync}=require("node:fs");
const {gunzipSync}=require("node:zlib");
const assert=require("node:assert/strict");
const T=require("../assets/vendor/three.min.js");
globalThis.THREE=T;
globalThis.window=globalThis.self=globalThis;
globalThis.createImageBitmap=async blob=>{
  assert(blob.size>1000);
  return {width:1,height:1};
};
require("../assets/vendor/gltf.min.js");
const file=name=>readFileSync(__dirname+"/../"+name,"utf8");
const {snowRig,snowAngle,flightShot,aimFlightCamera}=Function(file("motion.js")+"\n"+file("xueji.js")+
  "\nreturn {snowRig,snowAngle,flightShot,aimFlightCamera}")();

async function test() {
  const payload=file("assets/xueji.js").match(/^document.currentScript.model="([\w+/=]+)";/)[1];
  const bytes=gunzipSync(Buffer.from(payload,"base64"));
  const glb=await new GLTFLoader().parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.length),"");
  const actor=snowRig(T,glb.scene);
  const meshes=[];
  let bones=0,triangles=0;
  actor.group.traverse(o=>{
    if(o.isBone) bones++;
    if(!o.isSkinnedMesh) return;
    meshes.push(o);
    const {skinIndex:ix,skinWeight:weight}=o.geometry.attributes;
    triangles+=o.geometry.index.count/3;
    for(let i=0;i<weight.count;i++) {
      let total=0;
      for(let j=0;j<4;j++) {
        const index=4*i+j;
        assert(ix.array[index]<o.skeleton.bones.length);
        total+=weight.array[index];
      }
      assert(Math.abs(total-1)<.001);
    }
  });
  assert(bones>=46 && meshes.length<=8 && triangles<125000);
  const byName=name=>meshes.find(m=>m.name===name);
  const face=byName("Porcelain"),lashes=byName("Lids"),eyes=byName("Eyes");
  assert(eyes && eyes.geometry.attributes.position.count>1000,"缺少独立眼球");
  assert(face.geometry.attributes.position.count>15000,"头部模型未更新");
  assert.equal(glb.scene.getObjectByName("Xueji").userData.credits,file("assets/xueji-CREDITS.txt"));
  // 直接检查导出的形态键。脸和睫毛在同一时刻闭合，形变不能牵动下颌、鼻梁、发际线。
  for(const mesh of [face,lashes]) {
    const {attributes,morphAttributes}=mesh.geometry;
    const delta=morphAttributes.position[mesh.morphTargetDictionary.Blink];
    assert(mesh.geometry.morphTargetsRelative);
    let left=0,right=0;
    for(let i=0;i<delta.count;i++) {
      const shift=Math.hypot(delta.getX(i),delta.getY(i),delta.getZ(i));
      if(shift<1e-6) continue;
      const x=attributes.position.getX(i),y=attributes.position.getY(i);
      assert(shift<.018 && Math.abs(x)>.01 && Math.abs(x)<.05 && y>1.33 && y<1.38,
        "眨眼超出眼周 "+[mesh.name,i,x,y,shift]);
      if(x<0) left++; else right++;
    }
    assert(left>100 && right>100);
  }
  for(const [t,amount] of [[3,0],[3.42,1],[4,0],[8.11,1],[9,0]]) {
    actor.update(t,flightShot(t,1920,1080),0);
    assert.equal(face.morphTargetInfluences[0],amount);
    assert.equal(lashes.morphTargetInfluences[0],amount);
  }
  assert(Math.abs((snowAngle(56)-snowAngle(0))-Math.PI*2)<1e-9);
  const camera=new T.PerspectiveCamera(18,1.42,80,90000);
  const pos=new T.Vector3(),palm=new T.Vector3();
  let crossings=0,frames=0;
  const checkpoints=new Set();
  for(let i=0;i<=560;i++) {
    const t=6+i/10;
    const angle=snowAngle(i/10);
    if(i>0) {
      const change=angle-snowAngle((i-1)/10);
      assert(change>0 && change<.02);
    }
    checkpoints.add(Math.floor(angle*2/Math.PI));
    for(const close of [0,1]) {
      const shot=flightShot(t,1920,1080);
      shot.focus=close;
      shot.span*=1+1.14*close;
      shot.orbit=angle;
      actor.update(t,shot,0);
      aimFlightCamera(camera,shot,1204);
      camera.updateMatrixWorld();
      pos.copy(actor.anchors.head).applyMatrix4(actor.group.matrixWorld).project(camera);
      const y=(shot.y-pos.y*602)/1080;
      assert(y>.038 && y<.49,"head outside frame: "+[t,close,y]);
      assert(Math.abs(pos.x)<.46);
      if(i%40===0) {
        actor.group.updateMatrixWorld(true);
        for(const mesh of meshes) {
          for(let j=0;j<mesh.geometry.attributes.position.count;j+=79) {
            mesh.getVertexPosition(j,pos).applyMatrix4(mesh.matrixWorld);
            assert(pos.length()<2000);
            crossings++;
          }
        }
      }
      frames++;
    }
  }
  assert(checkpoints.size>=4);
  for(let i=0;i<=240;i++) {
    const cast=1-Math.abs(i/120-1);
    const shot=flightShot(12,1440,810,cast);
    actor.update(12+i/60,shot,cast);
    const now=actor.anchors.palm;
    if(i) assert(palm.distanceTo(now)<18,"施法手腕跳变");
    palm.copy(now);
    if(i===120) assert(palm.y>1180);
  }
  console.log({bones,meshes:meshes.length,triangles,frames,skinnedSamples:crossings});
}
test().catch(err=>{console.error(err);process.exitCode=1;});
