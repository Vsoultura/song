"use strict";

// 三维摄影机与角色共用坐标。渲染分辨率只随设备、窗口与性能档改变。
function createSkyStage(image,refresh) {
  const T=window.THREE;
  let canvas,renderer,camera,scene,maiden,blade,trail,flare,light,butterfly;
  let failed=!T,size=0;
  const aspect=1.42;
  const tmp=T && new T.Vector3();
  const anchors={};
  for(const k of ["tip","tail","hilt","palm","head"]) anchors[k]={x:0,y:0};

  function setup() {
    if(!renderer) {
      canvas=document.createElement("canvas");
      canvas.setAttribute("aria-hidden","true");
      canvas.id="immortal";
      try {
        const gl=canvas.getContext("webgl2",{alpha:true,antialias:false,premultipliedAlpha:true});
        if(!gl) {failed=true;return;}
        renderer=new T.WebGLRenderer({canvas,context:gl,antialias:false,alpha:true});
      } catch(error) {
        failed=true;
        console.warn("三维场景初始化失败，已使用原画",error);
        return;
      }
      canvas.addEventListener("webglcontextlost",e=>{
        e.preventDefault();
        failed=true;
        canvas.style.visibility="hidden";
        refresh();
      });
      canvas.addEventListener("webglcontextrestored",()=>{
        failed=false;
        canvas.style.visibility="";
        size=0;
        refresh();
      });
    }
    $("#lakeLight").after(canvas);
    renderer.setClearColor(0,0);
    camera=new T.PerspectiveCamera(18,aspect,80,90000);
    scene=new T.Scene();
    const map=new T.Texture(image);
    map.colorSpace=T.SRGBColorSpace;
    map.anisotropy=4;
    map.needsUpdate=true;
    maiden=buildMaiden(T,map);
    blade=buildSpirit(T);
    blade.group.scale.setScalar(872);
    blade.group.position.y=-16;
    trail=buildSilk(T);
    const key=new T.DirectionalLight(0xfff7eb,2.1);
    key.position.set(-1,3,2);
    scene.add(new T.HemisphereLight(0xdceeff,0x756cac,1.87),key);
    scene.add(blade.group,trail.group,maiden.group);
    // 手心聚光置于手前，施法与收剑共用同一个投影点。
    const lens=new T.CanvasTexture(glints.ice);
    lens.colorSpace=T.SRGBColorSpace;
    const material=new T.SpriteMaterial({map:lens,transparent:true,depthTest:false,depthWrite:false,blending:T.AdditiveBlending});
    flare=new T.Sprite(material);
    flare.renderOrder=6;
    light=new T.Sprite(material.clone());
    light.renderOrder=6;
    maiden.group.add(flare,light);
    butterfly=buildButterfly(T,maiden.group,material);
  }
  function frame(w,h,t,shot,cast,density,low) {
    if(failed || !image.naturalWidth) return;
    if(!scene) setup();
    if(!scene) return;
    const {x,y,tall,move,tilt,boost}=shot;
    const dh=Math.min(h*(tall ? .77:1.115),w*(tall ? 1.51:1.16));
    const ratio=low ? 1.09:Math.max(1.35,density);
    const pixels=Math.min(low ? 992:1248,Math.max(448,Math.ceil(dh*ratio/32)*32));
    if(size!==pixels) {
      renderer.setSize(Math.round(pixels*aspect),pixels,false);
      size=pixels;
    }
    aimFlightCamera(camera,shot,dh);
    maiden.update(t,shot,cast);
    blade.group.rotation.x=tilt;
    blade.update(t,boost,move);
    trail.update(t,shot);
    const magic=easeRange(cast,.27,.94);
    butterfly(t,maiden.anchors.palm,cast);
    flare.position.copy(maiden.anchors.palm);
    flare.scale.setScalar(164+24*Math.sin(t*4));
    flare.material.opacity=.08+.79*magic;
    light.position.copy(maiden.anchors.pin);
    light.scale.setScalar(49);
    light.material.opacity=.17+.58*Math.pow(.5+.5*Math.sin(t*1.98),9);
    renderer.render(scene,camera);
    function project(name,group,point) {
      tmp.copy(point).applyMatrix4(group.matrixWorld).project(camera);
      anchors[name].x=x+tmp.x*dh*.5*aspect;
      anchors[name].y=y-tmp.y*dh*.5;
    }
    project("tip",blade.group,tmp.set(0,0,1.19));
    project("tail",blade.group,tmp.set(0,0,-1.12));
    project("hilt",blade.group,tmp.set(0,0,-.704));
    for(const name of ["head","palm"]) project(name,maiden.group,maiden.anchors[name]);
    canvas.style.transform="translate3d("+(x-dh*aspect/2)+"px,"+(y-dh/2)+"px,0)";
    canvas.style.width=dh*aspect+"px";
    canvas.style.height=dh+"px";
    return anchors;
  }
  function release() {
    if(!scene) return;
    const resources=new Set();
    scene.traverse(obj=>{
      if(!(obj.isMesh || obj.isSprite)) return;
      if(obj.isMesh) resources.add(obj.geometry);
      const m=obj.material;
      resources.add(m);
      if(m.map) resources.add(m.map);
    });
    resources.forEach(r=>r.dispose());
    renderer.renderLists.dispose();
    renderer.setSize(1,1,false);
    canvas.remove();
    size=0;
    scene=camera=maiden=blade=flare=light=trail=butterfly=null;
  }
  return {frame,release};
}
