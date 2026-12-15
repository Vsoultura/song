"use strict";

// 图层与舞台等高时按实际显示像素采样。分档上限限制抗锯齿缓冲区开销。
function actorPixels(height,tier,dpr,light) {
  const scale=Math.min(2,Math.max(light ? 1:1.2,dpr||1))*[1,.92,.78,.62][tier];
  const cap=[light ? 1344:1536,1216,960,736][tier];
  return Math.min(cap,Math.max(448,Math.ceil(height*scale/32)*32));
}

// 三维摄影机与角色共用坐标。渲染分辨率只随设备、窗口与性能档改变。
function createSkyStage(refresh,orbit) {
  const T=window.THREE;
  let canvas,renderer,camera,scene,maiden,blade,trail,flare,light,butterfly;
  let failed=!T,size=0,aura,asset,staged,displayHeight=0;
  const aspect=1.42;
  const tmp=T && new T.Vector3();
  const anchors={};
  for(const k of ["tip","tail","hilt","palm","head"]) anchors[k]={x:0,y:0};

  function targetHeight(w,h,tall) {
    return Math.min(h*(tall ? .77:1.115),w*(tall ? 1.51:1.16));
  }
  function setup(pixels) {
    if(!renderer) {
      canvas=document.createElement("canvas");
      canvas.setAttribute("aria-hidden","true");
      canvas.id="immortal";
      // 在创建 WebGL 上下文之前定好大小，避免第一帧上传后再分配缓冲区。
      canvas.width=Math.round(pixels*aspect);
      canvas.height=size=pixels;
      try {
        const gl=canvas.getContext("webgl2",{alpha:true,antialias:true,premultipliedAlpha:true}) ||
          canvas.getContext("webgl2",{alpha:true,antialias:false,premultipliedAlpha:true});
        if(!gl) {failed=true;orbit.block(true);return;}
        renderer=new T.WebGLRenderer({canvas,context:gl,antialias:true,alpha:true});
      } catch(error) {
        failed=true;
        orbit.block(true);
        console.warn("三维场景初始化失败，已使用原画",error);
        return;
      }
      canvas.addEventListener("webglcontextlost",e=>{
        e.preventDefault();
        failed=true;
        orbit.block(true);
        canvas.style.visibility="hidden";
        refresh();
      });
      canvas.addEventListener("webglcontextrestored",()=>{
        failed=false;
        orbit.block(false);
        canvas.style.visibility="";
        size=0;
        refresh();
      });
    }
    renderer.setClearColor(0,0);
    camera=new T.PerspectiveCamera(18,aspect,80,90000);
    scene=new T.Scene();
    blade=buildSpirit(T);
    trail=buildSilk(T);
    const key=new T.DirectionalLight(0xfff7eb,2.1);
    key.position.set(-1,3,2);
    scene.add(new T.HemisphereLight(0xdceeff,0x756cac,1.87),key);
    scene.add(blade.group,trail.group);
    // 手心聚光置于手前，施法与收剑共用同一个投影点。
    const lens=new T.CanvasTexture(glints.ice);
    lens.colorSpace=T.SRGBColorSpace;
    const material=new T.SpriteMaterial({map:lens,transparent:true,depthTest:false,depthWrite:false,blending:T.AdditiveBlending});
    flare=new T.Sprite(material);
    flare.renderOrder=6;
    light=new T.Sprite(material.clone());
    light.renderOrder=6;
    aura=new T.Group();
    aura.add(flare,light);
    butterfly=buildButterfly(T,aura,material);
  }
  function build(entry) {
    const map=new T.Texture(entry.image);
    if(window.ImageBitmap && entry.image instanceof ImageBitmap) {
      // ImageBitmap 上传不接受 WebGL 的垂直翻转，直接在纹理坐标中处理。
      map.flipY=false;
      map.repeat.y=-1;
      map.offset.y=1;
    }
    map.colorSpace=T.SRGBColorSpace;
    map.anisotropy=Math.min(4,renderer.capabilities.getMaxAnisotropy());
    map.needsUpdate=true;
    return {...buildRider(T,map,entry.asset),asset:entry.asset,map};
  }
  // 只为当前将要切入的一人保留备用网格。换装光圈进行时提前把纹理交给显卡。
  function prepare(entry) {
    if(staged) {
      dispose(staged.group);
      staged=null;
    }
    if(!entry || failed || !maiden || asset===entry.asset || document.hidden) return;
    const next=staged=build(entry);
    requestAnimationFrame(()=>{
      if(next!==staged || failed || document.hidden) return;
      renderer.initTexture(next.map);
      renderer.compile(next.group,camera,scene);
    });
  }
  function dress(entry,actor) {
    const next=actor || (staged?.asset===entry.asset ? staged:build(entry));
    if(staged===next) staged=null;
    else if(staged) prepare(null);
    if(maiden) {
      maiden.group.remove(aura);
      scene.remove(maiden.group);
      dispose(maiden.group);
    }
    asset=next.asset;
    const art=actor ? {}:riderArt(asset);
    maiden=next;
    maiden.group.add(aura);
    scene.add(maiden.group);
    blade.group.scale.setScalar(actor ? 935:art.seat ? 975:872);
    blade.group.position.y=art.seat ? art.base[1]-art.seat:-16;
    const tint=!actor && entry.hero ? riders[entry.hero].hue:0xffffff;
    trail.cloth.color.set(tint);
    light.material.color.set(tint);
  }
  function frame(w,h,t,shot,cast,tier,entry,actor) {
    if(!shot.visibility) {
      if(canvas) canvas.style.opacity=0;
      return;
    }
    if(failed || (!actor && !entry.image.width)) return;
    const {x,y,tall,move,tilt,boost}=shot;
    const dh=targetHeight(w,h,tall);
    const pixels=actorPixels(dh,tier,devicePixelRatio,state.lightEffects);
    if(!scene) setup(pixels);
    if(!scene) return;
    if(!canvas.isConnected) $("#lakeLight").after(canvas);
    if(!maiden || asset!==(actor?.asset || entry.asset)) {
      dress(entry,actor);
      canvas.dataset.rider=asset;
    }
    canvas.classList.toggle("close-shot",shot.focus>.06);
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
    canvas.style.opacity=shot.visibility;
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
    if(displayHeight!==dh) {
      displayHeight=dh;
      canvas.style.width=dh*aspect+"px";
      canvas.style.height=dh+"px";
    }
    return anchors;
  }
  function dispose(group) {
    const resources=new Set();
    group.traverse(obj=>{
      if(!(obj.isMesh || obj.isSprite)) return;
      if(obj.isMesh) resources.add(obj.geometry);
      if(obj.isSkinnedMesh) resources.add(obj.skeleton);
      const m=obj.material;
      resources.add(m);
      if(m.map) resources.add(m.map);
    });
    resources.forEach(r=>r.dispose());
  }
  function release() {
    prepare(null);
    if(!scene) return;
    dispose(scene);
    // 雪霁会缓存同一副骨架。卸下这次创建的掌光、发簪光和光蝶，
    // 否则从纯歌单回来会把旧光源连同下一套光源再次提交给显卡。
    if(maiden) {
      maiden.group.remove(aura);
      scene.remove(maiden.group);
    }
    renderer.renderLists.dispose();
    renderer.setSize(1,1,false);
    canvas.remove();
    size=displayHeight=0;
    scene=camera=maiden=blade=flare=light=trail=butterfly=aura=null;
  }
  return {prepare,frame,release};
}
