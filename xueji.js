"use strict";

// Blender 导出的骨骼、贴图都在同一个 GLB。脚本封装让 file:// 也能离线使用。
async function loadSnow(T) {
  const bytes=await new Promise((resolve,reject)=>{
    const script=document.createElement("script");
    script.src="assets/xueji.js?v=20";
    const timer=setTimeout(()=>finish(false),30000);
    function finish(ok) {
      clearTimeout(timer);
      script.remove();
      script.onerror=script.onload=null;
      if(ok && script.model) resolve(script.model);
      else reject(new Error("雪霁载入失败"));
      delete script.model;
    }
    script.onload=()=>finish(true);
    script.onerror=()=>finish(false);
    document.head.append(script);
  });
  const raw=atob(bytes);
  const binary=new Uint8Array(raw.length);
  for(let j=0;j<raw.length;j++) binary[j]=raw.charCodeAt(j);
  const stream=new Blob([binary]).stream().pipeThrough(new DecompressionStream("gzip"));
  const glb=await new Response(stream).arrayBuffer();
  const file=await new GLTFLoader().parseAsync(glb,"");
  // 解码器可能在贴图损坏时仍然返回可用的几何体。不要把缺少妆面的角色送上直播画面。
  for(const name of ["Porcelain","Satin","Gossamer"]) {
    if(!file.scene.getObjectByName(name)?.material.map?.image) throw new Error("缺少贴图 "+name);
  }
  return snowRig(T,file.scene);
}

// 用同一套骨骼变形和视空间布光，无阴影贴图、全屏后处理或逐帧纹理上传。
function snowMaterial(T,source,gaze) {
  const kind=source.name;
  const eyelids=kind==="Lids",face=kind==="Porcelain" || eyelids,skin=kind==="Skin";
  const hair=kind==="Hair",jewel=kind==="Jewels",gauze=kind==="Gossamer";
  const m=new T.MeshLambertMaterial({
    name:kind,vertexColors:true,map:source.map,side:T.DoubleSide,
    transparent:gauze,depthWrite:!gauze,opacity:gauze ? .65:1
  });
  m.forceSinglePass=true;
  m.customProgramCacheKey=()=>kind;
  m.onBeforeCompile=shader=>{
    if(kind==="Eyes") {
      shader.uniforms.gaze={value:gaze};
      shader.fragmentShader="uniform vec2 gaze;\n"+shader.fragmentShader;
    }
    if(hair || kind==="Eyes") {
      shader.vertexShader="varying vec2 surfaceUV;\n"+shader.vertexShader.replace("#include <uv_vertex>",
        "#include <uv_vertex>\n surfaceUV=uv;");
      shader.fragmentShader="varying vec2 surfaceUV;\n"+shader.fragmentShader;
    }
    shader.fragmentShader=shader.fragmentShader.replace("#include <opaque_fragment>",`
      vec3 eye=normalize(vViewPosition);
      vec3 sun=normalize(vec3(-.51,.68,.62));
      float key=clamp(.52+.48*dot(normal,sun),0.,1.);
      float rim=pow(1.-clamp(dot(normal,eye),0.,1.),2.7);
      float glint=pow(max(0.,dot(normal,normalize(eye+sun))),${jewel?"34.":"19."});
      vec3 moon=vec3(.50,.81,1.)*(.54+.46*normal.y);
      vec3 fill=mix(vec3(.32,.36,.61),vec3(1.07,1.03,1.04),key*key);
      ${face ? "fill=mix(vec3(.55,.45,.52),vec3(1.028,1.014,1.),key*key);" : ""}
      outgoingLight=diffuseColor.rgb*fill+moon*rim*${hair?".23":face?".09":skin?".16":".52"}
                    +vec3(1.,.93,.82)*glint*${jewel?".87":hair?".058":face?".021":skin?".021":".095"};
      ${hair ? `
        float w=surfaceUV.x*97.+.24*sin(surfaceUV.y*12.);
        float strands=.21*sin(w*2.)+.14*cos(w*5.)+.25*sin(w*.78);
        float band=pow(abs(sin(surfaceUV.y*5.8+.43*sin(surfaceUV.x*6.))),8.);
        float detail=clamp(1.-fwidth(w)*.24,0.,1.);
        outgoingLight*=.77+detail*strands*.78;
        outgoingLight+=vec3(.043,.062,.112)*band*key*(.48+.7*detail*strands);
      ` : ""}
      ${kind==="Eyes" ? `
        vec2 d=(surfaceUV-.5)*2.-gaze;
        float r=length(d);
        float phi=atan(d.y,d.x);
        float stria=.7+.1*sin(41.*phi+3.*r)+.17*sin(74.*phi-5.*r);
        vec3 iris=mix(vec3(.048,.055,.11),vec3(.15,.39,.59),smoothstep(-.22,.79,d.y))*stria;
        iris*=.23+.77*(1.-smoothstep(.71,1.,r));
        iris=mix(vec3(.016,.009,.019),iris,smoothstep(.41,.62,r));
        vec3 sclera=mix(vec3(.29,.22,.29),vec3(.82,.7,.68),smoothstep(-.4,.4,d.y));
        outgoingLight=mix(iris,sclera,smoothstep(.94,1.03,r));
        outgoingLight*=.58+.42*smoothstep(-.61,.36,d.y);
        outgoingLight+=vec3(.038,.085,.128)*(1.-smoothstep(.04,.42,length(d-vec2(.31,.68))));
        outgoingLight+=vec3(.76,.9,1.)*(1.-smoothstep(.10,.18,length(d+vec2(.21,.33))));
        outgoingLight+=vec3(.73,.86,1.)*(1.-smoothstep(.04,.096,length(d-vec2(.28,.37))));
      ` : ""}
      ${skin ? "outgoingLight*=vec3(1.,.96,.97);" : ""}
      #include <opaque_fragment>
    `);
  };
  return m;
}

