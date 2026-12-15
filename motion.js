"use strict";

function easeRange(value,lo=0,hi=1) {
  const n=Math.max(0,Math.min(1,(value-lo)/(hi-lo)));
  return n*n*(3-2*n);
}

const lap=60;

// 连续前弧跟拍。先看到飞行方向，随后头、肩、相机依次转过弯心。
// 角度随时间连续，角色保持在构图中心，前进速度交给纵深和近景表现。
function flightShot(t,w,h,cast=0) {
  const tall=w/h<=.9 || (w<=h && w<=650);
  const low=!tall && h<=550;
  const f=Math.max(0,t);
  const enter=easeRange(f,0,5.65);
  const turn=s=>Math.tanh(1.65*Math.cos((s-5)*Math.PI*2/lap))/.929;
  const yaw=turn(f);
  const boost=.066+.875*(1-yaw*yaw);
  const roll=.054*Math.sin((f-5)*Math.PI*2/lap);
  const drift=Math.sin(.316*f);
  const lift=.012*Math.sin(f*.816+.26)+.008*Math.cos(.56*f);
  const move=easeRange(cast,.04,.93);
  const sway=(1-.92*move)*enter;
  const orbit=(-1.055*yaw+.047*drift)*(1-move)-.393*yaw*move;
  const look=easeRange(cast,0,.55);
  const gaze=(-.562*turn(f+1.3)+.049*Math.sin(f*.607))*(1-look)-.23*yaw*look;
  const chest=(-.19*turn(f+.91)+.054*Math.sin(f*.446))*(1-move)-.1*yaw*move;
  // 从斜侧方带入近景，镜头经过正面后拉回，沿飞行时钟播放。
  const phase=f%lap;
  const close=(tall ? .7 : .82)*easeRange(phase,10.7,18.2)*(1-easeRange(phase,21,28.2))*(1-move);
  const horizon=low ? .53:.498;
  const x=w*((tall ? .514:.545)+.012*drift*sway-.168*(1-enter));
  const y=h*((tall ? .37:horizon)+lift*sway-(tall ? .096:.203)*(1-enter));
  const elevation=.064+.055*Math.cos(.211*f)*sway+.03*(1-yaw*yaw);
  return {x:x*(1-move)+.50*w*move,y:y*(1-move)+h*(tall ? .245:.465)*move,
    enter,close,boost:boost*(1-move),lean:roll*sway,gaze,chest,orbit,drift,lift,move,
    elevation,tilt:-.128*Math.cos(orbit)**2-.44*elevation,
    zoom:1+.03*Math.cos(f*.57)*sway-.042*boost,bank:.018*Math.sin(.319*f)*sway};
}
