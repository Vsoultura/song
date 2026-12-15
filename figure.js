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
  const face=mat(portrait,0xfff9fa,9), satin=mat(silk);
  face.color.set(0xdbdbe4);
  face.emissive.set(0xdddbe1);
  face.specular.set(0x100d13);
  face.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader
      .replace("#include <map_fragment>", "vec4 portraitTone=texture2D(map, vMapUv, -0.54); diffuseColor*=portraitTone;")
      .replace("#include <emissivemap_fragment>","totalEmissiveRadiance *= portraitTone.rgb;");
  };
  const gauze=mat(silk);
  const wrap=mat(portrait,0xf0f5ff,25);
  wrap.emissive.set(0xa8b9d3);
  wrap.vertexColors=wrap.transparent=true;
  wrap.depthWrite=false;
  wrap.opacity=.59;
  gauze.transparent=true;gauze.opacity=.77;gauze.depthWrite=false;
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
    [-53,.001,.002,-.044,5],[-46,.022,.023,-.044,70],[-21,.042,.042,-.042,144],[15,.054,.053,-.038,187],
    [67,.057,.059,-.033,214],[123,.056,.061,-.027,239],[186,.082,.081,-.013,286],
    [259,.092,.095,-.009,334],[352,.096,.102,-.007,378],[443,.094,.101,-.006,385],
    [522,.09,.098,-.005,373],[593,.087,.094,-.005,351],[653,.082,.089,-.004,327],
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
  // 根据定妆照的双眼连线矫正画面倾斜。原图是轻微侧转的半身照，
  // 由头模深度反推原镜头位置，每个点只投影一次，飞行中不改动 UV。
  const roll=.188, cr=cos(roll), sr=sin(roll);
  function source(put,x,y,z,u,v) {
    put(x,y,z,640+u*cr+v*sr,553-u*sr+v*cr);
  }
  function projectSkin(put,x,y,z,c,py) {
    const crown=1-easeRange(py,350,600);
    const jaw=easeRange(py,788,996);
    const u=15+(2650-175*crown)*x+700*(z-.085);
    const v=(.092-y)*(2970-250*crown);
    if (c<-.03) {
      if(py<761) source(put,x,y,z,-217+x*400,-266+py*.20);
      else source(put,x,y,z,-39+128*x,365);
      return;
    }
    const edge=easeRange(abs(x),.04,.067);
    // 侧转时远侧脸颊在图上更窄，鼻梁仍保持原来的纵深。
    let tx=u-(x>0?18:0)*edge*easeRange(py,632,800);
    if (py>700) tx*=(1-.084*jaw*edge);
    const side=easeRange(abs(x),.055,.088)*(1-easeRange(py,616,799));
    if(x>0) tx=Math.min(tx+side*24,177+58*crown);
    if (py<320) {
      const top=easeRange(320-py,0,328);
      tx=tx*(1-.16*top)-13*top;
    }
    const eye=bell(py-658,44);
    if(x>0) tx-=10.2*eye*bell(x-.032,.022);
    if(x<0) tx-=3.5*eye*bell(x+.032,.027)+6.6*eye*bell(x+.033,.012);
    const aperture=bell(py-666,44)*bell(abs(x)-.032,.032);
    source(put,x,y,z,tx,v-6*eye-.165*v*aperture);
  }
  function sculpt(put,x,y,z,px,py,c) {
    if (c>0) z=facialDepth(x,z,c,py);
    projectSkin(put,x,y,z,c,py);
  }
  // 原画中背向镜头的鬓角已被遮挡。用可见一侧的发际线投影补齐，
  // 与原来的鼻梁、嘴角和前额分区衔接，避免把一个像素横向拉满侧脸。
  const complexion=face.clone();
  const shell=lathe(head,complexion,skull,643,112,sculpt);
  const temple=new T.BufferAttribute(new Float32Array(shell.pos.count*3),3);
  for(let i=0;i<shell.pos.count;i++) {
    const x=shell.pos.getX(i),y=shell.pos.getY(i),z=shell.pos.getZ(i);
    const py=661+(.092-y)/.000248;
    const angle=((i%113)/112-.5)*2*PI;
    const c=cos(angle);
    const a=easeRange(x,.048,.062)*(1-easeRange(py,815,1002));
    const b=easeRange(x,.016,.047)*(1-easeRange(py,450,578));
    const eye=easeRange(x,.002,.016)*easeRange(py,566,624)*(1-easeRange(py,708,755));
    const blend=Math.max(a,b,eye);
    projectSkin((X,Y,Z,px,ty)=>temple.setXYZ(i,px/1024,1-ty/1536,blend),-abs(x),y,z,c,py);
  }
  shell.unit.geometry.setAttribute("temple",temple);
  complexion.onBeforeCompile=shader=>{
    shader.vertexShader="attribute vec3 temple; varying vec3 vTemple;\n"+shader.vertexShader
      .replace("#include <begin_vertex>","#include <begin_vertex>\nvTemple=temple;");
    shader.fragmentShader="varying vec3 vTemple;\n"+shader.fragmentShader
      .replace("#include <map_fragment>", `
        vec4 portraitTone=mix(texture2D(map,vMapUv,-0.55),texture2D(map,vTemple.xy,-0.55),vTemple.z);
        diffuseColor*=portraitTone;`)
      .replace("#include <emissivemap_fragment>","totalEmissiveRadiance *= portraitTone.rgb;");
  };

  // 眼睑、睫毛与眼眶共用同一套坐标，闭眼时睑缘沿弧面下落。
  const lids=[];
  let lid=0;
  const lash=mat(null,0x432533);
  lash.transparent=true;
  lash.depthWrite=false;
  lash.forceSinglePass=true;
  // 眼窝上缘和两端的肤色渐隐，避免快速闭眼时出现生硬的贴片边缘。
  function feather(part,m,n,alpha) {
    const colors=new T.BufferAttribute(new Float32Array((m+1)*(n+1)*4),4);
    for(let i=0;i<=n;i++) for(let j=0;j<=m;j++) {
      colors.setXYZW(i*(m+1)+j,1,1,1,alpha(j/m,i/n));
    }
    part.unit.geometry.setAttribute("color",colors);
  }
  const lidSkin=mat(portrait,0xc9bdc2,7);
  lidSkin.vertexColors=lidSkin.transparent=true;
  lidSkin.depthWrite=false;
  lidSkin.forceSinglePass=true;
  lidSkin.emissive.set(0xcbc2c4);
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
      const px=643+side*(57+u*186);
      const curve=sin(PI*u)**.8;
      const base=683-13*u;
      const top=base-54*curve;
      const bottom=base+curve*(-36+60*lid);
      onFace(put,px,top+(bottom-top)*v,617+u*24,412+v*38,.0007+.0011*curve*sin(v*PI));
    }
    function lashes(u,v,put) {
      const px=643+side*(57+u*186);
      const curve=sin(PI*u)**.8;
      const py=683-13*u+curve*(-36+60*lid+7*(v-.5));
      onFace(put,px,py,0,0,.0014+curve*(.001+.002*v));
    }
    for(const [m,fn] of [[lidSkin,eyelid],[lash,lashes]]) {
      const part=surface(head,m,32,6,fn);
      part.unit.renderOrder=m===lidSkin?2:3;
      if(m===lidSkin) feather(part,32,6,(u,v)=>easeRange(v,0,.43)*easeRange(sin(u*PI),0,.29));
      part.unit.visible=false;
      lids.push([part,fn]);
    }
  }

  // 耳垂与坠饰共用挂点。
  const drops=[];
  for(const side of [-1,1]) {
    // 耳廓由原画的耳垂、耳轮与鬓角区域取色，随头一起转动。
    surface(head,face,28,24,(u,v,put)=>{
      const a=u*2*PI, b=v*PI;
      const x=.073+.013*sin(b)*cos(a)+.004*cos(b);
      const z=.013+.014*sin(b)*sin(a)-.006*cos(b);
      source(put,side*x,.072+.024*cos(b),z,-238-20*cos(a)*sin(b),78-42*cos(b));
    });
    // 从发际线引出两束细鬓发，前后错开，顺着脸侧弯下。
    for(const near of [0,1]) {
      surface(head,face,8,32,(u,v,put)=>{
        const width=(near ? .005 : .01)*(1-v)**.9+.00007;
        const x=.068+.007*sin(PI*v)-.007*v+.0065*near;
        const y=.153-(near ? .113 : .159)*v;
        const z=.046+.017*sin(3.9*v)-.038*v-.014*near;
        const a=2*PI*u;
        source(put,side*(x+width*.42*cos(a)),y,z+width*sin(a),-206+25*cos(a),-217+v*156);
      });
    }
    // 耳后的头发由头顶向后梳拢，遮住发根与颈部的交界。
    surface(head,face,24,22,(u,v,put)=>{
      const a=2*PI*u, r=.027*sin(PI*v)**.65;
      source(put,side*(.072-.036*v+r*.68*cos(a)),.156-.141*v,-.027-.034*v+r*1.77*sin(a),
        -193+41*sin(a),-238+134*v);
    });
    drops.push(buildFinery(T,head,side));
  }
  // 脖颈、领口、肩线使用一片连续曲面，没有横穿脖子的材质接缝。
  lathe(upper,satin,[
    [188,.406,.034,.04,-.013,17],[192,.369,.038,.045,-.009,19],
    [198,.335,.039,.045,-.004,22],[209,.306,.045,.051,0,28],[230,.277,.101,.069,0,51],
    [243,.259,.147,.074,.002,79],[265,.221,.16,.092,.01,94],[289,.188,.147,.107,.023,90],
    [314,.158,.135,.104,.021,84],[341,.126,.116,.083,.009,74],
    [355,.105,.111,.079,0,65],[361,.101,.114,.082,0,66],[391,.049,.11,.083,0,65],
    [414,.019,.116,.087,0,65],[420,.012,.113,.085,0,67],[425,.001,.091,.059,0,69]
  ],599);
  // 里裙延伸到脚踝，外裙扬起时依然能看到落向足面的褶裥。
  surface(group,satin,56,16,(u,v,put)=>{
    const a=(u-.5)*2*PI, sa=sin(a), ca=cos(a);
    const fold=.014*sin(13*a+.12*v)*v;
    const x=(.089+.052*v+fold)*sa;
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
    const spread=.108+.15*v+.099*q+v*fold;
    const x=spread*sa+.062*q*sin(wave)*train;
    const z=spread*ca*(1-.15*ca)-flare*q*train**1.35;
    const y=1.084-v*1.002+q*(.016*sin(9*a+wave)+train*flare*(.68+.12*sin(2*wave)));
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
      const spread=.104+.228*v+.107*q+.046*w*v;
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
    lash.opacity=easeRange(lid,0,.35);
    lidSkin.opacity=easeRange(lid,0,.27);
    for (const [part,fn] of lids) {
      part.unit.visible=lid>.01;
      if(part.unit.visible) part.refresh(fn);
    }
    for(const shoe of shoes) {
      shoe.rotation.x=shot.tilt;
      shoe.position.y=-.013-shoe.position.z*sin(shot.tilt);
    }
    upper.rotation.set(.079+.058*boost-.067*cast+.018*sin(t*1.73),shot.chest,.016*sin(t*1.04)+shot.lean);
    head.rotation.set(-.042-.086*boost+.085*cast+.025*sin(t*1.13)+.07*shot.close,shot.gaze-shot.chest,.021*sin(t*1.19+.6)-shot.lean*.4+.069*shot.close*sin(t*.55+.43));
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
      [246,.255,.009,.009,0,6],[251,.245,.03,.034,0,18],
      [265,.222,.047,.051,.003,29],[289,.188,.057,.059,.005,35],
      [309,.155,.041,.04,0,29],[322,.13,.015,.013,.002,14]
    ],side<0?426:773,36);
    cap.unit.position.x=side*.143;
    // 披帛从后颈越过肩线，再沿上臂垂下，遮住袖山和肩峰的接缝。
    const shawl=surface(upper,wrap,28,28,(u,v,put)=>{
      const a=.35+u*3.71;
      const f=sin(PI*v);
      const fold=.0022*sin(19*v+2.5*a)+.0016*sin(32*v+4*a);
      const r=.076+.008*v+fold;
      const x=.069+.145*v+(.014+fold)*sin(a)*f;
      const y=.202+.0015*sin(21*v)-.029*v-.081*v**4+r*sin(a);
      const z=.011-(.125-.08*v+fold)*cos(a)-.011*v**3;
      put(side*x,y,z,422-153*v+89*u,975+162*u+113*v);
    });
    feather(shawl,28,28,(u,v)=>easeRange(v,0,.25)*(1-easeRange(v,.69,1))*easeRange(u,0,.2)*(1-easeRange(u,.72,1)));
    upper.add(hand.group);
    const shoulder=V(side*.141,.19,.005), wrist=V(), elbow=V(), pole=V();
    const line=V(),center=V(),normal=V(),across=V(),axis=V();
    const chain=Array.from({length:29},()=>({p:V(),n:V(),a:V()}));
    let lift=0;
    function sleevePoint(u,v,put) {
      const f=chain[Math.round(u*28)];
      const b=2*PI*v;
      const r=.056-.024*u+.002*cos(4*b+u*7+side)+.0016*sin(28*u)-.008*easeRange(u,.87,.973);
      const d=(1-cos(b))*.5;
      // 上半圈随肘、腕转动，水袖从下半圈展开，以免上缘被气流拉进前臂。
      const billow=easeRange(d,.43,1)**1.6*easeRange(u,.04,.54);
      const wave=now*2.56+side*.8-billow*3.1-5*u;
      const along=.47+.223*u+.058*cos(15*u+now*1.8);
      // 袖口的外缘随手臂运动，下缘同时受重力和向后气流牵引。
      center.copy(f.p).addScaledVector(f.a,r*sin(b)).addScaledVector(f.n,r*cos(b));
      const x=center.x+side*billow*(.126+.106*sin(wave)+.141*lift+.085*boost);
      const y=center.y-billow*(along*.64+.069*cos(wave)+.17*magic);
      const z=center.z-billow*(.554+.138*boost+.106*cos(wave)-.218*magic);
      const px=445-u*301+d*(65*u-111*(1-u));
      const py=269+u*22+67*d+billow*(563+113*sin(u*PI));
      put(x,y,z,side<0 ? px:1199-px,py);
    }
    const sleeve=surface(upper,satin,28,40,sleevePoint);
    // 内袖沿前臂收口。外层水袖向后飞起时，内袖依然包住腕根。
    function liningPoint(u,v,put) {
      const f=chain[Math.round(28*u)];
      const theta=v*2*PI;
      const radius=.043-.017*u+.001*sin(6*theta+u*7)*sin(u*PI);
      center.copy(f.p).addScaledVector(f.a,radius*cos(theta)).addScaledVector(f.n,radius*sin(theta));
      const px=445-301*u+12*sin(theta);
      put(center.x,center.y,center.z,side<0 ? px:1199-px,296+u*82+26*cos(theta));
    }
    const lining=surface(upper,satin,28,16,liningPoint);
    const cuff=new T.Group();
    upper.add(cuff);
    // 绣边包住袖口和腕根，与前臂共用末端切线。
    const braid=lathe(cuff,satin,[
      [356,.006,.022,.022,0,16],[360,.004,.032,.032,0,25],
      [365,-.001,.034,.034,0,26],[384,-.015,.034,.034,0,28],
      [410,-.031,.036,.036,0,29],[416,-.035,.034,.034,0,29],
      [419,-.038,.027,.027,0,26]
    ],599,32);
    braid.unit.rotation.x=PI*.5;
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