function snowRig(T,rig) {
  const group=new T.Group();
  const b=Object.create(null);
  const gaze=new T.Vector2();
  const anchors={head:new T.Vector3(),palm:new T.Vector3(),pin:new T.Vector3()};
  rig.scale.setScalar(1000);
  rig.traverse(o=>{
    if(o.isBone) b[o.name]=o;
    if(!o.isSkinnedMesh) return;
    // 形变后边界可超出静止时的包围球。始终只有一位主角，不重新遍历顶点。
    o.frustumCulled=false;
    const src=o.material;
    o.material=snowMaterial(T,src,gaze);
    src.dispose();
  });
  group.add(rig);
  const {sin,cos}=Math;
  const inverse=new T.Matrix4();
  const lids=rig.getObjectByName("Lids");
  const face=rig.getObjectByName("Porcelain");
  const locks=[],trains=[];
  for(let i=0;i<3;i++) {
    locks.push(Array.from({length:5},(_,j)=>b["Tress"+i+j]));
    trains.push(Array.from({length:4},(_,j)=>b["Train"+i+j]));
  }
  const sleeves=["R","L"].map(k=>[0,1,2].map(i=>b["Sleeve"+k+i]));
  const sashes=[-1,1].map(k=>[0,1,2,3].map(j=>b["Sash"+k+j]));
  const fingers=["R","L"].map(k=>[0,1,2,3].map(j=>[b["Finger"+k+j+"0"],b["Finger"+k+j+"1"]]));
  function update(t,shot,cast) {
    const {boost,bank,tilt}=shot;
    const gather=easeRange(cast,0,.36)*(1-easeRange(cast,.31,.72));
    const lift=easeRange(cast,.14,.77);
    const open=easeRange(cast,.49,1);
    const breath=sin(t*1.74),wind=t*2.19;
    const gesture=(.5+.5*sin(t*.83))**3*(1-lift);
    const cycle=t%11.8;
    const blink=at=>easeRange(cycle,at-.095,at)*(1-easeRange(cycle,at+.015,at+.14));
    lids.morphTargetInfluences[0]=blink(3.42)+blink(8.11);
    face.morphTargetInfluences[0]=lids.morphTargetInfluences[0];
    // A small shared eye movement leads the head toward the raised palm.
    // Both pupils follow the same direction, without moving skin or eyelids.
    gaze.set(.047*sin(.74*t)-.036*sin(.49*t)-.14*gather-.058*open,
      .021*sin(t*1.13)+.097*gather-.025*open);
    group.rotation.x=tilt;
    b.Spine.rotation.set(.04+.095*boost+.016*breath-.066*lift,-.156+.105*sin(t*.62)+.18*lift,
      -.5*bank+.016*cos(t*.89));
    b.Throat.rotation.set(-.02-.061*boost,-.039-.05*cos(t*.61),-.014);
    b.Head.rotation.set(.018-.028*lift+.039*sin(t*.87),-.088+.18*sin(t*.49)-.076*gesture+.12*lift,
      -.039+.027*breath+.046*lift);
    // 肩先收，前臂再托起，腕部最后展开。收剑共用原路径，避免姿势跳帧。
    b.ArmR0.rotation.set(-.034-.15*gesture-.43*lift,-.077+.18*gather-.22*open,
      -.072+.068*breath-.16*open);
    b.ArmR1.rotation.set(-.044-.18*gesture-.59*lift+.18*open,.18+.36*gather-.18*lift,.054*breath);
    b.ArmR2.rotation.set(.02-.11*gesture+.19*lift-.41*open,-.05+.06*cos(t*1.74),-.09+.29*open);
    b.ArmL0.rotation.set(-.078-.045*breath-.19*lift,.051*cos(t*.85),.025+.024*breath+.13*lift);
    b.ArmL1.rotation.set(-.18-.088*sin(t*.8)-.38*lift,-.36-.16*gesture-.21*lift,-.11);
    b.ArmL2.rotation.set(-.14+.071*cos(wind),-.12,-.11);
    for(let i=0;i<3;i++) {
      for(let j=0;j<5;j++) {
        const p=wind-.85*j+i*1.84;
        locks[i][j].rotation.set((.044+.008*j)*sin(p)+.026*boost-.019-.018*lift,
          .054*cos(p*.83)-.024*(i-1)*open,.036*sin(p*1.15));
      }
      for(let j=0;j<4;j++) {
        const p=wind-.79*j+.94*i;
        trains[i][j].rotation.set(.035*sin(p)-.02+.052*boost+.05*open,
          .024*cos(p*.71),.033*sin(.83*p));
      }
    }
    for(let i=0;i<2;i++) {
      for(let j=0;j<3;j++) {
        const p=wind+i*1.95-j;
        sleeves[i][j].rotation.set(.046*sin(p)+.047*boost+(i ? .086:.19)*lift,.037*cos(p),.045*sin(p*.71));
      }
      for(let j=0;j<4;j++) {
        const p=wind+i*1.7-.84*j;
        sashes[i][j].rotation.set(.072*sin(p)+.06*boost,.045*cos(p),.06*sin(p*.79));
        const curl=(i ? .12:.035)+.033*j+.06*sin(1.14*t+j*.3)+.21*gather-.08*open;
        const [base,tip]=fingers[i][j];
        base.rotation.set(-curl*.8,.019*(j-1.5)*open,-curl*.48);
        tip.rotation.set(-curl,-.03*open,-curl*.56);
      }
      b[i?"Drop10":"Drop-10"].rotation.set(.19+boost*.31+.088*sin(t*3.15+i),0,.107*cos(t*2.5+i));
    }
    b.Pearl0.rotation.set(-.084-.044*sin(wind),0,.127*sin(t*2));
    // 只向下更新一次骨架。剑阵、蝴蝶、萤光都从同一只手的世界变换取位置。
    group.updateWorldMatrix(true,true);
    inverse.copy(group.matrixWorld).invert();
    anchors.palm.set(-.031,.027,.055).applyMatrix4(b.ArmR2.matrixWorld).applyMatrix4(inverse);
    anchors.head.set(0,.058,.075).applyMatrix4(b.Head.matrixWorld).applyMatrix4(inverse);
    anchors.pin.set(-.089,.16,.02).applyMatrix4(b.Head.matrixWorld).applyMatrix4(inverse);
  }
  return {group,anchors,update,asset:"snow"};
}

