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
  face.color.set(0xafa7b2);
  face.emissive.set(0xbdbbbf);
  face.specular.set(0x0d0910);
  // 远景用更细一档的五官纹理，虹膜的月光随 UV 定位，闭眼时被眼皮自然挡住。
  face.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace("#include <map_fragment>",`
      vec4 pigment = texture2D(map, vMapUv, -0.62);
      vec2 p = vec2(vMapUv.x, 1.0-vMapUv.y)*1254.0;
      vec2 iris = vec2(abs(p.x-642.0)-133.0, p.y-656.0);
      float glass = 1.0-smoothstep(13.0, 29.0, length(iris));
      vec2 glint = vec2(iris.x-3.0, iris.y+6.0);
      float shine = exp(-dot(glint,glint) / 24.0);
      pigment.rgb += glass * smoothstep(7.0,14.0,length(iris)) * vec3(0.006,0.033,0.061) + shine*vec3(0.10,0.16,0.22);
      diffuseColor *= pigment;`).replace("#include <emissivemap_fragment>",
        "totalEmissiveRadiance *= pigment.rgb;");
  };
  const pearl=mat(null,0xbfffff,52);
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
      const x=cx+r*s;
      if (extra) extra(put,rx*s,y,z+rz*c,x,py,c);
      else put(rx*s,y,z+rz*c,x,py);
    });
  }

  // 正面贴图的标志点以像素计。鼻梁、颧骨与下颌分别控制纵深，脸颊顺着下颌收进颈部。
  const rows=[
    [-84,.001,.002,-.038,5],[-73,.021,.022,-.038,70],[-39,.044,.045,-.036,144],[7,.056,.055,-.034,187],
    [67,.061,.064,-.032,214],[135,.07,.071,-.021,249],[186,.082,.081,-.013,286],
    [259,.094,.095,-.009,334],[352,.1,.102,-.007,378],[443,.1,.101,-.006,385],
    [522,.096,.098,-.005,373],[593,.089,.094,-.005,351],[653,.082,.089,-.004,327],
    [707,.077,.083,.001,301],[755,.073,.076,.008,285],[802,.069,.069,.014,268],
    [848,.064,.062,.020,246],[895,.058,.056,.025,225],[944,.050,.046,.034,197],
    [984,.041,.036,.043,164],[1021,.031,.028,.051,126],[1050,.021,.02,.058,83],
    [1069,.012,.013,.063,46],[1077,.0001,.0001,.072,.2]
  ];
  const skull=roundOut(rows,(a,b)=>Math.ceil((b[0]-a[0])/10)).map(row=>
    [row[0],.092+(661-row[0])*.000248,...row.slice(1)]);
  const bell=(z,width)=>exp(-((z/width)**2));
  function facialDepth(x,z,c,py) {
    // 眼眶处的横截面平缓，向太阳穴过渡时再向后收。两侧眼角不会卷入侧面。
    const cheek=easeRange(py,350,598)*(1-easeRange(py,841,1040));
    const nose=.0138*bell(py-809,44)+.0098*bell(py-760,101);
    const orbit=bell(abs(x)-.033,.021);
    return z+(.031*cheek*c*(1-c) + nose*bell(x,.013)
      +.0029*bell(py-830,28)*bell(abs(x)-.009,.007)
      +.0036*bell(py-926,40)*bell(x,.023)
      +.0016*bell(py-1035,27)*bell(x,.018)
      +.0023*bell(py-749,71)*orbit-.0018*bell(py-658,44)*orbit)*easeRange(c,.02,.34);
  }
  function sculpt(put,x,y,z,px,py,c) {
    const sourceY=Math.max(3,py);
    if (c>=0) z=facialDepth(x,z,c,py);
    // 耳后的发色和下巴底面分别采样，分界线收在后脑，避免 UV 横穿五官。
    if (c<-.03 && py<721) {
      px=643+(px-643)*.53;
      py=239+sourceY*.145;
    } else {
      py=sourceY;
      // 延续原画的眼距，人中和唇角轻微收窄。
      const width=abs(px-643);
      const inset=easeRange(py,673,828)*easeRange(width,91,243);
      px=643+(px-643)*(1+.062*bell(py-924,78)*bell(x,.037)-inset*.224);
      if (c<0) {
        const under=easeRange(-c,0,.47);
        px+=(643+90*x-px)*under;
        py+=(1108+22*(1+c)-py)*under;
      }
    }
    put(x,y,z,px,py);
  }
  lathe(head,face,skull,643,112,sculpt);

  // 眼睑、睫毛与眼眶共用同一套坐标，闭眼时睑缘沿弧面下落。
  const lids=[];
  let lid=0;
  const lash=mat(null,0x482638);
  // 眼窝上缘和两端的肤色渐隐，避免快速闭眼时出现生硬的贴片边缘。
  function feather(part,m,n,alpha) {
    const colors=new T.BufferAttribute(new Float32Array((m+1)*(n+1)*4),4);
    for(let i=0;i<=n;i++) for(let j=0;j<=m;j++) {
      colors.setXYZW(i*(m+1)+j,1,1,1,alpha(j/m,i/n));
    }
    part.unit.geometry.setAttribute("color",colors);
  }
  const lidSkin=mat(portrait,0xb5a9aa,7);
  lidSkin.vertexColors=lidSkin.transparent=true;
  lidSkin.depthWrite=false;
  lidSkin.forceSinglePass=true;
  lidSkin.emissive.set(0xb3a9b2);
  lidSkin.specular.set(0x08050b);
  function onFace(put,px,py,tx,ty,height) {
    const i=skull.findIndex(r=>r[0]>=py);
    const a=skull[i-1],b=skull[i],f=(py-a[0])/(b[0]-a[0]);
    const val=k=>a[k]+f*(b[k]-a[k]);
    const q=(px-643)/val(5), c=Math.sqrt(1-q*q);
    const x=val(2)*q;
    const z=facialDepth(x,val(4)+c*val(3),c,py);
    put(x,val(1),z+height,tx,ty);
  }
  for(const side of [-1,1]) {
    function eyelid(u,v,put) {
      const px=643+side*(61+u*176);
      const curve=sin(PI*u)**.8;
      const base=683-31*u;
      const top=base-62*curve;
      const bottom=base+curve*(-32+65*lid);
      onFace(put,px,top+(bottom-top)*v,643+(px-643)*.46,538+v*22,.0007+.0011*curve*sin(v*PI));
    }
    function lashes(u,v,put) {
      const px=643+side*(61+u*176);
      const curve=sin(PI*u)**.8;
      const py=683-31*u+curve*(-32+65*lid+10*(v-.5));
      onFace(put,px,py,0,0,.0014+curve*(.001+.002*v));
    }
    for(const [m,fn] of [[lidSkin,eyelid],[lash,lashes]]) {
      const part=surface(head,m,32,6,fn);
      if(m===lidSkin) feather(part,32,6,(u,v)=>easeRange(v,0,.25)*easeRange(sin(u*PI),0,.23));
      part.unit.visible=false;
      lids.push([part,fn]);
    }
  }

  // 耳垂与坠饰共用挂点。
  const drops=[];
  const jade=mat(null,0xabbed0,48);
  const frost=mat(null,0xe6f6ff,54);
  const gold=mat(null,0xe6c9a5,64);
  for(const side of [-1,1]) {
    // 耳廓由原画的耳垂、耳轮与鬓角区域取色，随头一起转动。
    surface(head,face,28,24,(u,v,put)=>{
      const a=u*2*PI, b=v*PI;
      const x=.073+.013*sin(b)*cos(a)+.004*cos(b);
      const z=.013+.014*sin(b)*sin(a)-.006*cos(b);
      put(side*x,.072+.024*cos(b),z,643+side*(311+29*cos(a)*sin(b)-37*v),735-75*cos(b));
    });
    // 从发际线引出两束细鬓发，前后错开，顺着脸侧弯下。
    for(const near of [0,1]) {
      surface(head,face,8,32,(u,v,put)=>{
        const width=(near ? .005 : .01)*(1-v)**.9+.00007;
        const x=.068+.007*sin(PI*v)-.007*v+.0065*near;
        const y=.153-(near ? .113 : .159)*v;
        const z=.046+.017*sin(3.9*v)-.038*v-.014*near;
        const a=2*PI*u;
        put(side*(x+width*.42*cos(a)),y,z+width*sin(a),643+side*(287+23*cos(a)),356+v*187);
      });
    }
    // 耳后的头发由头顶向后梳拢，遮住发根与颈部的交界。
    surface(head,face,24,22,(u,v,put)=>{
      const a=2*PI*u, r=.027*sin(PI*v)**.65;
      put(side*(.072-.036*v+r*.68*cos(a)),.156-.141*v,-.027-.034*v+r*1.77*sin(a),
        643+side*(224+62*sin(a)),243+149*v);
    });
    const comb=new T.Group();
    head.add(comb);
    comb.position.set(.09*side,.175,.013);
    comb.rotation.z=side*-.15;
    bead(comb,jade,.012*side,.004,0,.026,.00135,.0015);
    for(let j=0;j<6;j++) {
      const a=j*PI/3;
      const petal=bead(comb,j%2?frost:jade,.009*cos(a),.009*sin(a),.019,.0044,.0095,.0036);
      petal.rotation.set(.32,.18,a-PI/2);
    }
    bead(comb,gold,0,0,.022,.005);
    bead(comb,pearl,side*.022,.005,.004,.0036);
    bead(comb,jade,side*.035,-.013,0,.00075,.018,.0008);
    bead(comb,pearl,side*.035,-.033,0,.0037,.006,.004);
    bead(comb,jade,side*.024,-.022,-.002,.0007,.027,.0008);
    bead(comb,frost,side*.024,-.05,-.002,.004,.007,.004);
    const drop=new T.Group();
    head.add(drop);
    drop.position.set(.074*side,.056,.019);
    bead(drop,frost,0,0,0,.004);
    bead(drop,jade,0,-.015,0,.0009,.016,.0009);
    bead(drop,silver,0,-.028,0,.0046);
    bead(drop,jade,0,-.044,0,.0067,.011,.0067);
    bead(drop,frost,0,-.041,.003,.004,.007,.004);
    drops.push(drop);
  }
  // 脖颈、领口、肩线使用一片连续曲面，没有横穿脖子的材质接缝。
  lathe(upper,satin,[
    [188,.406,.034,.04,-.013,17],[192,.369,.038,.045,-.009,19],
    [198,.335,.039,.045,-.004,22],[209,.306,.045,.051,0,28],[230,.277,.101,.069,0,51],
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
    head.rotation.set(-.042-.086*boost+.085*cast+.025*sin(t*1.13),shot.gaze-shot.chest,.021*sin(t*1.19+.6)-shot.lean*.4);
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
        hand.group.rotation.set(.39-.48*lift+.104*float,1.04-.41*lift,2.9*(1-easeRange(cast,.23,.96))-.08,"YXZ");
        pole.set(-.77,-1,-.5);
      } else {
        wrist.set(.285+.137*lift+.014*tremor+.069*boost+.032*float,-.219+.14*lift+.055*boost,-.079+.196*lift-.095*boost);
        hand.group.rotation.set(1.02-.42*lift+.112*float,2.11-.88*lift,-2.13-.32*lift,"YXZ");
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
