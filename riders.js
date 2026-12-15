"use strict";

// 每个视角的骨点均量自该张原画。单位为像素，鞋底与侧坐承重点单独记录。
// 左侧画面沿用画师给出的纹理方向；关节局部横轴始终指向伸出的手。
const riderSheets={
  moonR:{focus:[591,184],pin:[521,109],palm:[944,552],base:[554,1533],
    neck:[575,289],shoulder:[651,357],elbow:[751,521],wrist:[882,559]},
  moonL:{focus:[266,232],pin:[404,156],palm:[65,464],base:[456,1501],
    neck:[337,333],shoulder:[283,410],elbow:[246,536],wrist:[130,488]},
  moonS:{focus:[590,210],pin:[497,115],palm:[926,309],base:[515,1531],seat:855,
    neck:[558,292],shoulder:[649,374],elbow:[746,476],wrist:[854,361]},
  roseR:{focus:[587,179],pin:[511,91],palm:[938,467],base:[519,1530],
    neck:[578,282],shoulder:[657,363],elbow:[744,535],wrist:[875,494]},
  roseL:{focus:[234,224],pin:[366,120],palm:[63,423],base:[389,1502],
    neck:[280,316],shoulder:[237,390],elbow:[185,498],wrist:[124,449]},
  roseS:{focus:[584,196],pin:[536,47],palm:[928,312],base:[516,1520],seat:861,
    neck:[577,300],shoulder:[662,380],elbow:[747,509],wrist:[850,357]},
  jadeR:{focus:[591,179],pin:[547,55],palm:[947,442],base:[518,1530],
    neck:[565,275],shoulder:[646,337],elbow:[751,498],wrist:[875,463]},
  jadeL:{focus:[261,202],pin:[304,76],palm:[62,461],base:[456,1519],
    neck:[316,282],shoulder:[258,374],elbow:[210,515],wrist:[136,495]},
  jadeS:{focus:[597,200],pin:[528,70],palm:[922,337],base:[504,1525],seat:848,
    neck:[554,303],shoulder:[651,380],elbow:[745,516],wrist:[845,372]},
  irisR:{focus:[617,192],pin:[601,42],palm:[947,473],base:[551,1531],
    neck:[605,290],shoulder:[685,360],elbow:[780,549],wrist:[878,501]},
  irisL:{focus:[226,194],pin:[273,64],palm:[62,437],base:[395,1519],
    neck:[272,277],shoulder:[228,362],elbow:[184,508],wrist:[126,470]},
  irisS:{focus:[616,204],pin:[616,46],palm:[932,295],base:[530,1522],seat:844,
    neck:[578,298],shoulder:[673,371],elbow:[755,476],wrist:[862,340]},
  peachR:{focus:[592,179],pin:[511,73],palm:[946,428],base:[561,1522],
    neck:[572,276],shoulder:[660,352],elbow:[758,494],wrist:[873,459]},
  peachL:{focus:[262,197],pin:[390,71],palm:[65,301],base:[362,1488],
    neck:[322,287],shoulder:[265,353],elbow:[235,421],wrist:[128,340]},
  peachS:{focus:[624,209],pin:[528,81],palm:[930,314],base:[577,1513],seat:884,
    neck:[591,324],shoulder:[674,395],elbow:[745,496],wrist:[851,366]},
  frostR:{focus:[657,181],pin:[550,121],palm:[951,425],base:[644,1503],
    neck:[612,274],shoulder:[688,354],elbow:[786,570],wrist:[881,571]},
  frostL:{focus:[280,205],pin:[412,149],palm:[74,319],base:[409,1501],
    neck:[319,290],shoulder:[273,379],elbow:[212,509],wrist:[137,462]},
  frostS:{focus:[574,187],pin:[465,122],palm:[934,187],base:[495,1509],seat:813,
    neck:[532,283],shoulder:[613,363],elbow:[724,473],wrist:[858,351]}
};
function riderArt(asset) {return riderSheets[asset];}

