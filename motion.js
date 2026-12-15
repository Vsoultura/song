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
  const approach=.15+.85*enter;
  const cruiseHeight=Math.min(h*(tall ? .565:low ? .775:.877),w*(tall ? 1.09:.805));
  const castHeight=Math.min(h*(tall ? .38:.688),w*(tall ? .83:.482));
  const span=cruiseHeight*(1+.016*drift-.019*turn)*approach*(1-move)+castHeight*move;
  const base=tall ? .492:.55+Math.max(0,1.52-w/h)*.13;
  const x=w*((base+sway*(tall ? .016:.038)*Math.sin(f*.235-1)-.117*(1-enter))*(1-move)+.496*move);
  const y=h*((tall ? .37:low ? .522:.497)-.009*turn-.15*(1-enter)+.52*lift)*(1-move)+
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
  const target=765+(shot.raise || 0);
  const distance=(shot.distance || 6500)/(.15+.85*enter*(1-move)+.85*move);
  camera.fov=360/Math.PI*Math.atan(765.5*frameHeight/(distance*span));
  camera.updateProjectionMatrix();
  const radius=distance*Math.cos(elevation);
  camera.position.set(radius*Math.sin(orbit),target+distance*Math.sin(elevation),radius*Math.cos(orbit));
  camera.lookAt(0,target,0);
  camera.rotateZ(bank);
}

// 全身采用前侧跟拍。转到相反侧使用同一人物的另一幅原画，避免翻转五官。
// 手动镜头控制方位、俯仰和推拉。施法时退到全身，收剑后保留用户的机位。
function createFlightCamera(refresh,portrait) {
  const button=$("#orbitKey");
  const {sin,cos,exp}=Math;
  const limit=(x,a,b)=>Math.max(a,Math.min(b,x));
  let follow=true,azimuth=1,altitude=0,desired=1,pitch=0,zoom=1,scale=1;
  let mix=0,previousSide=1,dragPan=0,dragHeight=0;
  function label() {
    button.title=follow?"固定镜头 · O":"恢复跟拍 · O";
    button.setAttribute("aria-pressed",String(!follow));
    button.setAttribute("aria-label",button.title);
    button.querySelector("b").textContent=follow?"定镜":"跟拍";
  }
  function freeze() {
    if(!follow) return;
    desired=azimuth; pitch=altitude; follow=false;
    label();
  }
  function rotate(dx,dy=0) {
    freeze();
    desired=limit(desired-previousSide*dx,.095,1.55);
    pitch=limit(pitch+dy,-.205,.285);
    dragPan=limit(dragPan-dx,-.65,.65);
    dragHeight=limit(dragHeight+dy,-.28,.28);
    if(reducedMotion.matches) refresh();
  }
  function dolly(delta) {
    zoom=limit(zoom*exp(delta),.83,1.54);
    if(reducedMotion.matches) refresh();
  }
  function automate() {
    if(follow) {portrait.hold();freeze();}
    else {
      follow=true;
      portrait.auto();
      zoom=1;dragPan=dragHeight=0;
      label();
    }
    refresh();
  }
  function reset() {
    desired=azimuth=1;altitude=pitch=0;previousSide=1;
    follow=true;mix=dragPan=dragHeight=0;zoom=scale=1;
    label();
  }
  function apply(s,t,dt,w,h,calm) {
    const {move,enter,side,tall,form}=s;
    const smooth=k=>calm ? 1:1-exp(-k*dt);
    const u=1-enter,flight=1-move;
    // 远处斜向切入，先贴近，再让镜头沿弧线跟上，速度和俯仰错开半拍。
    const arc=sin(enter*Math.PI);
    const phase=t*Math.PI/22;
    const aim=limit(Math.abs(s.orbit)+.15*cos(phase-.45)-.23*arc,.13,1.49);
    const rise=-.052+.092*sin(phase-.8)+.062*s.boost+.13*u-.10*arc;
    if(side!==previousSide || enter===0) {
      azimuth=aim;altitude=rise;
      previousSide=side;
    }
    if(follow) {desired=aim; pitch=rise;}
    azimuth+=(desired-azimuth)*smooth(follow?3.9:14);
    altitude+=(pitch-altitude)*smooth(follow?3.5:14);
    mix+=(Number(!follow)-mix)*smooth(5.9);
    scale+=(zoom-scale)*smooth(7);
    const angle=azimuth*flight+(form===2 ? .88:.49)*move;
    s.orbit=-side*angle;
    s.yaw=s.orbit+side*((.063-.126*s.turn+.026*cos(.47*t))*flight+.085*mix*(1-angle));
    s.elevation=altitude*flight-.028*move;
    s.bank=(s.bank*.53+side*(.048*arc-.019*sin(phase+.7)*enter))*(1-mix)*flight;
    // 镜头贴近正前方时，透视会让前端下沉。按俯仰和景深补偿，保留可见剑尖。
    const depth=cos(angle),sideView=sin(angle);
    const aimSlope=form===3 ? -.158:form===4 ? .108:form===6 ? -.028:form===1 ? -.021:.041;
    const slant=(aimSlope+.012*sin(3*phase)-.065*arc)*flight;
    const floor=(form===2 ? .024:.161);
    s.tilt=(slant*(.5+.5*sideView)+sin(s.orbit)*s.bank)-
      depth*(s.elevation+floor)*(.5+.5*enter)*flight;
    s.screenSlope=slant*(.5+.5*sideView);
    s.turn=cos(angle)**2;
    const push=1+(scale-1)*enter*flight;
    s.span*=push;
    s.distance=4950-460*s.boost-670*(push-1);
    s.raise=765*Math.max(0,1-1/push);
    const mid=tall ? .49:.566+Math.max(0,1.46-w/h)*.1;
    const flyby=.061*side*arc*(.2+cos(enter*2.65));
    s.x+=w*flight*(flyby+.011*side*sin(phase)*enter);
    s.x+=(w*mid-s.x)*mix*flight;
    s.y+=h*flight*(arc*.032+.008*sin(.68*t)*enter);
    // 跟拍时保留发冠和脚下剑光的安全边距，推近时以额顶为基准升高机位。
    const whole=s.span/Math.max(1,push);
    const top=whole*(.49+.068*Math.abs(s.elevation))+.03*h;
    const bottom=h*(tall ? .684:.93)-whole*.49;
    if(!tall) s.y+=(limit(s.y,top,Math.max(top,bottom))-s.y)*flight;
    s.y+=((tall ? .36:.496)*h-s.y)*mix*flight;
    s.pan=dragPan*mix*flight;
    s.heightOffset=dragHeight*mix*flight;
    s.magnify=scale;
  }
  button.addEventListener("click",automate);
  label();
  return {apply,reset,rotate,dolly,automate};
}
