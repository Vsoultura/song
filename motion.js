"use strict";

function easeRange(value,lo=0,hi=1) {
  const n=Math.max(0,Math.min(1,(value-lo)/(hi-lo)));
  return n*n*(3-2*n);
}

const lap=60;

// 入场只飞近一次。此后的航线由侧前、迎面、横向伴飞三个机位平滑接续。
// span 是发冠到鞋底的目标像高，镜头和兜底绘制使用同一构图。
function flightShot(t,w,h,cast=0) {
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
  return {x,y,tall,span,enter,boost,turn,move,orbit,yaw,elevation,tilt,bank,lift};
}

function aimFlightCamera(camera,shot,frameHeight) {
  const {enter,move,orbit,elevation,bank,span}=shot;
  const distance=6500/(.12+.88*enter*(1-move)+.88*move);
  camera.fov=360/Math.PI*Math.atan(765.5*frameHeight/(distance*span));
  camera.updateProjectionMatrix();
  camera.position.set(distance*Math.sin(orbit),765+distance*elevation,distance*Math.cos(orbit));
  camera.lookAt(0,765,0);
  camera.rotateZ(bank);
}
