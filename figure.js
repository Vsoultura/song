"use strict";

// 角色坐标以米为单位，脚底为原点，+Z 是前进方向。衣料和面部共享原画色彩。
function buildFigure(T,portrait,silk) {
  const {sin,cos,PI,abs,exp}=Math;
  const V=(x,y,z)=>new T.Vector3(x,y,z);
  const group=new T.Group(), upper=new T.Group(), head=new T.Group();
  group.add(upper);upper.add(head);
  upper.position.y=1.063;
  head.position.set(0,.343,.008);
  const mat=(map,color=0xffffff,shine=12)=>new T.MeshPhongMaterial({
    color,map,shininess:shine,specular:0x272335,side:T.DoubleSide,
    emissive:map?0x393749:0x13121b,emissiveMap:map
  });
  const face=mat(portrait,0xfff9fa,9), satin=mat(silk), silver=mat(null,0xffe6b9,46);
  face.color.set(0xb2acb4);
  face.emissive.set(0xb1acb2);
  face.specular.set(0x130e1b);
  const skin=mat(null,0xd5a9a0), pearl=mat(null,0xbfffff,52);
  const gauze=mat(silk);
  gauze.transparent=true;gauze.opacity=.77;gauze.depthWrite=false;
  const sphere=new T.SphereGeometry(1,12,9);
  function bead(parent,material,x,y,z,rx,ry=rx,rz=rx) {
    const b=new T.Mesh(sphere,material);
    b.position.set(x,y,z);b.scale.set(rx,ry,rz);
    parent.add(b);
    return b;
  }
  // 双参数曲面。索引和 UV 固定，形变时只更新已有的顶点及法线。
  function surface(parent,material,n,m,point) {
    const geo=new T.BufferGeometry(), pos=new T.BufferAttribute(new Float32Array((n+1)*(m+1)*3),3);
    const uv=new T.BufferAttribute(new Float32Array((n+1)*(m+1)*2),2);
    const indices=[];
    const width=material.map?.image.width||1, height=material.map?.image.height||1;
    let index=0;
    function put(x,y,z,a,b) {
      pos.setXYZ(index,x,y,z);
      if (a!=null) uv.setXY(index,a/width,1-b/height);
      index++;
    }
    function refresh(fn) {
      index=0;
      for(let i=0;i<=m;i++) for(let j=0;j<=n;j++) fn(j/n,i/m,put);
      pos.needsUpdate=true;
      geo.computeVertexNormals();
    }
    for(let i=0;i<m;i++) for(let j=0;j<n;j++) {
      const a=i*(n+1)+j,b=a+n+1;
      indices.push(a,b,a+1,b,b+1,a+1);
    }
    geo.setAttribute("position",pos);geo.setAttribute("uv",uv);geo.setIndex(indices);
    refresh(point);
    const unit=new T.Mesh(geo,material);
    unit.frustumCulled=false;
    parent.add(unit);
    return {refresh,uv,pos,unit};
  }
  // 按经线的高、宽、纵深、轴心、原画横向取样半宽定义曲面。
  function roundOut(profile,steps) {
    const samples=[];
    for(let i=0;i<profile.length-1;i++) {
      const a=profile[i-1]||profile[i],b=profile[i],c=profile[i+1],d=profile[i+2]||c;
      const count=typeof steps==="number"?steps:steps(b,c);
      for(let j=0;j<count;j++) {
        const t=j/count,v=1-t;
        samples.push(b.map((q,k)=>q+t*t*(3-2*t)*(c[k]-q)+.5*t*v*(v*(c[k]-a[k])-t*(d[k]-q))));
      }
    }
    samples.push(profile[profile.length-1]);
    return samples;
  }
  function lathe(parent,material,profile,cx,n=44,extra=null) {
    if(profile.length<25) profile=roundOut(profile,4);
    return surface(parent,material,n,profile.length-1,(u,v,put)=>{
      const a=(u-.5)*2*PI, s=sin(a), c=cos(a);
      const [py,y,rx,rz,z,r]=profile[Math.round(v*(profile.length-1))];
      let x=cx+r*s;
      if (extra) extra(put,rx*s,y,z+rz*c,x,py,c);
      else put(rx*s,y,z+rz*c,x,py);
    });
  }

  // 颅顶、颧骨、下颌、鼻梁各有独立深度。只在正脸采样五官。
  const rows=[
    [-46,.003,.003,-.036,4],[-12,.039,.039,-.036,124],[29,.054,.054,-.034,166],[82,.061,.06,-.032,192],
    [140,.065,.063,-.018,205],[178,.078,.077,-.01,269],
    [235,.091,.088,-.01,327],[340,.1,.103,-.006,362],[424,.102,.106,-.006,372],
    [512,.102,.103,-.006,375],[576,.098,.1,-.006,357],[619,.092,.098,-.006,340],
    [672,.088,.095,-.005,332],[734,.083,.091,-.003,320],[800,.076,.083,.003,297],
    [858,.063,.069,.013,256],[923,.055,.058,.024,212],
    [985,.042,.043,.036,160],[1044,.027,.029,.048,103],
    [1072,.015,.018,.057,66],[1088,.001,.005,.063,5]
  ];
  const skull=roundOut(rows,(a,b)=>Math.ceil((b[0]-a[0])/13)).map(row=>
    [row[0],.092+(665-row[0])*.000247,...row.slice(1)]);
  function sculpt(put,x,y,z,px,py,c) {
    py=Math.max(py,4);
    const nose=exp(-((x/.012)**2));
    if (c>.1) {
      z+=nose*(.021*exp(-(((py-813)/59)**2))+.011*exp(-(((py-750)/92)**2)));
      z+=.0045*exp(-(((py-929)/53)**2)-((x/.024)**2));
      z-=.0035*exp(-(((py-659)/38)**2)-(((abs(x)-.033)/.02)**2));
    }
    if (py>743 && c>0) px=643+(px-643)*(1-.14*easeRange(py,743,849)*easeRange(abs(x),.036,.064));
    if (c<0 && py>857) {
      // 下颌底部延续颈侧的肤色，避免侧光下发色贴到下巴。
      px=643+135*x;py=1110+39*(1+c);
    } else if(c<0 && py>397) {
      px=643+(px-643)*.52;py=306+py*.06;
    }
    put(x,y,z,px,py);
  }
  lathe(head,face,skull,643,80,sculpt);
  // 眼睑沿面部弧面合拢，向下闭合比重新睁眼更快。
  let lid=0;
  const lids=[];
  for(const side of [-1,1]) {
    function eyelid(px,py,put,textureY) {
      const i=skull.findIndex(r=>r[0]>=py);
      const a=skull[i-1],b=skull[i],v=(py-a[0])/(b[0]-a[0]);
      const val=k=>a[k]+v*(b[k]-a[k]);
      const q=(px-643)/val(5);
      const c=Math.sqrt(1-q*q);
      sculpt((x,y,z)=>put(x,y,z+.0013,px,textureY),val(2)*q,val(1),val(4)+c*val(3),px,py,c);
    }
    function lidSurface(u,v,put) {
      const px=643+side*(64+u*155);
      const curve=sin(PI*u);
      const top=678-23*u-32*curve;
      const bottom=top+curve*(8+62*lid);
      eyelid(px,top+(bottom-top)*v,put,v>.93?651:616+7*v);
    }
    const part=surface(head,face,22,6,lidSurface);
    part.unit.visible=false;
    lids.push([part,lidSurface]);
  }
  // 颈部埋入领口和下颌，留出转头的余量。
  lathe(upper,face,[
    [1030,.412,.039,.039,-.006,52],[1089,.375,.044,.049,-.007,61],
    [1156,.339,.042,.045,-.004,81],[1196,.303,.046,.047,0,105],
    [1221,.282,.058,.058,0,120],[1233,.268,.061,.059,0,107]
  ],643,32);
  // 侧髻与鬓发，遮住耳后向后脑过渡的接缝。
  const ink=mat(null,0x242033);
  for (const side of [-1,1]) {
    surface(head,face,8,24,(u,v,put)=>{
      const width=.011*(1-v)**.71+.00024;
      const x=side*(.080+.007*sin(v*3.4)+.0034*(1-v)*cos(u*PI));
      put(x,.14-.189*v,.044-v*.035+.016*sin(4*v)+width*(u-.5)*1.85,335+u*32,462+147*v);
    });
    bead(head,ink,side*.079,.048,-.018,.011,.041,.029);
  }
  const drops=[];
  for (const side of [-1,1]) {
    bead(head,skin,side*.078,.069,.004,.01,.024,.012);
    const comb=new T.Group();
    head.add(comb);
    comb.position.set(.086*side,.18,-.014);
    comb.rotation.z=side*-.15;
    bead(comb,silver,.016*side,.002,0,.041,.00145,.0015);
    for(let j=0;j<7;j++) {
      const a=j*2*PI/7;
      bead(comb,j%2?pearl:silver,.013*cos(a),.013*sin(a),.017,.005,.01,.004).rotation.z=a-PI/2;
    }
    bead(comb,silver,0,0,.02,.006);
    bead(comb,pearl,side*.024,.007,.004,.005);
    bead(comb,silver,side*.037,-.016,0,.0008,.021,.0008);
    bead(comb,pearl,side*.037,-.038,0,.004,.007,.004);
    bead(comb,silver,side*.024,-.026,-.002,.0008,.031,.0008);
    bead(comb,pearl,side*.024,-.059,-.002,.005,.009,.005);
    const drop=new T.Group();
    head.add(drop);
    drop.position.set(.086*side,.051,.024);
    bead(drop,silver,0,-.015,0,.0013,.018,.0013);
    bead(drop,silver,0,-.028,0,.0046);
    bead(drop,pearl,0,-.044,0,.007,.012,.007);
    drops.push(drop);
  }
  lathe(upper,satin,[
    [209,.306,.045,.051,0,28],[230,.277,.101,.069,0,51],
    [243,.259,.147,.074,.002,79],[265,.221,.16,.092,.01,94],[289,.188,.147,.107,.023,90],
    [314,.158,.135,.104,.021,84],[341,.126,.116,.083,.009,74],
    [355,.105,.111,.079,0,65],[361,.101,.114,.082,0,66],[391,.049,.11,.083,0,65],
    [414,.019,.116,.087,0,65],[427,-.003,.122,.088,0,68],[441,-.036,.13,.093,0,71]
  ],599);
  // 里裙延伸到脚踝，外裙扬起时依然能看到落向足面的褶裥。
  surface(group,satin,56,16,(u,v,put)=>{
    const a=(u-.5)*2*PI, sa=sin(a), ca=cos(a);
    const fold=.014*sin(13*a+.12*v)*v;
    const x=(.102+.039*v+fold)*sa;
    const z=(.085+.141*v+fold)*ca-.044*v*v;
    const y=1.06-.973*v+.014*v*sin(7*a);
    put(x,y,z,599+(61+91*v)*sa,446+v*763);
  });
  const shoes=[];
  // 双侧绣鞋，保持足底与飞行平台的接触。
  for(const side of [-1,1]) {
    const shoe=lathe(group,satin,[
      [1246,.111,.028,.041,-.022,16],[1257,.077,.032,.078,.004,23],
      [1274,.048,.035,.102,.022,25],[1286,.024,.037,.115,.031,24],
      [1291,.011,.033,.11,.034,21],[1293,.009,.002,.006,.03,3]
    ],572,28);
    shoe.unit.position.set(side*.022,-.012,side*.088);
    shoe.unit.rotation.y=.13*side;
    shoes.push(shoe.unit);
  }

  let now=0,boost=0,magic=0;
  function skirtPoint(u,v,put) {
    const a=(u-.5)*2*PI, ca=cos(a), sa=sin(a);
    const wave=2.1*now-v*4.6+sa*1.7;
    const train=(1-ca)/2, q=v*v;
    const fold=.032*sin(14*a+.45*sin(wave))+.018*cos(22*a+v*2.3);
    const flare=(1-magic*.53)*(.517+.164*boost+.067*sin(wave));
    const spread=.123+.135*v+.099*q+v*fold;
    const x=spread*sa+.062*q*sin(wave)*train;
    const z=spread*ca*(1-.15*ca)-flare*q*train**1.35;
    const y=1.088-v*1.006+q*(.016*sin(9*a+wave)+train*flare*(.68+.12*sin(2*wave)));
    const px=598+(66+v*176+24*v*v)*sa;
    put(x,y,z,px,413+v*818);
  }
  const skirt=surface(group,satin,96,34,skirtPoint);
  const tails=[];
  for(const side of [-1,1]) {
    function overlay(u,v,put) {
      const a=.42+1.8*u+.05*sin(now*1.8+v*3);
      const q=v*v;
      const arc=sin(a),w=sin(now*2.56-v*6.2+u*2+side);
      const spread=.126+.206*v+.107*q+.046*w*v;
      const x=side*spread*arc;
      const z=spread*cos(a)-(.3+.29*u+.21*boost-.17*magic)*q;
      const y=1.078-.96*v+q*(.205+.075*w+.06*sin(11*u+v*2)+.12*u);
      put(x,y,z,599+side*(.4+.55*u)*(62+194*v),419+v*788);
    }
    tails.push([surface(group,gauze,26,32,overlay),overlay]);
  }
  const right=buildArm(-1),left=buildArm(1);
  function animate(t,shot,cast) {
    now=t;boost=shot.boost;magic=cast;
    const phase=t%19.7;
    const since=phase<8?phase-5.47:phase<14?phase-10.52:phase-16.39;
    lid=easeRange(since,0,.092)*(1-easeRange(since,.115,.267));
    for (const [part,fn] of lids) {
      part.unit.visible=lid>.01;
      if(part.unit.visible) part.refresh(fn);
    }
    for(const shoe of shoes) {
      shoe.rotation.x=shot.tilt;
      shoe.position.y=-.013-shoe.position.z*sin(shot.tilt);
    }
    upper.rotation.set(.1+.087*boost-.095*cast+.018*sin(t*1.73),shot.chest,.016*sin(t*1.04)+shot.lean);
    head.rotation.set(-.021-.043*boost+.116*cast+.034*sin(t*1.13),shot.gaze-shot.chest,.021*sin(t*1.19+.6)-shot.lean*.4);
    drops.forEach((d,i)=>d.rotation.set(.22+boost*.46+.075*sin(t*3+i),0,.13*cos(t*2.9+i*.6)+shot.lean));
    right.update(t,shot,cast);left.update(t,shot,cast);
    skirt.refresh(skirtPoint);
    for (const [cloth,fn] of tails) cloth.refresh(fn);
  }
  return {group,animate,palm:right.palm,head};


  function buildArm(side) {
    const lead=side<0, hand=buildHand(T,side);
    // 月白披肩形成圆润肩峰，连接领口和袖山。
    const cap=lathe(upper,satin,[
      [246,.26,.009,.008,0,6],[254,.253,.047,.052,0,31],
      [268,.229,.067,.068,.003,45],[286,.186,.063,.066,.002,47],
      [301,.148,.049,.049,0,34],[312,.132,.012,.013,.002,15]
    ],side<0?443:756,24);
    cap.unit.position.x=side*.146;
    upper.add(hand.group);
    const shoulder=V(side*.144,.196,.005), wrist=V(), elbow=V(), pole=V();
    const line=V(),center=V(),normal=V(),across=V(),axis=V();
    const chain=Array.from({length:29},()=>({p:V(),n:V(),a:V()}));
    let lift=0;
    function sleevePoint(u,v,put) {
      const f=chain[Math.round(u*28)];
      const b=2*PI*v;
      const r=.062-.017*u+.006*cos(4*b+u*7+side);
      const d=(1-cos(b))*.5;
      const billow=d**1.2*easeRange(u,.025,.44);
      const wave=now*2.56+side*.8-billow*3.1-5*u;
      const along=.47+.223*u+.058*cos(15*u+now*1.8);
      // 袖口的外缘随手臂运动，下缘同时受重力和向后气流牵引。
      center.copy(f.p).addScaledVector(f.a,r*sin(b)).addScaledVector(f.n,r*cos(b));
      const x=center.x+side*billow*(.126+.106*sin(wave)+.141*lift+.085*boost);
      const y=center.y-billow*(along*.64+.069*cos(wave)+.17*magic);
      const z=center.z-billow*(.554+.138*boost+.106*cos(wave)-.218*magic);
      const px=445-u*301+d*(65*u-111*(1-u));
      const py=274+u*8+d*(620+137*sin(u*PI));
      put(x,y,z,side<0 ? px:1199-px,py);
    }
    const sleeve=surface(upper,satin,28,22,sleevePoint);
    // 内袖沿前臂收口。外层水袖向后飞起时，内袖依然包住腕根。
    function liningPoint(u,v,put) {
      const f=chain[Math.round(28*u)];
      const theta=v*2*PI;
      const radius=.052-.022*u+.003*sin(6*theta+u*7)*sin(u*PI)+.0018*sin(24*u);
      center.copy(f.p).addScaledVector(f.a,radius*cos(theta)).addScaledVector(f.n,radius*sin(theta));
      const px=445-301*u+12*sin(theta);
      put(center.x,center.y,center.z,side<0 ? px:1199-px,296+u*82+26*cos(theta));
    }
    const lining=surface(upper,satin,28,16,liningPoint);
    const cuff=new T.Group();
    upper.add(cuff);
    bead(cuff,silver,0,0,-.009,.033,.033,.009);
    bead(cuff,pearl,0,0,-.017,.034,.034,.008);
    bead(cuff,silver,0,0,-.025,.036,.036,.004);
    const forward=V(0,0,1);
    const palm=new T.Object3D();
    palm.position.set(0,.071,.082);
    hand.group.add(palm);
    function update(t,shot,cast) {
      lift=easeRange(cast,.07,.91);
      const tremor=sin(1.33*t+.33*side);
      const float=(1-lift)*sin(t*.742+side*1.8);
      const bend=sin(lift*PI);
      if(lead) {
        wrist.set(-.071-.088*bend-.037*lift+.024*float,-.067+.202*lift-.044*bend+.01*tremor+.022*float,
          .195+.137*lift+.043*bend);
        hand.group.rotation.set(.64-.73*lift+.18*float,1.32-.69*lift,2.52*(1-easeRange(cast,.23,.96))-.08,"YXZ");
        pole.set(-.77,-1,-.5);
      } else {
        wrist.set(.285+.137*lift+.014*tremor+.069*boost+.032*float,-.219+.14*lift+.055*boost,-.079+.196*lift-.095*boost);
        hand.group.rotation.set(1.04-.44*lift+.122*float,2.27-1.04*lift,-2.13-.32*lift,"YXZ");
        pole.set(.16,-.47,-1);
      }
      hand.group.position.copy(wrist);
      hand.update(t,easeRange(cast,.27,.98));
      // 给定腕部轨迹和肘部弯曲方向，按固定的上臂、前臂长度解肘点。
      line.subVectors(wrist,shoulder);
      const len=line.length(), a=(.275**2-.238**2+len*len)/(2*len);
      line.normalize();
      pole.addScaledVector(line,-pole.dot(line)).normalize();
      elbow.copy(shoulder).addScaledVector(line,a).addScaledVector(pole,Math.sqrt(Math.max(0,.275**2-a*a)));
      for(let i=0;i<chain.length;i++) {
        const u=i/28;
        const pt=chain[i].p;
        if (u<.43) pt.lerpVectors(shoulder,elbow,u/.53);
        else if(u>.63) pt.lerpVectors(elbow,wrist,(u-.53)/.47);
        else {
          const q=(u-.43)/.20;
          const s1=(1-q)**2*(.1/.53),s2=q*q*(.1/.47);
          pt.copy(elbow).multiplyScalar(1-s1-s2).addScaledVector(shoulder,s1).addScaledVector(wrist,s2);
        }
      }
      // 平行移动局部截面，避免肘部越过竖直方向时袖子翻转。
      across.set(1,0,0);
      for(let i=0;i<chain.length;i++) {
        axis.subVectors(chain[Math.min(28,i+1)].p,chain[Math.max(i-1,0)].p).normalize();
        across.addScaledVector(axis,-across.dot(axis)).normalize();
        normal.crossVectors(axis,across);
        chain[i].n.copy(normal);
        chain[i].a.copy(across);
      }
      sleeve.refresh(sleevePoint);
      lining.refresh(liningPoint);
      cuff.position.copy(wrist);
      cuff.quaternion.setFromUnitVectors(forward,axis);
    }
    return {palm,update};
  }
}
