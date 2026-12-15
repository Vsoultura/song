"use strict";

// 两条披帛沿航向向后延伸，每节弧长固定。气流先吹动肩后，
// 再传到末梢，逐节计算弯曲、下垂与绕轴扭转。
function buildSilk(T) {
  const {sin,cos,PI}=Math;
  const group=new T.Group();
  const cloth=new T.MeshBasicMaterial({
    vertexColors:true,side:T.DoubleSide,transparent:true,depthWrite:false
  });
  cloth.forceSinglePass=true;
  const count=76;
  const ribs=[-1,-.982,-.93,-.88,-.85,-.69,-.4,-.16,.1,.3,.56,.76,.86,.89,.94,.985,1];
  const hue=new T.Color();
  const material=[0xcaf7ff,0xfafbff,0xbbdcff,0xd8eeff,0x8bbdea,0xb7e4fa,0x94bcee,
    0xf1efff,0xc3cfff,0x8ec6f3,0xc8eaff,0xeef6ff,0x90b9de,0xf8eaff,0xc6f0ff,0xe8fdff,0xf2fffc];
  function make(side) {
    const n=ribs.length,geo=new T.BufferGeometry(),indices=[];
    const pos=new T.BufferAttribute(new Float32Array((count+1)*n*3),3);
    const colors=new T.BufferAttribute(new Float32Array((count+1)*n*4),4);
    pos.setUsage(T.DynamicDrawUsage);
    colors.setUsage(T.DynamicDrawUsage);
    for(let i=0;i<=count;i++) for(let j=0;j<n;j++) {
      const k=i*n+j;
      hue.setHex(material[j]);
      colors.setXYZW(k,hue.r,hue.g,hue.b,0);
      if(i && j) indices.push(k-n-1,k-1,k-n,k-n,k-1,k);
    }
    geo.setIndex(indices);
    geo.setAttribute("position",pos);
    geo.setAttribute("color",colors);
    const mesh=new T.Mesh(geo,cloth);
    mesh.frustumCulled=false;
    mesh.renderOrder=2;
    group.add(mesh);
    const base=side<0 ? 980:1029;
    const step=(side<0 ? 1350:1190)/count;
    const head=new T.Vector3(),dir=new T.Vector3(),width=new T.Vector3(),normal=new T.Vector3();
    const vertical=new T.Vector3(0,1,0);
    function flow(t,{boost,turn,move}) {
      head.set(61*side,base,-162);
      for(let i=0;i<=count;i++) {
        const u=i/count,phi=2.31*t-8.2*u+1.32*side;
        const angle=side*(.52+.28*sin(4.7*u+side)+.218*cos(phi*.53)+.57*turn+.42*move);
        const pitch=-.37-.12*side+.65*sin(phi)-.27*cos(.71*phi)+.23*boost+.14*move;
        dir.set(sin(angle)*cos(pitch),sin(pitch),-cos(angle)*cos(pitch));
        if(i) head.addScaledVector(dir,step);
        const twist=.49+side*.72*sin(phi*.92)+2.25*u;
        normal.crossVectors(dir,vertical).normalize();
        width.crossVectors(normal,dir).multiplyScalar(cos(twist)).addScaledVector(normal,sin(twist));
        normal.crossVectors(width,dir);
        const radius=(side<0 ? 84:55)*(.79+.18*sin(phi+.3))*Math.sqrt(1-u**6);
        const veiling=(1-.78*move)*(.78+.21*cos(twist))*easeRange(u,0,.11)*(1-easeRange(u,.68,1));
        for(let j=0;j<n;j++) {
          const k=i*n+j,r=ribs[j];
          const fold=radius*(.16*r*r+.066*sin(8.2*r+phi+.1*t));
          pos.setXYZ(k,head.x+r*radius*width.x+fold*normal.x,
            head.y+r*radius*width.y+fold*normal.y,head.z+r*radius*width.z+fold*normal.z);
          const edge=j===1||j===15||j===3||j===13;
          colors.setW(k,veiling*(edge ? .94:.39+.105*sin(14*r+phi)));
        }
      }
      pos.needsUpdate=colors.needsUpdate=true;
    }
    return flow;
  }
  const blue=make(-1),white=make(1);
  function update(t,shot) {blue(t,shot);white(t,shot);}
  return {group,update,cloth};
}

// 停在掌上方的灵蝶在施法前回落到掌心。两翼共享几何，沿腹部独立振翅。
function buildButterfly(T,parent,halo) {
  const group=new T.Group();
  parent.add(group);
  const geo=new T.BufferGeometry();
  const vertices=[],colors=[],indices=[];
  const color=new T.Color();
  function wing(outline,base) {
    const offset=vertices.length/3;
    vertices.push(0,0,0);
    colors.push(1,1,1,.97);
    for(let i=0;i<outline.length;i++) {
      const [x,y]=outline[i],k=offset+1+i*2;
      vertices.push(x*.82,y*.82,4,x,y,1);
      color.setHex(base);
      colors.push(color.r,color.g,1,.76,.82,.99,1,.99);
      if(i) indices.push(offset,k-2,k,k-2,k-1,k,k,k-1,k+1);
    }
  }
  wing([[5,11],[17,27],[31,36],[43,38],[42,25],[39,17],[32,10],[18,4],[9,1]],0x5bcfff);
  wing([[31,8],[29,-1],[24,-13],[17,-14],[9,-10],[10,-22],[5,-17],[2,-9]],0xa994ff);
  geo.setAttribute("position",new T.Float32BufferAttribute(vertices,3));
  geo.setAttribute("color",new T.Float32BufferAttribute(colors,4));
  geo.setIndex(indices);
  const ink=new T.MeshBasicMaterial({side:T.DoubleSide,transparent:true,depthWrite:false,
    vertexColors:true,blending:T.AdditiveBlending});
  ink.forceSinglePass=true;
  const left=new T.Mesh(geo,ink),right=new T.Mesh(geo,ink);
  left.scale.x=-1;
  left.renderOrder=right.renderOrder=7;
  const glow=new T.Sprite(halo.clone());
  glow.renderOrder=7;
  glow.scale.setScalar(183);
  group.add(left,right,glow);
  return (t,palm,cast)=>{
    const {sin,cos}=Math;
    const air=1-easeRange(cast,.025,.43);
    const flap=.72+.54*sin(17.2*t+.84*sin(t*3))+.05*cos(10*t);
    group.visible=air>0;
    group.scale.setScalar(air);
    group.position.copy(palm);
    group.position.y+=air*(66+21*sin(2.47*t)+45*cos(.53*t)**4);
    group.position.x+=air*(33*sin(1.71*t)+32*cos(.9*t));
    group.position.z+=16+air*62*sin(2.16*t);
    group.rotation.set(.29+.16*sin(1.8*t),.21*sin(t*1.63),.28*sin(t*1.77));
    left.rotation.y=flap;
    right.rotation.y=-flap;
    glow.material.opacity=.62+.15*sin(3.22*t);
  };
}
