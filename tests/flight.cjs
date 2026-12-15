"use strict";

// 离线运行 node tests/flight.cjs。直接使用站内相机与骨架，无需安装依赖。
const {readFileSync}=require("node:fs");
const assert=require("node:assert/strict");
const T=require("../assets/vendor/three.min.js");
const scripts=["motion","riders","wardrobe"].map(name=>readFileSync(__dirname+"/../"+name+".js","utf8"));
const {buildRider,flightShot,aimFlightCamera,createFlightCamera,riders,swordForms}=Function("$","reducedMotion",scripts.join("\n")+
  "\nreturn {buildRider,flightShot,aimFlightCamera,createFlightCamera,riders,swordForms};")(
    ()=>({querySelector:()=>({}),setAttribute(){},addEventListener(){}}), {matches:false});
const camera=new T.PerspectiveCamera(18,1.42,80,90000);
const modelToClip=new T.Matrix4(),p=new T.Vector3();
let frames=0,triangles=0,min=Infinity,max=0;

function checkPose(asset,form) {
  const director=createFlightCamera(()=>{}, {hold(){},auto(){}});
  const actor=buildRider(T,null,asset);
  // 对比每个三角形在原画及镜头里的有向面积，归一化远近景缩放。
  // 反号代表翻面，接近零代表过度挤压。连透明区域的网格也检查。
  const checks=actor.group.children.map(mesh=>{
    const {position,uv}=mesh.geometry.attributes;
    const indices=mesh.geometry.index.array;
    const x=new Float64Array(position.count),y=new Float64Array(position.count);
    const area=new Float64Array(indices.length/3);
    for(let i=0;i<indices.length;i+=3) {
      const a=indices[i],b=indices[i+1],c=indices[i+2];
      area[i/3]=1024*1536*((uv.getX(b)-uv.getX(a))*(uv.getY(c)-uv.getY(a))-
        (uv.getY(b)-uv.getY(a))*(uv.getX(c)-uv.getX(a)));
    }
    return (clock,cast)=>{
      for(let i=0;i<position.count;i++) {
        p.fromBufferAttribute(position,i).applyMatrix4(modelToClip);
        x[i]=p.x*camera.aspect*765.5;
        y[i]=p.y*765.5;
      }
      for(let i=0;i<indices.length;i+=3) {
        const a=indices[i],b=indices[i+1],c=indices[i+2];
        const ratio=((x[b]-x[a])*(y[c]-y[a])-(y[b]-y[a])*(x[c]-x[a]))/area[i/3];
        if(!(ratio>.12 && ratio<2.2)) {
          assert.fail(JSON.stringify({asset,form,clock,cast,ratio,u:uv.getX(a),v:uv.getY(a)}));
        }
        min=Math.min(min,ratio);
        max=Math.max(max,ratio);
      }
      triangles+=area.length;
    };
  });

  function frame(clock,cast,wind=clock) {
    const shot=flightShot(clock,1440,810,cast,form);
    director.apply(shot,clock,1,1440,810,true);
    assert.equal(Math.sign(shot.orbit),asset.endsWith("L") ? 1:-1);
    aimFlightCamera(camera,shot,shot.span);
    camera.updateMatrixWorld();
    actor.update(wind,shot,cast);
    actor.group.updateMatrixWorld();
    modelToClip.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)
      .multiply(actor.group.matrixWorld);
    for(const check of checks) check(clock,cast);
    for(const [w,h] of [[1440,810],[1024,768],[844,390],[390,844],[768,1024]]) {
      const view=flightShot(clock,w,h,cast,form);
      director.apply(view,clock,1,w,h,true);
      for(const anchor of Object.values(actor.anchors)) {
        p.copy(anchor).applyMatrix4(modelToClip);
        const x=(view.x+.5*p.x*camera.aspect*view.span)/w;
        const y=(view.y-.5*p.y*view.span)/h;
        assert(x>0 && x<1 && y>0 && y<1,"人物锚点离开画面");
      }
    }
    frames++;
  }
  // 原始御风逐 0.1 秒回归，其余剑式分段采样，覆盖不同飞行时刻手动施法。
  const original=asset==="moonR" && form===0;
  for(let i=0;i<=600;i+=original ? 1:6) frame(i/10,0);
  for(const clock of [0,3,6,12,17,21,33,40,57]) {
    for(let i=0;i<=50;i+=original ? 1:5) frame(clock,i/50,clock+2*i/50);
  }
  for(let i=0;i<120;i+=original ? 1:6) frame(33,1,33+i*.5);
  for(const pan of [-4,4]) for(const tilt of [-1,1]) {
    director.rotate(pan,tilt);
    for(let i=0;i<60;i+=2) frame(6+i,0,6+i);
    for(let i=0;i<=12;i++) frame(15,i/12,15+i*.16);
  }
}
for(const {id} of riders) {
  swordForms.forEach(({view},form)=>checkPose(id+view,form));
}
console.log({combinations:riders.length*swordForms.length,frames,triangles,min,max});
