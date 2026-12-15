"use strict";

function easeRange(value,lo=0,hi=1) {
  const n=Math.max(0,Math.min(1,(value-lo)/(hi-lo)));
  return n*n*(3-2*n);
}

const lap=60;

// 入场只飞近一次。此后的航线由侧前、迎面、横向伴飞三个机位平滑接续。
// span 是发冠到鞋底的目标像高，镜头和兜底绘制使用同一构图。
function flightShot(t,w,h,cast=0,form=0) {
  const tall=w/h<=.9 || (w<=h && w<=650);
  const low=!tall && h<=550;
  const f=Math.max(0,t),phase=f%lap;
  const enter=easeRange(f,0,5.55);
  const move=easeRange(cast,.015,.82);
  const sweep=(a,b,c,d)=>easeRange(phase,a,b)*(1-easeRange(phase,c,d));
  const rush=sweep(10,16,17,22)+.62*sweep(36,41,43,49);
  const turn=sweep(9,20,22,32)+.49*sweep(37,46,47,57);
  const sway=(1-move)*enter;
  const drift=Math.sin(.28*f);
  const lift=(.014*Math.sin(f*.83+.2)+.009*Math.cos(f*.513))*sway;
  const orbit=(-1.17+.91*turn+.085*drift+.27*(1-enter))*(1-move)-.51*move;
  const yaw=orbit+.11-.2*turn*(1-move)+.034*Math.sin(f*.33);
  const boost=(.11+.80*rush+.28*(1-enter))*(1-move);
  const approach=.12+.88*enter;
  const cruiseHeight=Math.min(h*(tall ? .505:low ? .666:.772),w*(tall ? 1.01:.752));
  const castHeight=Math.min(h*(tall ? .38:.688),w*(tall ? .83:.482));
  const span=cruiseHeight*(1+.035*drift-.045*turn)*approach*(1-move)+castHeight*move;
  const base=tall ? .492:.55+Math.max(0,1.52-w/h)*.13;
  const x=w*((base+sway*(tall ? .016:.038)*Math.sin(f*.235-1)-.117*(1-enter))*(1-move)+.496*move);
  const y=h*((tall ? .37:low ? .522:.47)-.036*turn-.146*(1-enter)+lift)*(1-move)+
    h*(tall ? .239:.453)*move;
  const elevation=.012+.022*Math.cos(f*.23)*sway+.029*turn;
  const tilt=-.032+.118*Math.cos(orbit)**2-.075*move;
  const bank=(.024*Math.sin(f*.44)+.044*rush*Math.cos(f*.336))*sway;
  const shot={x,y,tall,span,enter,boost,turn,move,orbit,yaw,elevation,tilt,bank,lift,
    form,side:1,lean:0,nod:0,gesture:0};
  if(form) choreograph(shot,f,w,h);
  return shot;
}

