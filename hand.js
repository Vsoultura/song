"use strict";

// 手掌、指蹼和五指共用环上的顶点，弯指后仍是完整曲面。建模尺寸以毫米计。
function buildHand(THREE,side) {
  const group=new THREE.Group(), geo=new THREE.BufferGeometry();
  const vertices=[], colors=[], faces=[];
  const pigment=new THREE.Color();
  const {sin,cos,PI}=Math;
  function vertex(x,y,z,tint) {
    const index=vertices.length/3;
    vertices.push(side*x*.001,y*.001,z*.001);
    pigment.setHex(tint);
    colors.push(pigment.r,pigment.g,pigment.b);
    return index;
  }
  function tri(a,b,c) {
    if(side>0) faces.push(a,b,c);
    else faces.push(a,c,b);
  }
  function join(a,b,c,d) {
    tri(a,b,c);
    tri(b,d,c);
  }
  // 从腕部到掌指关节的截面。两端的弧面在指根处自然过渡到四个圆角方孔。
  const profile=[
    [-17,21,19],[-6,22,19],[5,23,18],[15,25,17.3],
    [24,27,16.6],[33,29.4,16],[42,31.5,15.1],[51,33,14.2],
    [60,34,12.9],[69,34.2,11.1],[78,33.8,8.7]
  ];
  const palm=[];
  const index=(i,j)=>palm[i][(j+40)%40];
  for(let i=0;i<profile.length;i++) {
    const [z,w,h]=profile[i], row=[];
    const bend=Math.min(1,Math.max(0,z/78));
    palm.push(row);
    for(let j=0;j<40;j++) {
      // 掌侧预留的拇指开口，内部不生成面或顶点。
      if(i>3 && i<7 && (j<2 || j>38)) {row.push(-1); continue;}
      const k=j%20, sign=j<20?1:-1;
      const dx=k<2 ? cos(k*.2):k>18 ? -cos((20-k)*.2):.921*(10-k)/8;
      const x=dx*sign, y=sign*(k<2 ? .32*k:k>18 ? .32*(20-k):1-.423*dx*dx);
      const thenar=Math.exp(-((x-.69)**2/.16+(z-34)**2/510))*Math.max(0,y);
      const cup=bend*(x*x-.4)*4.5;
      const ridge=1.4*bend**5*cos(PI*k/2);
      row.push(vertex(w*x+1.1*sin(PI*bend),h*y+cup+thenar*3.2-ridge*y,
        z-(6*x*x-2.4*x)*bend**3, y>.2 ? 0xffe2dc : 0xffefec));
    }
    if(!i) continue;
    for(let j=0;j<40;j++) {
      if(i>3 && i<=7 && (j<2 || j>=38)) continue;
      join(index(i-1,j),index(i-1,j+1),index(i,j),index(i,j+1));
    }
  }
  const end=profile.length-1;
  // 每对相邻手指共享一条指蹼，食指和小指最外侧直接连接掌缘。
  const webs=[];
  for(let f=0;f<=4;f++) {
    const edge=[];
    for(let j=0;j<=4;j++) {
      if(f===0) edge.push(index(end,j-2));
      else if(f===4) edge.push(index(end,22-j));
      else if(j===0 || j===4) edge.push(index(end,j===0 ? 38-4*f:2+4*f));
      else {
        const x=(2-f)*.46;
        edge.push(vertex(33.8*x,(j-2)*3.37+4.5*(x*x-.4),78-6*x*x+2.4*x+1.3*sin(j*PI/4),0xffe4e1));
      }
    }
    webs.push(edge);
  }
  const roots=[];
  for(let f=0;f<4;f++) {
    const ring=webs[f].slice();
    for(let j=1;j<4;j++) ring.push(index(end,2+4*f+j));
    ring.push(...webs[f+1].slice().reverse());
    for(let j=1;j<4;j++) ring.push(index(end,38-4*(f+1)+j));
    roots.push(ring);
  }
  const thumbRoot=[];
  for(let j=-2;j<2;j++) thumbRoot.push(index(3,j));
  for(let i=3;i<7;i++) thumbRoot.push(index(i,2));
  for(let j=2;j>-2;j--) thumbRoot.push(index(7,j));
  for(let i=7;i>3;i--) thumbRoot.push(index(i,-2));
  roots.push(thumbRoot);
  // 指根、长度、半径、收拢与托起时的侧展角、自然屈曲量。
  const digits=[
    [23.55,1.1,76,77,7.38,.049,.146,.37],
    [7.88,-1.1,78,82,7.56,.003,.032,.53],
    [-7.85,-1.1,77,76,7.26,-.031,-.082,.79],
    [-23.2,1.6,72,62,6.45,-.11,-.202,.91],
    [29,1,33,66,9.96,.49,.77,.44]
  ];
  const levels=[.083,.161,.244,.337,.395,.442,.497,.568,.632,.687,.739,.8,.862,.91,.95,.981,.995];
  const widths=[1.034,.99,.96,.939,.94,.937,.907,.863,.831,.821,.809,.791,.76,.709,.59,.398,.187];
  const circle=Array.from({length:16},(_,j)=>[cos((j-2)*PI/8),sin((j-2)*PI/8)]);
  const bases=digits.map((digit,f)=>{
    const base=vertices.length/3;
    let last=roots[f];
    for(let i=0;i<levels.length;i++) {
      const ring=circle.map(([,y])=>vertex(0,0,0,
        i>10 && y<-.67 ? (i>14 ? 0xffebe8:0xf9c0c0):
        i>10 ? 0xffdfdb:i===5 || i===9 ? 0xffe6e3:y>.24 ? 0xffe3de:0xffeeeb));
      for(let j=0;j<16;j++) {
        const k=(j+1)%16;
        join(last[j],last[k],ring[j],ring[k]);
      }
      last=ring;
    }
    const tip=vertex(0,0,0,0xffded9);
    for(let j=0;j<16;j++) tri(last[j],last[(j+1)%16],tip);
    return base;
  });
  const position=new THREE.Float32BufferAttribute(vertices,3);
  position.setUsage(THREE.DynamicDrawUsage);
  geo.setAttribute("position",position);
  geo.setAttribute("color",new THREE.Float32BufferAttribute(colors,3));
  geo.setIndex(faces);
  const skin=new THREE.MeshPhongMaterial({
    vertexColors:true,color:0xc4bcca,emissive:0x755c65,specular:0x23191e,shininess:23
  });
  const hand=new THREE.Mesh(geo,skin);
  hand.frustumCulled=false;
  group.add(hand);
  function update(t,cast) {
    for(let f=0;f<digits.length;f++) {
      const [x0,y0,z0,len,r,rest,open,flex]=digits[f];
      const thumb=f===4;
      const lift=Math.max(0,Math.min(1,cast*1.18-.043*f));
      const spread=rest+(open-rest)*lift;
      const breath=sin(t*1.94+side*.4+f*.54)*.025;
      let x=x0,y=y0,z=z0, id=bases[f];
      for(let i=0;i<=levels.length;i++) {
        const u=levels[i]??1;
        const tip=Math.max(0,Math.min(1,lift*1.18-u*.18));
        const angle=thumb ? spread*(1.35-1.13*u):spread;
        const curl=.17+.54/(1+Math.exp((.425-u)*29))+.29/(1+Math.exp((.721-u)*33));
        const pitch=thumb ? .24+flex*.38*u+breath:.015+flex*(1-.52*tip)*curl+breath;
        const ca=cos(angle),sa=sin(angle),cp=cos(pitch),sp=sin(pitch);
        const ds=len*(u-(levels[i-1]??0));
        x+=sa*cp*ds; y+=sp*ds; z+=ca*cp*ds;
        if(i===levels.length) {
          position.setXYZ(id,side*x*.001,y*.001,z*.001);
          break;
        }
        const radius=r*widths[i]*(thumb ? 1.004-.143*u:1);
        const blend=thumb ? Math.min(1,u*3.3):Math.min(1,u*7);
        for(let j=0;j<16;j++) {
          const dx=circle[j][0]*radius;
          const dy=circle[j][1]*radius*(u>.73 ? .88:1);
          const k=roots[f][j]*3;
          position.setXYZ(id++,
            vertices[k]*(1-blend)+blend*side*(x+ca*dx-sa*sp*dy)*.001,
            vertices[k+1]*(1-blend)+blend*(y+cp*dy)*.001,
            vertices[k+2]*(1-blend)+blend*(z-sa*dx-ca*sp*dy)*.001);
        }
      }
    }
    position.needsUpdate=true;
    geo.computeVertexNormals();
  }
  update(0,0);
  return {group,update};
}