// 每圈在前方停留更久，掠过背面后回到侧前方。手动转镜时固定机位，直到再按环绕。
function snowAngle(t) {
  const phase=Math.max(0,t)/56*Math.PI*2;
  return -.94+phase-.51*Math.sin(phase-1)-.51*Math.sin(1);
}

function createSnowOrbit(refresh) {
  const mode=$("#snowKey"),orbit=$("#orbitKey"),zoom=$("#focusKey");
  const row=$("#flightControls");
  const key=storageKey+":snow";
  const supported=!!(window.THREE && window.GLTFLoader && window.DecompressionStream);
  let enabled=supported,busy=false,model=null,blocked=false;
  let seconds=0,angle=-.94,bias=0,manual=0,auto=!reducedMotion.matches;
  let detail=false,close=0;
  try {enabled=enabled && localStorage.getItem(key)!=="0";} catch {}
  function label() {
    const active=!!(enabled && model && !blocked);
    row.classList.toggle("snow",active);
    mode.hidden=blocked || !supported;
    mode.setAttribute("aria-pressed",String(active));
    mode.setAttribute("aria-busy",String(busy && enabled));
    mode.title=active ? "切换到原画仙子 · V":"切换到三维仙子雪霁 · V";
    mode.setAttribute("aria-label",mode.title);
    mode.querySelector("b").textContent=active?"原画":"雪霁";
    mode.querySelector("em").textContent=active?"2D":"3D";
    orbit.setAttribute("aria-pressed",String(auto));
    orbit.title=reducedMotion.matches?"转动 45° · O":auto?"固定当前视角 · O":"自动环绕 · O";
    orbit.setAttribute("aria-label",orbit.title);
    orbit.querySelector("b").textContent=reducedMotion.matches?"转镜":auto?"定镜":"环绕";
    zoom.setAttribute("aria-pressed",String(detail));
    zoom.title=detail?"查看全身 · Z":"人物近景 · Z";
    zoom.setAttribute("aria-label",zoom.title);
    zoom.querySelector("b").textContent=detail?"全身":"近景";
  }
  function preload() {
    if(!enabled || blocked || busy || model) return;
    busy=true;
    label();
    loadSnow(THREE).then(actor=>{
      model=actor;
      busy=false;
      label();
      refresh();
    },error=>{
      busy=enabled=false;
      label();
      console.warn("三维仙子暂不可用，保留原画",error);
      if(document.documentElement.classList.contains("home")) toast("三维载入失败，已保留原画仙子");
    });
  }
  function toggle() {
    if(!supported || blocked) return;
    enabled=!enabled;
    try {localStorage.setItem(key,enabled?"1":"0");} catch {}
    preload();
    label();
    refresh();
  }
  function rotate(delta) {
    if(auto) {
      manual=angle;
      auto=false;
      label();
    }
    manual+=delta;
    if(reducedMotion.matches) refresh();
  }
  function automate() {
    if(reducedMotion.matches) return rotate(Math.PI/4);
    if(auto) rotate(0);
    else {
      bias=angle-snowAngle(seconds);
      auto=true;
      label();
    }
  }
  function near() {
    detail=!detail;
    label();
    refresh();
  }
  function frame(shot,t,dt,h) {
    if(!model || !enabled || blocked) return;
    const calm=reducedMotion.matches;
    const {move,enter}=shot;
    if(auto && !calm && !move && t>=5.55) seconds+=dt;
    if(auto) angle=snowAngle(seconds)+bias+.12*(1-enter);
    else angle+= (manual-angle)*(calm ? 1:1-Math.exp(-dt*21));
    close+= (Number(detail)-close)*(calm ? 1:1-Math.exp(-dt*4.6));
    const focus=close*enter*(1-move);
    // 转到正面施法时走短弧。施法期间冻结自动机位，收剑后沿原路回到当前航线。
    const delta=-.31-angle;
    shot.orbit=angle+move*Math.atan2(Math.sin(delta),Math.cos(delta));
    shot.turn=.5+.5*Math.cos(shot.orbit);
    shot.focus=focus;
    shot.y+=((shot.tall ? .389:.493)*h-shot.y)*focus;
    shot.elevation=-.044+.064*Math.cos(t*.28)+.016*move+.04*focus;
    shot.tilt=(-.012+.032*Math.sin(t*.63)+.025*Math.cos(shot.orbit))*(1-move);
    // 侧飞时稍微退镜，保留右下角控件与剑锋之间的空隙。
    const profile=Math.sin(shot.orbit)**2;
    shot.span*=(1+1.14*focus)*(1-.045*profile*(1-move)*(1-focus));
    shot.bank*=.6;
    return model;
  }
  mode.addEventListener("click",toggle);
  orbit.addEventListener("click",automate);
  zoom.addEventListener("click",near);
  orbit.addEventListener("wheel",e=>{
    if(e.ctrlKey) return;
    e.stopPropagation();
    e.preventDefault();
    rotate(Math.sign(e.deltaY || e.deltaX)*.13);
  },{passive:false});
  label();
  return {preload,frame,rotate,automate,near,toggle,
    get active(){return enabled && !!model && !blocked;},
    block(value){blocked=value;label();},
    reset(){if(auto) {seconds=bias=0;angle=-.94;}}
  };
}
