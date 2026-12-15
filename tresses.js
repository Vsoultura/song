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

  // 发丝光泽画进纵向纹理，风吹动时由曲面上的反光带叠出层次。
  function strands() {
    const canvas=document.createElement("canvas");
    canvas.width=512;
    canvas.height=1024;
    const c=canvas.getContext("2d");
    const g=c.createLinearGradient(0,0,512,0);
    ["#242634","#414055","#202031","#27283c","#171827","#37364b","#222333"]
      .forEach((v,i)=>g.addColorStop(i/6,v));
    c.fillStyle=g;
    c.fillRect(0,0,512,1024);
    for (let j=0;j<1350;j++) {
      const x=random()*530-9, bend=18*random()-9;
      c.strokeStyle=j%4 ? "#080920":"#d0dbff";
      c.globalAlpha=j%4 ? .13+random()*.23:.05+random()*.18;
      c.lineWidth=.55+random()*2.4;
      c.beginPath();
      c.moveTo(x,0);
      c.bezierCurveTo(x+15+bend,290,x-18+bend,650,x+bend,1024);
      c.stroke();
    }
    const map=new THREE.CanvasTexture(canvas);
    map.colorSpace=THREE.SRGBColorSpace;
    return map;
  }

  const hair=[],flyaway=[],bands=[];
  for (const side of [-1,1]) {
    for (let j=0;j<9;j++) {
      const layer=j/8;
      hair.push({side,layer,phase:random()*tau,length:.89+.48*random(),
        width:(.035-.021*layer)*(.88+.22*random())});
    }
    for (let j=0;j<17;j++) {
      flyaway.push({side,layer:random(),phase:random()*tau,length:.76+.60*random(),
        width:.0027+.0021*random()});
    }
    bands.push({side,layer:.73,phase:side>0?1.3:3.5,length:side>0?1.26:1.08,width:.024});
  }

  // 同材质发束合批。椭圆截面从所有机位都有厚度，飘带沿切线单独翻面。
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
      cross.push([ribbon ? v*2-1 : cos(v*tau),ribbon ? .13*sin(v*Math.PI):sin(v*tau)]);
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
      map:kind==="hair" ? strands():null,side:THREE.DoubleSide,vertexColors:true,
      transparent:ribbon || fine,opacity:ribbon ? .76 : fine ? .64 : 1,
      depthWrite:!(ribbon || fine),forceSinglePass:true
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
        const rootDrop=ribbon ? .95:1.78-.63*layer;
        const spread=(.11+.19*layer+.29*cast)*(ribbon?1.37:1);
        for (let i=0;i<=steps;i++) {
          const f=i/steps;
          const gust=time-7.65*f+.55*layer;
          const twist=phase+time*1.24-11*f;
          const breeze=(.28+.095*speed)*sin(gust)+.14*sin(gust*1.57+phase*.25);
          const scatter=(ribbon ? .45:fine ? .27:.225)*sin(twist*.8);
          // 低垂的发根渐渐托起。方向归一化，飘动过程中每一节保持定长。
          const crosswind=.27*Math.sin(gust*.41+.53*f)+.25*speed+.16*cast;
          const dx=crosswind+side*(spread*(.47+sin(f*3.86+.23))+.18*sin(gust*.73+side)+scatter*.53);
          const dy=-rootDrop*Math.exp(-f*7.7)-.12*speed-.29*cast+.238*(layer-.5)+
            (.41+.62*f)*(breeze+scatter+.15*sin(phase));
          const inv=1/Math.sqrt(1+dx*dx+dy*dy);
          if (i>0) { x+=ds*dx*inv; y+=ds*dy*inv; z-=ds*inv; }
          // 切平面的一对正交向量。法向反光由局部倾角和各束独立相位决定。
          const a=1/Math.sqrt(1+dx*dx);
          const bx=a, bz=dx*a, cx=-dy*inv*bz, cy=inv/a, cz=dy*inv*bx;
          const roll=ribbon ? .53*side+f*4.3+sin(gust*.74)*1.45:phase+.78*sin(gust*.7);
          const cr=cos(roll),sr=sin(roll);
          const scale=width*(ribbon ? (.55+.54*sin(f*2.67))*(1-f**10):(.57+.59*sin(f*2.95))*(1-f**2.6));
          const shine=(.5+.5*cos(17.8*f-.64*time+dy*2.4+phase*.35))**6;
          for (let j=0;j<=sides;j++) {
            const q=cross[j][0], p=cross[j][1], thick=p*(ribbon?1:.68);
            const u=q*cr-thick*sr, v=q*sr+thick*cr;
            positions.setXYZ(k,x+scale*(u*bx+v*cx),y+scale*v*cy,z+scale*(u*bz+v*cz));
            if (ribbon) {
              const edge=Math.abs(q)>.99;
              const light=edge ? 1:.57+.19*cr+.11*q+.09*shine;
              colors.setXYZ(k,light*.74,light*.98,light*1.19);
            } else {
              const light=Math.max(0,.87*(q*sr+p*cr)-.46*(q*cr-p*sr));
              if (fine) {
                const col=.036+(.17+shine*.36)*light**3;
                colors.setXYZ(k,col*.74,col*.92,col*1.25);
              } else {
                const col=.58+light*.42+shine*(.59+light*1.21)+light**8*3.9;
                colors.setXYZ(k,col*.94,col,col*1.11);
              }
            }
            k++;
          }
        }
      }
      positions.needsUpdate=colors.needsUpdate=true;
    }
    return animate;
  }
  const bodies=batch(hair,36,7,"hair");
  const hairs=batch(flyaway,31,3,"wisps");
  const ribbons=batch(bands,48,6,"silk");
  let last,phase=0;
  function update(t,speed=0,cast=0) {
    if (last===undefined || t<last) phase=t*2.15;
    else phase+=Math.min(.12,t-last)*(2.15+speed*.95-.6*cast);
    last=t;
    bodies(phase,speed,cast);
    hairs(phase,speed,cast);
    ribbons(phase,speed,cast);
  }
  update(0,0,0);
  return {group,update};
}
