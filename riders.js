"use strict";

// 每个视角的骨点均量自该张原画。单位为像素，鞋底与侧坐承重点单独记录。
// 左侧画面沿用画师给出的纹理方向；关节局部横轴始终指向伸出的手。
const riderSheets={
  moonR:{focus:[552,151],pin:[507,73],palm:[948,510],base:[532,1531]},
  peachR:{focus:[588,177],pin:[510,50],palm:[944,418],base:[558,1524],
    neck:[560,267],shoulder:[663,358],elbow:[753,513],wrist:[884,466]},
  peachL:{focus:[293,200],pin:[390,77],palm:[74,291],base:[365,1484],
    neck:[342,295],shoulder:[307,352],elbow:[243,430],wrist:[133,340]},
  peachS:{focus:[635,207],pin:[540,60],palm:[926,280],base:[605,1510],seat:901,
    neck:[612,310],shoulder:[707,398],elbow:[778,502],wrist:[862,348]},
  moonL:{focus:[311,236],pin:[360,113],palm:[69,455],base:[462,1501],
    neck:[355,315],shoulder:[291,405],elbow:[258,538],wrist:[126,491]},
  roseR:{focus:[572,157],pin:[529,51],palm:[940,406],base:[514,1529],
    neck:[584,264],shoulder:[668,352],elbow:[744,503],wrist:[882,451]},
  roseL:{focus:[312,233],pin:[343,119],palm:[73,413],base:[459,1494],
    neck:[352,309],shoulder:[286,398],elbow:[243,513],wrist:[127,451]},
  jadeR:{focus:[534,151],pin:[519,39],palm:[943,404],base:[496,1525],
    neck:[516,252],shoulder:[606,333],elbow:[704,469],wrist:[875,445]},
  jadeL:{focus:[318,231],pin:[371,103],palm:[64,462],base:[482,1501],
    neck:[373,314],shoulder:[305,411],elbow:[253,544],wrist:[130,507]},
  irisR:{focus:[576,169],pin:[594,58],palm:[948,410],base:[536,1529],
    neck:[560,265],shoulder:[654,356],elbow:[749,509],wrist:[885,465]},
  irisL:{focus:[310,226],pin:[355,109],palm:[73,425],base:[451,1472],
    neck:[349,307],shoulder:[276,383],elbow:[241,521],wrist:[128,466]},
  moonS:{focus:[549,191],pin:[520,55],palm:[933,280],base:[518,1502],seat:853,
    neck:[510,284],shoulder:[604,366],elbow:[724,473],wrist:[862,333]},
  roseS:{focus:[568,191],pin:[516,42],palm:[936,277],base:[518,1518],seat:865,
    neck:[552,294],shoulder:[662,396],elbow:[739,508],wrist:[855,337]},
  jadeS:{focus:[551,183],pin:[521,68],palm:[934,281],base:[499,1496],seat:830,
    neck:[507,278],shoulder:[607,368],elbow:[707,468],wrist:[856,338]},
  irisS:{focus:[565,197],pin:[577,59],palm:[938,257],base:[510,1513],seat:859,
    neck:[548,298],shoulder:[633,378],elbow:[728,475],wrist:[855,323]}
};
function riderArt(asset) {return asset==="frost" ? frostArt:riderSheets[asset];}

function buildRider(T,map,asset) {
  if(asset==="frost") return buildFrost(T,map);
  if(asset==="moonR") return buildMaiden(T,map);
  const art=riderArt(asset);
  const seated=!!art.seat,side=asset.endsWith("L") ? -1:1;
  const {cos,sin}=Math;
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
    const head=easeRange(x,axis-268,axis-81)*(1-easeRange(y,jaw,jaw+117))*(1-easeRange(x,headX+57,headX+172));
    const trunk=1-easeRange(y,seated ? 470:650,seated ? 815:1350);
    const hair=easeRange(axis-x,150,491)*(1-easeRange(y,338,663));
    const hem=easeRange(axis-x,asset.startsWith("peach") ? 143:88,486)*easeRange(y,471,1098);
    // 取肘下负空间做权重过渡，膝盖和腰间手不随前臂运动。
    const reach=easeRange(x,sx-52,ex+64)*easeRange(y+.46*(x-ex),sy-115,sy+94);
    const hanging=seated ? 1-easeRange(y,500,728):1-easeRange(y,ey+120,ey+515);
    const fore=easeRange(x,ex-49,ex+60);
    const hand=easeRange(x,wx-27,wx+36)*(1-easeRange(y,ey+23,ey+152));
    const leg=seated ? easeRange(y,872,1400):0;
    const edge=easeRange(x,0,51);
    uv.push(px/1024,1-y/1536);
    colors.push(1,1,1,edge);
    vertices.push({p:bind(px,y),x,y,head,trunk,hair,hem,reach:reach*hanging,fore,hand,leg});
    // 发冠和掌心之间的负空间不参与蒙皮。
    const empty=y<art.palm[1]-22 && x>Math.max(headX+(side<0 ? 95:123),sx+88);
    if(row && col && !empty) indices.push(k-nx-2,k-1,k-nx-1,k-nx-1,k-1,k);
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
    const extend=(seated ? .49:.86)*gesture+.042*sin(t*.95)-.108*gather+(seated ? .17:.36)*reach;
    const upper=.33*extend+.021*breath;
    const lower=.67*extend;
    const hand=-.54*extend+.045*sin(1.73*t+.2);
    group.rotation.y=shot.yaw;
    pose(hip,null,.018*breath+.035*boost,.044*sin(.61*t),lean-.029*boost+.019*sin(t*.81));
    pose(neck,hip,.033*wind+.084*move,.066*sin(t*.51+.21),nod+.045*cos(t*.72)-.055*reach);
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
