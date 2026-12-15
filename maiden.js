"use strict";

// 月华。原画的坐标以鞋底为原点换算到舞台，x 向右、y 向上、z 朝镜头。
// 头颈是一块完整的刚性表面。头、躯干、上臂、前臂、腕骨组成旋转层级，
// 肩头和肘窝才混合相邻关节。左右眼、手指都没有单独的拉伸或镜像操作。
function buildMaiden(T,map) {
  const {sin,cos,exp}=Math;
  const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
  const group=new T.Group();
  const surface=new T.MeshBasicMaterial({
    map,vertexColors:true,transparent:true,side:T.DoubleSide,alphaTest:.017,depthWrite:false
  });
  surface.forceSinglePass=true;
  const parts=[];
  const bump=(x,c,r)=>exp(-(((x-c)/r)**2));
  // 袖底按原画的负空间分界，手掌、袖口、腕饰始终共用同一张连续纹理。
  const seam=[[0,649],[261,649],[294,626],[348,641],[401,661],[471,669],
    [542,678],[622,695],[691,706],[726,712],[779,720],[843,737],[912,745],
    [949,747],[960,750],[973,756],[995,778],[1031,790],[1089,801],[1116,833],[1211,925],[1536,952]];
  function border(y,sleeve) {
    const i=seam.findIndex(a=>a[0]>=y);
    if(i<=0) return seam[0][1];
    const a=seam[i-1],b=seam[i];
    const x=a[1]+(b[1]-a[1])*(y-a[0])/(b[0]-a[0]);
    if(!sleeve) return x;
    const inner=easeRange(y,590,729)*(1-easeRange(y,754,903));
    const shoulderEase=easeRange(y,352,431)*(1-easeRange(y,482,577));
    return x+48*inner-11*shoulderEase;
  }
  function rest(x,y,sleeve=false) {
    const neck=1-easeRange(y,240,325);
    const shins=easeRange(y,560,1440);
    const train=easeRange(y,520,1090)*easeRange(475-x,0,390);
    const hair=easeRange(471-x,0,352)*(1-easeRange(y,416,580));
    const pupilPlane=38-57*((x-544)/150)**2;
    const bodice=64-79*((x-552)/194)**2;
    const depth=(neck*Math.max(-76,pupilPlane)+(1-neck)*Math.max(-89,bodice))*(1-shins)
        -166*hair-283*train+33*bump(x,494,113)*bump(y,520,118);
    // 中性机位下的透视反投影，保留画师给出的头身比。
    const arm=-12+98*easeRange(x,691,942)-199*easeRange(y,555,1120);
    const z=sleeve ? depth+(arm-depth)*easeRange(y,380,452):depth;
    const k=1-z/6500;
    return V((x-532)*k,765+(766-y)*k,z);
  }
  function joint(x,y,onSleeve=false) {
    return {pivot:rest(x,y,onSleeve),matrix:new T.Matrix4()};
  }
  const torso=joint(555,711),neck=joint(547,262);
  const shoulder=joint(651,347,true),elbow=joint(721,516,true),wrist=joint(876,533,true);
  const delta=V(),angle=new T.Euler();
  function pose(j,parent,pitch,yaw,roll) {
    const p=j.pivot, m=j.matrix;
    m.makeRotationFromEuler(angle.set(pitch,yaw,roll,"YXZ"));
    delta.copy(p).applyMatrix4(m).negate().add(p);
    m.setPosition(delta);
    if(parent) m.premultiply(parent.matrix);
  }
  function sew(sleeve,n,m) {
    const geo=new T.BufferGeometry(), verts=[],uv=[],alpha=[],indices=[];
    const yMin=sleeve ? 275:0, yMax=sleeve ? 1115:1536;
    for(let i=0;i<=m;i++) {
      const y=yMin+(yMax-yMin)*i/m, seamX=border(y,sleeve);
      for(let j=0;j<=n;j++) {
        const x=sleeve ? seamX+(1024-seamX)*j/n:seamX*j/n;
        const point=rest(x,y,sleeve);
        const v={x,y,point};
        if(sleeve) {
          v.upper=easeRange(y,337,426)*easeRange(y+x-seamX,366,446);
          v.lower=easeRange(x+.19*(y-510),690,773);
          v.hand=easeRange(x,864,920)*(1-easeRange(y,570,696));
          v.drape=easeRange(y,548,1080);
          v.length=Math.max(0,y-550);
        } else {
          v.trunk=1-easeRange(y,701,1440);
          v.head=easeRange(x,176,442)*(1-easeRange(y,236,318))*(1-easeRange(x,581,622)*easeRange(y,261,293));
          v.hair=easeRange(460-x,0,432)*(1-easeRange(y,327,585));
          v.hem=easeRange(y,580,1330)*easeRange(502-x,0,422);
          v.outer=easeRange(x,612,872)*easeRange(y,1085,1355);
          v.fringe=easeRange(366-x,0,305)*easeRange(y,469,704)*(1-easeRange(y,841,1050));
        }
        // 两条裁片在腋下以前共用肩线；袖内和腰带下的纱边渐隐。
        const edge=easeRange(y,374,421)*(1-easeRange(y,867,954));
        const fade=sleeve ? easeRange(x-seamX,0,9):easeRange(seamX-x,0,11);
        alpha.push(1,1,1,1-edge*(1-fade));
        verts.push(v);
        uv.push(x/1024,1-y/1536);
        if (i && j) {
          const k=verts.length-1;
          // 轮廓外的空白不绑定到前臂，尤其是抬腕时扫过的区域。
          const outside=sleeve && ((y<389 && x>719) || (y<456 && x>748) || (y<491 && x>782) ||
            (y>589 && y<661 && x>929));
          if(!outside) indices.push(k-n-2,k-1,k-n-1,k-n-1,k-1,k);
        }
      }
    }
    const position=new T.BufferAttribute(new Float32Array(verts.length*3),3);
    position.setUsage(T.DynamicDrawUsage);
    geo.setIndex(indices);
    geo.setAttribute("uv",new T.Float32BufferAttribute(uv,2));
    geo.setAttribute("position",position);
    geo.setAttribute("color",new T.Float32BufferAttribute(alpha,4));
    const mesh=new T.Mesh(geo,surface);
    mesh.frustumCulled=false;
    mesh.renderOrder=sleeve ? 4:5;
    group.add(mesh);
    parts.push({sleeve,verts,position});
  }
  sew(false,94,187);
  sew(true,52,122);

  const p=V(),q=V();
  const palm=rest(948,510,true),face=rest(557,151),pin=rest(507,73);
  const anchors={palm:V(),head:V(),pin:V()};
  function update(t,shot,cast) {
    const {boost,turn,move,yaw}=shot;
    const breath=sin(t*1.49), wind=sin(t*1.73-.44);
    const prepare=easeRange(cast,.01,.21)*(1-easeRange(cast,.21,.51));
    const raise=easeRange(cast,.17,.82);
    const offer=easeRange(cast,.33,.95);
    const lead=sin(t*.56+.6)*(1-raise);
    const upperAngle=.042+.039*lead-.067*prepare+.182*raise+.43*shot.gesture;
    const foreAngle=-.135+.079*lead+.036*breath-.091*prepare+.464*raise+.57*shot.gesture;
    group.rotation.y=yaw;
    pose(torso,null,.014*breath+.04*boost,-.055*move+.042*sin(.39*t),
      -.018-.058*boost+.014*sin(t*.84)+.028*move+shot.lean);
    pose(neck,torso,.034*wind+.115*move,.1*sin(.36*t+.6)-.087*move,
      .054+.044*sin(.68*t)+.048*boost-.101*raise+shot.nod);
    pose(shoulder,torso,-.034+.048*raise,-.132*raise,upperAngle);
    pose(elbow,shoulder,-.112*offer,-.061-.224*raise,foreAngle);
    pose(wrist,elbow,.021*sin(t*1.43)-.077*offer,.042*wind,.055-.053*lead-.307*offer-.61*shot.gesture);
    anchors.palm.copy(palm).applyMatrix4(wrist.matrix);
    anchors.head.copy(face).applyMatrix4(neck.matrix);
    anchors.pin.copy(pin).applyMatrix4(neck.matrix);

    for(const {sleeve,verts,position} of parts) {
      for(let i=0;i<verts.length;i++) {
        const v=verts[i],base=v.point;
        p.copy(base).applyMatrix4(torso.matrix);
        if(sleeve) {
          p.lerp(q.copy(base).applyMatrix4(shoulder.matrix),v.upper);
          if(v.lower) p.lerp(q.copy(base).applyMatrix4(elbow.matrix),v.lower);
          if(v.hand) p.lerp(q.copy(base).applyMatrix4(wrist.matrix),v.hand);
          // 水袖挂在前臂下方。消去袖长带来的角位移，末端继续受重力和风牵引。
          if(v.length) {
            const roll=upperAngle+v.lower*foreAngle;
            const lag=2.09*t-v.length*.009+v.x*.004;
            p.x-=v.length*sin(roll);
            p.y-=v.length*(1-cos(roll));
            p.x+=v.drape*(44*sin(lag)-58*boost+13*offer);
            p.y+=v.drape*(17*cos(lag)+26*boost);
            p.z-=v.drape*(83+101*boost+47*cos(lag));
          }
        } else {
          if(v.head) p.lerp(q.copy(base).applyMatrix4(neck.matrix),v.head);
          if(v.trunk<1) p.lerp(base,1-v.trunk);
          if(v.hair) {
            const phase=t*2.52-.011*(460-v.x)+v.y*.00165;
            p.y+=v.hair*(66*sin(phase)+18*cos(.74*phase+v.y*.006)+45*boost);
            p.x+=v.hair*(16*cos(phase)+48*turn);
            p.z-=v.hair*(106*turn+85*sin(phase*.69));
          }
          if(v.fringe) {
            const wave=2.26*t+.011*v.x+.003*v.y;
            p.y+=v.fringe*(34*sin(wave)+42*boost);
            p.z+=v.fringe*59*cos(wave);
          }
          if(v.hem) {
            const wave=2.18*t-.004*v.y+.007*v.x;
            p.x-=v.hem*(45*cos(wave)+96*boost);
            p.y+=v.hem*(104+145*boost+52*sin(wave));
            p.z+=v.hem*(116*cos(wave)-214*boost);
          }
          if(v.outer) {
            p.x+=v.outer*(23*wind-42*boost);
            p.y+=v.outer*(20*sin(2*t-v.x*.009)+17*boost);
            p.z-=v.outer*(142+62*wind);
          }
        }
        position.setXYZ(i,p.x,p.y,p.z);
      }
      position.needsUpdate=true;
    }
  }
  return {group,update,anchors};
}
