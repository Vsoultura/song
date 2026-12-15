"use strict";

// 单一的立体角色贯穿所有机位，离屏透明缓冲区的尺寸只随画质和视口改变。
function createStudio(images) {
  const canvas=document.createElement("canvas");
  const T=window.THREE;
  canvas.setAttribute("aria-hidden","true");
  canvas.id="immortal";
  let renderer,scene,camera,model,body,hair,mount,focus,spellLight,glow;
  let unavailable=!T, previousSize=0;
  const anchors={};
  const aspect=1.44;
  function setup() {
    if (!renderer) {
      const gl=canvas.getContext("webgl2",{alpha:true,antialias:false,premultipliedAlpha:true});
      if (!gl) {
        unavailable=true;
        return;
      }
      renderer=new T.WebGLRenderer({canvas,context:gl,antialias:false,alpha:true});
    }
    renderer.setClearColor(0,0);
    $("#lakeLight").after(canvas);
    scene=new T.Scene();
    camera=new T.PerspectiveCamera(27,aspect,.1,45);
    model=new T.Group();
    scene.add(model);
    function texture(img) {
      const map=new T.Texture(img);
      map.colorSpace=T.SRGBColorSpace;
      map.anisotropy=4;
      map.needsUpdate=true;
      return map;
    }
    const portrait=texture(images.portrait);
    body=buildFigure(T,portrait,texture(images.robe));
    hair=buildTresses(T,portrait);
    mount=buildSpirit(T);
    model.add(body.group,hair.group,mount.group);
    focus=new T.Vector3();
    const light=new T.HemisphereLight(0xf7f8ff,0xd7ddff,1.94);
    const key=new T.DirectionalLight(0xfff0e5,1.69);
    key.position.set(-1,2,3.8);
    const moon=new T.DirectionalLight(0x94dfff,3.9);
    moon.position.set(-3,2.8,-4);
    const soft=new T.DirectionalLight(0xffddfc,1.12);
    soft.position.set(2,.6,-.7);
    spellLight=new T.PointLight(0x72eaff,0,.95);
    scene.add(light,key,moon,soft,spellLight);
    const lens=new T.CanvasTexture(glints.ice);
    lens.colorSpace=T.SRGBColorSpace;
    const flare=new T.Sprite(new T.SpriteMaterial({map:lens,transparent:true,depthWrite:false,blending:T.AdditiveBlending}));
    flare.name="conjure";
    body.palm.add(flare);
    glow=new T.Vector3();
    for(const k of ["tip","tail","palm","head","hilt"]) anchors[k]={};
  }
  function frame(w,h,t,shot,cast,density,tall,throttled) {
    if (unavailable || !images.robe.naturalWidth || !images.portrait.naturalWidth) return;
    if(!scene) setup();
    if(!scene) return;
    const {x,y,orbit,elevation,enter,move,zoom,close}=shot;
    const frameHeight=Math.min(h*(tall ? .616:h<540 ? .864:.964),w*(tall ? 1.158:1.024));
    const dh=frameHeight*(1-move)+close*(tall ? 0:Math.max(0,h*1.16-frameHeight))+Math.min(h*(tall ? .581:1),w*(tall ? 1.015:.92))*move;
    const ratio=throttled ? 1.16:Math.max(1.34,density);
    const size=Math.min(throttled ? 960:1200,Math.max(416,Math.ceil(frameHeight*ratio/32)*32));
    if (size!==previousSize) {
      renderer.setSize(Math.round(size*aspect),size,false);
      previousSize=size;
    }
    // 长焦推近，焦点从腰际移向锁骨，沿用同一台相机的透视关系。
    const radius=4.52/zoom+12.15*(1-enter)**2+.235*Math.cos(orbit)**2-.72*close;
    const target=.812+.562*close;
    camera.fov=27-13.8*close;
    camera.updateProjectionMatrix();
    camera.position.set(radius*Math.sin(orbit),target+radius*elevation,radius*Math.cos(orbit));
    camera.lookAt(0,target,0);
    camera.rotateZ(shot.bank);
    model.rotation.set(.024*shot.boost,0,shot.lean*.85);
    body.animate(t,shot,cast);
    mount.update(t,shot.boost,cast);
    mount.group.rotation.x=shot.tilt;
    body.head.localToWorld(focus.set(0,.098,-.068));
    model.worldToLocal(focus);
    hair.group.position.set(focus.x,focus.y-1.504,focus.z+.068);
    hair.update(t,shot.boost,shot.move);
    body.palm.getWorldPosition(glow);
    spellLight.position.copy(glow);
    spellLight.intensity=.0011*easeRange(cast,.54,.94)*(.95+.14*Math.sin(t*3));
    const mote=body.palm.children[0];
    mote.scale.setScalar(.153+.015*Math.sin(t*4));
    mote.material.opacity=easeRange(cast,.26,.86);
    renderer.render(scene,camera);
    function project(name,target,x0,y0,z0) {
      target.localToWorld(focus.set(x0,y0,z0));
      focus.project(camera);
      anchors[name].x=x+focus.x*dh*.5*aspect;
      anchors[name].y=y-focus.y*dh*.5;
    }
    project("tip",mount.group,0,0,1.19);
    project("tail",mount.group,0,0,-1.12);
    project("hilt",mount.group,0,0,-.704);
    project("palm",body.palm,0,0,0);
    project("head",body.head,0,.09,.055);
    canvas.style.transform="translate3d("+(x-dh*aspect/2)+"px,"+(y-dh/2)+"px,0)";
    canvas.style.width=dh*aspect+"px";
    canvas.style.height=dh+"px";
    // 竖屏给歌单保留底部空间，半身跟拍时使衣摆渐隐在云层内。
    const veil=tall && close>0;
    canvas.classList.toggle("mist-edge",veil);
    if(veil) canvas.style.setProperty("--mist-depth",28*easeRange(close,0,.18)+"%");
    return anchors;
  }
  function release() {
    if (!scene) return;
    const resources=new Set();
    scene.traverse(mesh=>{
      if (!mesh.isMesh && !mesh.isSprite) return;
      if(mesh.isMesh) resources.add(mesh.geometry);
      const mats=Array.isArray(mesh.material)?mesh.material:[mesh.material];
      for(const m of mats) {
        resources.add(m);
        if(m.map) resources.add(m.map);
      }
    });
    resources.forEach(r=>r.dispose());
    renderer.renderLists.dispose();
    renderer.setSize(1,1,false);
    canvas.remove();
    previousSize=0;
    scene=camera=model=body=hair=mount=focus=spellLight=glow=null;
  }
  return {frame,release,get unavailable(){return unavailable;}};
}