// 每一式共用飞行时钟。入场、收剑和施法进度控制镜头，换人不重置动作。
function choreograph(s,t,w,h) {
  const {sin,cos}=Math;
  const {move,enter,tall,form}=s;
  const side=(form===1 || form===4 || form===6) ? -1:1;
  const fly=1-move;
  const u=Math.max(0,t-5.55),beat=.5+.5*sin(.74*u);
  let turn,boost,distance,orbit,tilt,bank,lean,nod,gesture,x,y;
  switch(form) {
    case 1: // 回澜：左侧长镜头，回看掌心，再沿弧线平飞。
      turn=.29+.24*cos(.32*u);
      boost=.26+.28*beat;
      orbit=1.29-.45*turn;
      tilt=-.082+.055*sin(.48*u);
      bank=.04*cos(.61*u);
      distance=.966+.043*cos(.39*u);
      lean=-.014+.047*sin(.73*u);
      nod=.031-.081*cos(.82*u);
      gesture=.035+.13*sin(.86*u);
      x=.042*cos(.36*u);
      y=.026*sin(.71*u);
      break;
    case 2: // 倚剑：低速悬游，近侧视角。剑托在身下，双足垂落。
      turn=.39+.26*sin(.33*u);
      boost=.035;
      orbit=-1.41+.158*sin(.43*u);
      tilt=-.068+.044*cos(u*.64);
      bank=.028*sin(.62*u);
      distance=.984+.055*cos(.39*u);
      lean=.028+.036*sin(.85*u);
      nod=-.04+.076*sin(.73*u);
      gesture=.15*sin(.87*u);
      x=.025*sin(.47*u);
      y=.018*cos(.86*u);
      break;
    case 3: // 凌霄：蓄力、仰身、抬手，剑首上扬。
      turn=.52+.15*sin(.5*u);
      boost=.42+.52*beat;
      orbit=-1.16+.31*sin(.4*u);
      tilt=-.248-.069*beat;
      bank=-.064-.045*sin(.63*u);
      distance=.797+.049*beat;
      lean=.075+.049*beat;
      nod=.039-.065*beat;
      gesture=.285+.132*sin(.74*u-.29);
      x=.048*sin(.37*u);
      y=-.028-.054*beat;
      break;
    case 4: // 逐电：左向压低重心，交替俯冲和拉平。
      turn=.21+.28*beat;
      boost=.72+.277*beat;
      orbit=.968+.242*cos(.6*u);
      tilt=.066+.094*beat;
      bank=-.057-.06*beat;
      distance=.792+.041*cos(.67*u);
      lean=-.147-.092*beat;
      nod=.052+.079*beat;
      gesture=-.176-.115*beat;
      x=.05+.053*cos(.74*u+.24);
      y=-.05+.036*sin(.74*u-.47);
      break;
    case 5: // 破云：剑尖切近景，拉远再迎面飞来。
      turn=.934+.06*sin(u*.53);
      boost=.42+.54*beat;
      orbit=-.19-.139*cos(u*.46);
      tilt=.054;
      bank=.106*sin(.52*u);
      distance=.81+.155*sin(.61*u-.16);
      lean=-.1+.045*cos(.82*u);
      nod=.11*beat;
      gesture=.11+.172*cos(u*.73);
      x=.051*sin(.5*u);
      y=-.05+.031*cos(.61*u);
      break;
    default: // 飞花：抬腕引花，花瓣随镜头绕过剑身。
      turn=.51+.247*sin(.72*u);
      boost=.16+.26*beat;
      orbit=1.03+.365*cos(.45*u);
      tilt=-.105+.054*sin(.9*u);
      bank=.107*sin(.77*u);
      distance=.924+.056*cos(.45*u);
      lean=.068+.062*sin(.77*u);
      nod=-.103*cos(.61*u);
      gesture=.17+.17*cos(1.19*u);
      x=.043*sin(.77*u);
      y=-.01+.045*cos(.77*u);
  }
  s.side=side;
  s.turn=turn*fly+.31*move;
  s.orbit=orbit*fly-side*(form===2 ? .87:.51)*move;
  s.yaw=s.orbit+side*(.055+.052*sin(.52*u)-.08*turn)*fly;
  s.boost=boost*fly;
  s.elevation=(form===3 ? -.051:form===4 ? .073:.009)+.024*cos(u*.45)*fly;
  s.bank=bank*fly*enter;
  s.tilt=tilt*fly+.011*move;
  s.lean=lean*fly;
  s.nod=nod*fly;
  s.gesture=gesture*fly;
  s.x+=w*fly*((tall ? .48:1)*x*enter-.038*sin(t*.235-1)*enter*(tall ? .016/.038:1)
    +.117*(1-side)*(1-enter));
  s.y+=h*fly*(y*enter+.036*turn-s.lift*.52);
  s.span*=1+(distance-1)*fly;
}