function buildRider(T,map,asset) {
  const art=riderArt(asset);
  const seated=!!art.seat,side=asset.endsWith("L") ? -1:1;
  const {cos,sin}=Math;
  const fan=asset.startsWith("frost");
  const V=()=>new T.Vector3();
  const forward=x=>side===1 ? x:1024-x;
  const center=forward(art.base[0]),axis=forward(art.neck[0]);
  const headX=forward(art.focus[0]),jaw=art.focus[1]+79;
  const sx=forward(art.shoulder[0]),sy=art.shoulder[1];
  const ex=forward(art.elbow[0]),ey=art.elbow[1],wx=forward(art.wrist[0]);
  const group=new T.Group();
  group.scale.x=side;
  const curve=(x,at,width)=>Math.exp(-(((x-at)/width)**2));
  function bind(px,y) {
    const x=forward(px);
    const z=46*curve(x,headX,138)*curve(y,jaw-92,162)
      +85*curve(x,axis,169)*curve(y,sy+95,240)
      +85*curve(x,wx,145)*curve(y,ey,200)
      -205*easeRange(axis-x,98,492)*(1-easeRange(y,1230,1510))
      +(seated ? 141*curve(x,776,220)*curve(y,796,239):0);
    const k=1-z/6500;
    return new T.Vector3((x-center)*k,765+(art.base[1]-765-y)*k,z);
  }
  const vertices=[],uv=[],colors=[],indices=[];
  const nx=61,ny=94;
  for(let row=0;row<=ny;row++) for(let col=0;col<=nx;col++) {
    const x=1024*col/nx,y=1536*row/ny,px=forward(x);
    const k=vertices.length;
    // 从额冠到下颌由颈关节整体驱动，发尾、衣袖和手腕均不能牵动五官。
    const head=easeRange(x,headX-217,headX-109)*(1-easeRange(y,jaw,jaw+106))*(1-easeRange(x,headX+91,headX+174));
    const trunk=1-easeRange(y,seated ? 470:650,seated ? 815:1350);
    const hair=(1-head)*easeRange(axis-x,135,482)*(1-easeRange(y,338,663));
    const hem=easeRange(axis-x,asset.startsWith("peach") ? 143:88,486)*easeRange(y,471,1098);
    // 取肘下负空间做权重过渡，膝盖和腰间手不随前臂运动。
    const reach=(1-head)*easeRange(x,sx-53,ex+51)*easeRange(y+.52*(x-ex),sy-(fan?298:139),sy+(fan?-6:69));
    const hanging=seated ? 1-easeRange(y,500,728):1-easeRange(y,ey+120,ey+515);
    const fore=easeRange(x,ex-49,ex+60);
    const hand=easeRange(x,wx-67,wx+10)*(1-easeRange(y,ey+23,ey+152));
    const leg=seated ? easeRange(y,872,1400):0;
    const edge=easeRange(x,0,51);
    uv.push(px/1024,1-y/1536);
    colors.push(1,1,1,edge);
    vertices.push({p:bind(px,y),x,y,head,trunk,hair,hem,reach:reach*hanging,fore,hand,leg});
    if(row && col) indices.push(k-nx-2,k-1,k-nx-1,k-nx-1,k-1,k);
  }
  const geometry=new T.BufferGeometry();
  const pos=new T.BufferAttribute(new Float32Array(vertices.length*3),3);
  pos.setUsage(T.DynamicDrawUsage);
  geometry.setAttribute("position",pos);
  geometry.setAttribute("uv",new T.Float32BufferAttribute(uv,2));
  geometry.setAttribute("color",new T.Float32BufferAttribute(colors,4));
  geometry.setIndex(indices);
  const material=new T.MeshBasicMaterial({map,vertexColors:true,side:T.DoubleSide,alphaTest:.018,
    transparent:true,depthWrite:false});
  // 缩小时保留绣线，脸部单独按当前屏幕像素的采样范围补偿高频对比。
  // 远景恢复正常 mip 过滤；透明轮廓、发丝和皮肤亮部不作过锐化。
  material.onBeforeCompile=shader=>{
    shader.uniforms.eyeCenter={value:new T.Vector2(art.focus[0]/1024,1-art.focus[1]/1536)};
    shader.fragmentShader="uniform vec2 eyeCenter;\n"+shader.fragmentShader.replace("#include <map_fragment>",`
      vec2 sourceSize = vec2(1024.0,1536.0);
      vec2 dx = dFdx(vMapUv), dy = dFdy(vMapUv);
      float footprint = max(length(dx*sourceSize),length(dy*sourceSize));
      float quality = 1.0 - smoothstep(3.7,6.0,footprint);
      vec2 offset = (vMapUv-eyeCenter)*sourceSize;
      float facial = quality*(1.0-smoothstep(64.0,130.0,length(offset)));
      float lod = max(0.0,log2(max(1.0,footprint))-.28*quality-.21*facial);
      vec4 texel = textureLod(map,vMapUv,lod);
      if (facial>.005 && texel.a>.96) {
        vec3 nearby = .25*(
          textureLod(map,vMapUv+dx,lod).rgb+textureLod(map,vMapUv-dx,lod).rgb+
          textureLod(map,vMapUv+dy,lod).rgb+textureLod(map,vMapUv-dy,lod).rgb);
        vec3 diff = clamp(texel.rgb-nearby,-.075*texel.rgb-.009,vec3(.064));
        texel.rgb = clamp(texel.rgb+.58*facial*diff,0.0,1.0);
      }
      diffuseColor *= texel;
    `);
  };
  material.forceSinglePass=true;
  const mesh=new T.Mesh(geometry,material);
  mesh.frustumCulled=false;
  mesh.renderOrder=5;
  group.add(mesh);
  const joint=point=>({pivot:bind(...point),matrix:new T.Matrix4()});
  const hip=joint([art.base[0],art.seat||707]),neck=joint(art.neck);
  const shoulder=joint(art.shoulder),elbow=joint(art.elbow),wrist=joint(art.wrist);
  const p=V(),q=V(),r=V(),angle=new T.Euler();
  function pose(j,parent,pitch,yaw,roll) {
    const a=j.pivot,m=j.matrix;
    m.makeRotationFromEuler(angle.set(pitch,yaw,roll,"YXZ"));
    m.setPosition(q.copy(a).applyMatrix4(m).negate().add(a));
    if(parent) m.premultiply(parent.matrix);
  }
  const anchors={palm:V(),head:V(),pin:V()};
  const face=bind(...art.focus),palm=bind(...art.palm),pin=bind(...art.pin);
  function update(t,shot,cast) {
    const {boost,move,gesture,lean,nod}=shot;
    const breath=sin(t*1.5),wind=sin(t*2.31+.6);
    const gather=easeRange(cast,0,.26)*(1-easeRange(cast,.26,.51));
    const reach=easeRange(cast,.18,.91);
    const extend=(fan ? .55:1)*((seated ? .45:.67)*gesture+.037*sin(t*.95)-.093*gather+(seated ? .16:.262)*reach);
    const upper=.33*extend+.021*breath;
    const lower=.67*extend;
    const hand=-.54*extend+.045*sin(1.73*t+.2);
    group.rotation.y=shot.yaw;
    pose(hip,null,.018*breath+.035*boost,.044*sin(.61*t),lean-.029*boost+.019*sin(t*.81));
    pose(neck,hip,.021*wind+.04*move,.042*sin(t*.51+.21),nod*.72+.029*cos(t*.72)-.038*reach);
    pose(shoulder,hip,.033*wind,-.085*reach,upper);
    pose(elbow,shoulder,-.071*reach,-.078*reach,lower);
    pose(wrist,elbow,.034*breath,.033*wind,hand);
    anchors.head.copy(face).applyMatrix4(neck.matrix);
    anchors.pin.copy(pin).applyMatrix4(neck.matrix);
    anchors.palm.copy(palm).applyMatrix4(wrist.matrix);
    for(let i=0;i<vertices.length;i++) {
      const v=vertices[i];
      p.copy(v.p).applyMatrix4(hip.matrix);
      if(v.head) p.lerp(q.copy(v.p).applyMatrix4(neck.matrix),v.head);
      if(v.trunk<1) p.lerp(v.p,1-v.trunk);
      if(v.reach) {
        r.copy(v.p).applyMatrix4(shoulder.matrix);
        if(v.fore) r.lerp(q.copy(v.p).applyMatrix4(elbow.matrix),v.fore);
        if(v.hand) r.lerp(q.copy(v.p).applyMatrix4(wrist.matrix),v.hand);
        const drop=Math.max(0,v.y-ey);
        r.x-=drop*sin(upper+lower*v.fore+hand*v.hand);
        r.y-=drop*(1-cos(upper+lower*v.fore+hand*v.hand));
        p.lerp(r,v.reach);
      }
      if(v.hair) {
        const a=t*2.44+v.x*.011+v.y*.0013;
        p.y+=v.hair*(52*sin(a)+38*boost);
        p.x+=v.hair*19*cos(a);
        p.z+=v.hair*74*sin(a+.4);
      }
      if(v.hem) {
        const wave=t*2.13+v.x*.006-v.y*.0038;
        p.x-=v.hem*(43*cos(wave)+37*boost);
        p.y+=v.hem*(68+77*boost+56*sin(wave));
        p.z+=v.hem*(89*cos(wave)-146*boost);
      }
      if(v.leg) {
        p.x+=v.leg*52*sin(t*1.68);
        p.z+=v.leg*47*cos(t*1.68);
      }
      pos.setXYZ(i,p.x,p.y,p.z);
    }
    pos.needsUpdate=true;
  }
  return {group,anchors,update};
}
