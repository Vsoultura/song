"use strict";

// 腕部为原点，掌心朝上。掌面与五指共用一个带顶点色的网格。
function buildHand(THREE,side) {
  const group=new THREE.Group();
  const geo=new THREE.BufferGeometry();
  const vertices=[], colors=[], faces=[];
  const pigment=new THREE.Color();
  const tau=Math.PI*2;
  function tube(rows,sides,paint) {
    const base=vertices.length/3;
    for(let i=0;i<rows;i++) for(let j=0;j<sides;j++) {
      const theta=j*tau/sides;
      vertices.push(0,0,0);
      pigment.setHex(paint(i,Math.cos(theta),Math.sin(theta)));
      colors.push(pigment.r,pigment.g,pigment.b);
      if (!i) continue;
      const a=base+(i-1)*sides+j, b=base+(i-1)*sides+(j+1)%sides;
      if(side>0) faces.push(a,b,a+sides,b,b+sides,a+sides);
      else faces.push(a,a+sides,b,b,a+sides,b+sides);
    }
    return base;
  }

  // 腕横纹、掌根、拇指球、指根的轮廓。尺寸以毫米记录。
  const palm=[
    [-17, 0,0, 21,20], [-4,0,0,23,20], [8,1,0,23,18],
    [22,2,1,27,17.5], [37,2,1,31,17], [53,1,0,33.6,14.4],
    [67,0,0,34.5,12.4], [76,0,0,34,11], [82,0,0,31,8.7],
    [86,0,0,25,5.1], [88,0,0,.1,.1]
  ];
  const palmSteps=24;
  tube(palm.length,palmSteps,(i,x,y)=>{
    if (i<2) return 0xffebe5;
    if (y>.25 && (x>.38 || x<-.63 || i===7)) return 0xf8d1cc;
    return y>.24 ? 0xffdfd9:0xffe8e3;
  });
  // 指根坐标、长度、半径、平展角、托起时的张角、自然弯曲量。
  const digits=[
    [24.7,1.4,75,78,8.0,.058,.16,.46],
    [8.2,-.3,77,83,8.15,.012,.028,.64],
    [-8.3,.1,76,76,7.76,-.033,-.099,.80],
    [-23.4,2,71,63,6.81,-.115,-.274,.96],
    [17,4.1,28,72,11.4,.78,1.04,.47]
  ];
  const levels=[0,.118,.271,.405,.459,.585,.687,.735,.84,.91,.952,.983,1];
  const widths=[1.13,1.05,.94,.92,.97,.842,.85,.825,.78,.73,.62,.38,.017];
  const steps=12;
  const bases=digits.map(()=>tube(levels.length,steps,(i,x,y)=>{
    if (i>=8 && i<=11 && y<-.67) return i===11 ? 0xffdedc:0xf6b7bb;
    if (i>=10) return 0xf6bdbe;
    if (i>=8 || i===4) return 0xf7ccca;
    return y>0 ? 0xffdbd4:0xffe8e1;
  }));
  const position=new THREE.Float32BufferAttribute(vertices,3);
  position.setUsage(THREE.DynamicDrawUsage);
  geo.setAttribute("position",position);
  geo.setAttribute("color",new THREE.Float32BufferAttribute(colors,3));
  geo.setIndex(faces);
  for(let i=0;i<palm.length;i++) {
    const [z,cx,cy,rx,ry]=palm[i];
    for(let j=0;j<palmSteps;j++) {
      const theta=j*tau/palmSteps, x=Math.cos(theta), y=Math.sin(theta);
      const thenar=Math.exp(-((x-.60)**2/.106+(z-37)**2/540))*Math.max(0,y);
      const cup=(x*x-.45)*Math.min(1,Math.max(0,z*.022));
      position.setXYZ(i*palmSteps+j,side*(cx+x*rx)*.001,
        (cy+y*ry+cup*4.3+thenar*4)*.001,(z-7*Math.max(0,-x)*Math.max(0,(z-59)/29))*.001);
    }
  }
  const skin=new THREE.MeshPhongMaterial({
    vertexColors:true,color:0xe2ddeb,emissive:0x2c1a1f,specular:0x241d22,shininess:35
  });
  const hand=new THREE.Mesh(geo,skin);
  hand.frustumCulled=false;
  group.add(hand);
  function update(t,cast) {
    for(let f=0;f<digits.length;f++) {
      const [x0,y0,z0,len,r,rest,open,flex]=digits[f];
      const thumb=f===4;
      // 指根先松开，远端指节略滞后。小指保留更深的自然弧度。
      const lift=Math.max(0,Math.min(1,cast*1.18-.043*f));
      const spread=rest+(open-rest)*lift;
      const breath=Math.sin(t*1.94+side*.4+f*.54)*.027;
      let x=x0,y=y0,z=z0;
      for(let i=0;i<levels.length;i++) {
        const u=levels[i];
        const tip=Math.max(0,Math.min(1,lift*1.18-u*.18));
        const angle=thumb ? spread*(1-.66*u*u):spread;
        const curl=.19+.52/(1+Math.exp((.435-u)*41))+.29/(1+Math.exp((.726-u)*52));
        const pitch=thumb ? .24+.25*u+breath:.034+flex*(1-.55*tip)*curl+breath;
        const ca=Math.cos(angle),sa=Math.sin(angle),cp=Math.cos(pitch),sp=Math.sin(pitch);
        const ds=i ? len*(u-levels[i-1]):0;
        x+=sa*cp*ds; y+=sp*ds; z+=ca*cp*ds;
        const radius=r*widths[i];
        for(let j=0;j<steps;j++) {
          const a=tau*j/steps;
          const dx=Math.cos(a)*radius;
          const dy=Math.sin(a)*radius*(u>.73 ? .86:1);
          position.setXYZ(bases[f]+i*steps+j,
            side*(x+ca*dx-sa*sp*dy)*.001,(y+cp*dy)*.001,(z-sa*dx-ca*sp*dy)*.001);
        }
      }
    }
    position.needsUpdate=true;
    geo.computeVertexNormals();
  }
  update(0,0);
  return {group,update};
}