function aimFlightCamera(camera,shot,frameHeight) {
  const {enter,move,orbit,elevation,bank,span}=shot;
  const focus=shot.focus || 0;
  const target=765+401*focus;
  const distance=(shot.distance || 6500-2600*focus)/(.12+.88*enter*(1-move)+.88*move);
  // 原画的网格按原始镜头标定。仅实体角色随俯仰绕观察点作球面运动。
  const radius=shot.distance ? distance*Math.cos(elevation):distance;
  const rise=shot.distance ? distance*Math.sin(elevation):distance*elevation;
  camera.fov=360/Math.PI*Math.atan(765.5*frameHeight/(distance*span));
  camera.updateProjectionMatrix();
  camera.position.set(radius*Math.sin(orbit),target+rise,radius*Math.cos(orbit));
  camera.lookAt(0,target,0);
  camera.rotateZ(bank);
}

// 每圈在前方停留更久，掠过背面后回到侧前方。手动转镜时固定机位，直到再按环绕。
function snowAngle(t) {
  const phase=Math.max(0,t)/56*Math.PI*2;
  return -.94+phase-.51*Math.sin(phase-1)-.51*Math.sin(1);
}

// 俯仰和水平角独立。用展开的角度连续越过背面和 360° 接缝。
// 环绕恢复时反求同一机位在轨道上的时间，保留正面慢、背面快的节奏。
function createFlightOrbit() {
  const start=snowAngle(0),turn=2*Math.PI;
  let seconds=0,angle=start,pitch=-.1,close=0;
  let yawGoal=start,pitchGoal=pitch,casting=false,arc=0,arriving=true;
  function reset() {
    angle=yawGoal=start;
    seconds=close=0;
    pitch=pitchGoal=-.1;
    casting=false;
    arriving=true;
  }
  function drag(yaw,tilt,automatic) {
    if(automatic) {
      yawGoal=angle;
      pitchGoal=pitch;
    }
    yawGoal+=yaw;
    pitchGoal=Math.max(-.23,Math.min(.52,pitchGoal+tilt));
  }
  function resume() {
    arriving=false;
    angle=start+((angle-start)%turn+turn)%turn;
    let lo=0,hi=56;
    for(let j=0;j<24;j++) {
      const at=(lo+hi)/2;
      if(snowAngle(at)<angle) lo=at;
      else hi=at;
    }
    seconds=(lo+hi)/2;
  }
  function apply(shot,t,dt,h,auto,detail,calm) {
    const {enter,move}=shot;
    const blend=k=>calm ? 1:-Math.expm1(-k*dt);
    const fly=1-move;
    if(move>0) {
      if(!casting) {
        const delta=-.31-angle;
        arc=Math.atan2(Math.sin(delta),Math.cos(delta));
      }
      casting=true;
    } else {
      casting=false;
      if(auto) {
        if(enter===1 && !calm) seconds+=dt;
        angle=snowAngle(seconds)+(arriving ? .48*(1-enter):0);
        // 迎面低机位，侧向伴飞时升高，背面跟拍时越过肩线。
        const height=.058-.178*Math.cos(angle+.16)+.066*Math.sin(2*angle-.7);
        pitch+=(height-pitch)*blend(2.4);
      } else {
        angle+=(yawGoal-angle)*blend(15);
        pitch+=(pitchGoal-pitch)*blend(15);
      }
    }
    close+=(Number(detail)-close)*blend(4.6);
    const focus=close*enter*fly;
    shot.focus=focus;
    shot.orbit=angle+move*arc;
    const side=Math.sin(shot.orbit),front=Math.cos(shot.orbit);
    shot.turn=.5+.5*front;
    shot.elevation=pitch*fly*(1-.45*focus)-.035*move;
    shot.y+=((shot.tall ? .389:.493)*h-shot.y)*focus;
    // 以透视镜头随人物推进。拉近时保留额顶空间，侧飞时兼顾剑尖和剑穗。
    shot.distance=(4100+420*side*side-480*shot.boost)*(1-focus)+2550*focus;
    shot.span*=(1+1.14*focus)*(1-.052*side*side*fly*(1-focus));
    shot.tilt=(-.012+.038*Math.sin(t*.63)+.025*front-.048*shot.boost)*fly;
    shot.bank=(.48*shot.bank-.028*side*shot.boost)*fly*(1-focus);
  }
  return {drag,resume,apply,reset};
}
