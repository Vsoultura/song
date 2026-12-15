"use strict";

// 云鬓下的长发与两道发带。发根固定在后脑，沿弧长采样风场，发梢接收较早的阵风。
function buildTresses(THREE, portrait) {
  const group=new THREE.Group();
  group.name="windblown-hair";
  const tau=2*Math.PI, sin=Math.sin, cos=Math.cos;
  let seed=2037;
  function random() {
    seed=(Math.imul(1664525,seed)+1013904223)>>>0;
    return seed/4294967296;
  }

  // 发束的软边及细丝用带透明度的纵向纹理表示，避免亚像素几何在远景断成虚线。
  function strands(fine) {
    const canvas=document.createElement("canvas");
    canvas.width=256;
    canvas.height=768;
    const c=canvas.getContext("2d");
    const g=c.createLinearGradient(0,0,256,0);
    if (!fine) {
      ["#a9b5d900","#64677a16","#67667fa5","#272534fc","#262533","#434259","#232431","#424258f5","#56597594","#8392b517","#cbd6fd00"]
        .forEach((v,i)=>g.addColorStop(i/10,v));
      c.fillStyle=g;
      c.fillRect(0,0,256,768);
    }
    for (let j=0;j<(fine ? 50:390);j++) {
      const x=12+random()*232, bend=28*random()-14;
      c.strokeStyle=j%4 ? "#111124":"#c2d2ff";
      c.globalAlpha=(fine ? .65:.245)*(.38+random()*.62);
      c.lineWidth=.6+random()*2.3;
      c.beginPath();
      c.moveTo(x,0);
      c.bezierCurveTo(x+4+bend,220,x-4+bend,490,x+bend,768);
      c.stroke();
    }
    const tip=c.createLinearGradient(0,0,0,768);
    tip.addColorStop(0,"#0000");
    tip.addColorStop(fine ? .38:.32,"#000");
    tip.addColorStop(1,"#000");
    c.globalAlpha=1;
    c.globalCompositeOperation="destination-in";
    c.fillStyle=tip;
    c.fillRect(0,0,256,768);
    const map=new THREE.CanvasTexture(canvas);
    map.colorSpace=THREE.SRGBColorSpace;
    map.anisotropy=4;
    return map;
  }

  // 绢带的边缘逐渐变透，翻转到侧面时不会露出硬边。
  function silkEdge() {
    const canvas=document.createElement("canvas");
    canvas.width=128;
    canvas.height=8;
    const c=canvas.getContext("2d");
    const g=c.createLinearGradient(0,0,128,0);
    g.addColorStop(0,"#fff0");
    g.addColorStop(.08,"#fff");
    g.addColorStop(.92,"#fff");
    g.addColorStop(1,"#fff0");
    c.fillStyle=g;
    c.fillRect(0,0,128,8);
    return new THREE.CanvasTexture(canvas);
  }

  const hair=[],flyaway=[],bands=[];
  for (const side of [-1,1]) {
    for (let j=0;j<10;j++) {
      const layer=j/9;
      hair.push({side,layer,phase:random()*tau,length:.925+.53*random()-.1*layer,
        width:(.092-.058*layer)*(.88+.22*random())});
    }
    for (let j=0;j<10;j++) {
      flyaway.push({side,layer:random(),phase:random()*tau,length:1.18+.35*random(),
        width:.022+.023*random()});
    }
    bands.push({side,layer:.73,phase:side>0?1.3:3.5,length:side>0?1.32:1.25,width:.022});
  }

  // 每一束长发由沿切线连续扭转的弧面构成。主发束、游丝和飘带各合并一次绘制。
  function batch(locks,steps,sides,kind) {
    const ribbon=kind==="silk", fine=kind==="wisps";
    const total=locks.length*(steps+1)*(sides+1);
    const positions=new THREE.BufferAttribute(new Float32Array(total*3),3);
    const colors=new THREE.BufferAttribute(new Float32Array(total*3),3);
    positions.setUsage(THREE.DynamicDrawUsage);
    colors.setUsage(THREE.DynamicDrawUsage);
    const uv=new THREE.BufferAttribute(new Float32Array(total*2),2);
    const faces=[];
    let index=0;
    const cross=[];
    for (let j=0;j<=sides;j++) {
      const v=j/sides;
      cross.push([v*2-1,(ribbon ? .13:.23)*sin(v*Math.PI)]);
    }
    for (const l of locks) {
      l.offset=index;
      for (let i=0;i<=steps;i++) {
        for (let j=0;j<=sides;j++) {
          uv.setXY(index,j/sides,i/steps);
          if (j<sides && i<steps) {
            const b=index+sides+1;
            faces.push(index,b,index+1,index+1,b,b+1);
          }
          index++;
        }
      }
    }
    const geometry=new THREE.BufferGeometry();
    geometry.setAttribute("position",positions);
    geometry.setAttribute("color",colors);
    geometry.setAttribute("uv",uv);
    geometry.setIndex(faces);
    const material=new THREE.MeshBasicMaterial({
      map:ribbon ? silkEdge():strands(fine),side:THREE.DoubleSide,vertexColors:true,
      transparent:true,opacity:ribbon ? .71 : fine ? .74 : 1,
      depthWrite:false,forceSinglePass:true
    });
    const mesh=new THREE.Mesh(geometry,material);
    mesh.frustumCulled=false;
    mesh.name=kind;
    group.add(mesh);

    function animate(time,speed,cast) {
      for (const l of locks) {
        const {side,layer,phase,width,length}=l;
        const ds=length/steps;
        let x=side*(.012+.046*layer), y=1.511-.048*(1-layer), z=-.06;
        if (ribbon) {x=side*.07;y=1.54;z=-.033;}
        let k=l.offset;
        const rootDrop=ribbon ? 1.57:2.58-.89*layer;
        const spread=(.068+.125*layer+.28*cast)*(ribbon?1.92:1);
        for (let i=0;i<=steps;i++) {
          const f=i/steps;
          const gust=time-7.2*f+.38*layer;
          const twist=phase+time*1.24-11*f;
          const breeze=(.25+.078*speed)*sin(gust)+.055*sin(gust*1.57+phase*.25);
          const scatter=(ribbon ? .44:fine ? .36:.134+.089*layer)*sin(twist*.8);
          // 低垂的发根渐渐托起。方向归一化，飘动过程中每一节保持定长。
          const crosswind=.2*sin(gust*.41+.53*f)+.23*speed+.12*cast;
          const dx=crosswind+side*(spread*(.47+sin(f*3.86+.23))+.116*sin(gust*.73+side)+scatter*.52);
          const dy=-rootDrop*Math.exp(-f*6.1)-.089+.092*speed-.25*cast+(.192+(fine ? .24:0))*(layer-.5)+
            (.47+.62*f)*(breeze+scatter+.098*sin(phase));
          const inv=1/Math.sqrt(1+dx*dx+dy*dy);
          if (i>0) { x+=ds*dx*inv; y+=ds*dy*inv; z-=ds*inv; }
          // 切平面的一对正交向量。法向反光由局部倾角和各束独立相位决定。
          const a=1/Math.sqrt(1+dx*dx);
          const bx=a, bz=dx*a, cx=-dy*inv*bz, cy=inv/a, cz=dy*inv*bx;
          const roll=ribbon ? .53*side+f*4.3+sin(gust*.74)*1.45:1.57+.58*sin(phase)+.42*sin(gust*.54+phase);
          const cr=cos(roll),sr=sin(roll);
          const scale=width*(ribbon ? (.55+.54*sin(f*2.67))*(1-f**10):(.59+.55*sin(f*3.25))*(1-.84*f**1.94));
          const shine=(.5+.5*cos(12.8*f-.36*time+dy*2.7+phase*.18))**6;
          for (let j=0;j<=sides;j++) {
            const q=cross[j][0], thick=cross[j][1];
            const u=q*cr-thick*sr, v=q*sr+thick*cr;
            positions.setXYZ(k,x+scale*(u*bx+v*cx),y+scale*v*cy,z+scale*(u*bz+v*cz));
            if (ribbon) {
              const edge=Math.abs(q)>.99;
              const light=edge ? 1:.57+.19*cr+.11*q+.09*shine;
              colors.setXYZ(k,light*.74,light*.98,light*1.19);
            } else {
              const edge=Math.abs(q);
              const col=(.57+.14*layer+.54*edge**3+shine*(1.36-.68*q)+.174*sin(phase+5*q+f*3))*(fine ? 1.85:1);
              colors.setXYZ(k,col*.94,col,col*1.16);
            }
            k++;
          }
        }
      }
      positions.needsUpdate=colors.needsUpdate=true;
    }
    return animate;
  }
  const bodies=batch(hair,42,6,"hair");
  const hairs=batch(flyaway,39,3,"wisps");
  const ribbons=batch(bands,48,6,"silk");
  let last,phase=0;
  function update(t,speed=0,cast=0) {
    if (last===undefined || t<last) phase=t*1.86;
    else phase+=Math.min(.12,t-last)*(1.86+speed*.95-.6*cast);
    last=t;
    bodies(phase,speed,cast);
    hairs(phase,speed,cast);
    ribbons(phase,speed,cast);
  }
  update(0,0,0);
  return {group,update};
}
