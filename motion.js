"use strict";

// 前侧跟拍。升降和转向略早于相机，剑、人物与拖尾使用同一套局部坐标。
function flightShot(t,w,h) {
  const tall=w/h<=.9 || (w<=h && w<=650);
  const low=!tall && h<=550;
  const a=Math.min(1,Math.max(0,(t-.22)/3.22));
  const u=a*a*(3-2*a);
  const turn=Math.sin(.47*t+.42);
  const drift=.67*turn+.33*Math.sin(.83*t);
  const lift=.018*Math.sin(1.19*t+.26)+.011*Math.sin(.68*t);
  const z=1+3.4*(1-u)**2+.044*Math.sin(t*.71)+.025*Math.cos(t*.27);
  const height=Math.min(h*(tall ? .435:low ? .664:.765),w*(tall ? .86:w/h<=1.2 ? .423:.457))/z;
  const x=w*((tall ? .50:w/h<=1.2 ? .263:.296)
    +(tall ? .025:.036)*drift-(tall ? .08:.09)*(1-u));
  const y=h*((tall ? .336:low ? .571:.538)+lift*(tall ? .58:1)-(tall ? .088:.26)*(1-u));
  const bank=.025*Math.cos(1.19*t)+.021*Math.sin(.57*t)-.048*(1-u);
  return {x,y,height,bank,drift,lift,u};
}

// 在人物局部坐标里求解发丝和纱带。每节保持定长，角速度受阵风、相邻节和阻尼影响。
// 用独立深度投影末端，经过拐点时能看到绸带侧面和翻转。
function createSilks() {
  const count=25;
  function strand(x,y,length,width,bend,depth,speed,phase,color,alpha) {
    return {x,y,length,width,bend,depth,speed,phase,color,alpha,
      angles:new Float32Array(count),velocity:new Float32Array(count),
      points:new Float32Array((count+1)*4)};
  }
  const streamers=[
    strand(788,213,903,19,.12,.39,1.35,1.25,"#ccefff",.52),
    strand(717,442,1065,34,.08,.63,1.17,2.75,"#e4f3ff",.44),
    strand(815,675,1260,49,.07,.38,.94,4.94,"#bfeaff",.4)
  ];
  const hair=Array.from({length:8},(_,i)=>
    strand(735+i*3,197+i*7,518+i*14,1.2+i*.16,.177+i*.012,.23,1.37,i*.095,
      i%3 ? "#20283e":"#cedfff",.57));
  const cloth=strand(670,438,827,21,.12,.4,1.04,4.82,"#eefcff",.37);
  const cord=strand(769,61,386,3,.19,.17,1.25,3.5,"#b2efff",.75);
  const all=[...streamers,...hair,cloth,cord];
  let previous=-1;

  function step(time,dt) {
    const gust=Math.cos(time*1.41)*.16+Math.sin(time*2.33)*.06;
    for (const s of all) {
      for (let i=0;i<count;i++) {
        const p=i/count;
        const wave=s.phase+time*s.speed*1.75-7.3*p;
        const target=s.bend+gust+(p*.54+.26)*(Math.sin(wave)+.47*Math.cos(wave*1.56));
        const angle=s.angles[i];
        const adjacent=i>0?s.angles[i-1]:target;
        const acceleration=95*(target-angle)+125*(adjacent-angle)-17*s.velocity[i];
        s.velocity[i]+=dt*acceleration;
        s.angles[i]+=dt*s.velocity[i];
      }
    }
  }

  function update(t) {
    const cold=previous<0 || t<previous || t-previous>.25;
    const elapsed=cold ? .62 : t-previous;
    const ticks=Math.ceil(elapsed*60);
    for (let i=0;i<ticks;i++) step(t-elapsed+(i+1)*elapsed/ticks,elapsed/ticks);
    previous=t;
    for (const s of all) {
      let x=0,y=0,z=0;
      for (let i=0;i<=count;i++) {
        const p=i/count;
        const angle=s.angles[Math.min(i,count-1)];
        const twist=s.phase+9*p-t*s.speed*2;
        const projection=1600/(1600+z);
        const width=s.width*(1-p**3)*(.17+.83*Math.cos(twist*.68))*projection;
        const j=i*4;
        s.points[j]=s.x+x*projection;
        s.points[j+1]=s.y+y*projection;
        s.points[j+2]=width*Math.sin(angle);
        s.points[j+3]=width*Math.cos(angle);
        const turn=s.depth*(.49+.33*Math.sin(twist));
        const ds=s.length/count*Math.cos(turn);
        x-=ds*Math.cos(angle);
        y+=Math.abs(ds)*Math.sin(angle);
        z+=Math.abs(s.length)/count*Math.sin(turn);
      }
    }
  }

  function strip(ctx,s) {
    ctx.beginPath();
    const q=s.points;
    for (let edge=1;edge>=-1;edge-=2) {
      for (let i=0;i<=count;i++) {
        const j=(edge===1?i:count-i)*4;
        ctx.lineTo(q[j]+edge*q[j+2],q[j+1]+edge*q[j+3]);
      }
    }
    ctx.closePath();
    ctx.globalAlpha=s.alpha;
    ctx.fillStyle=s.color;
    ctx.fill();
    if (s.width>8) {
      ctx.lineWidth=1.8;
      ctx.strokeStyle="#e1fbff";
      ctx.globalAlpha=.36;
      ctx.stroke();
    }
  }
  function behind(ctx) {
    for (const s of streamers) strip(ctx,s);
  }
  function inFront(ctx) {
    for (const s of hair) strip(ctx,s);
    strip(ctx,cloth);
    strip(ctx,cord);
  }
  return {update,behind,inFront};
}

// 眼睑闭合很快，睁开稍慢。用独立轮廓覆盖眼睛，保持原有脸型。
function blink(ctx,t) {
  const phase=t%23.7;
  const d=phase<10?phase-6.15:phase<17?phase-13.7:phase-19.56;
  if (d<0 || d>.225) return;
  const v=d<.077?d/.077:1-(d-.077)/.148;
  ctx.globalAlpha=1;
  ctx.lineWidth=1.55;
  ctx.strokeStyle="#432931";
  function lid(x1,y1,x2,y2,cx,cy,dy,color) {
    ctx.fillStyle=color;
    ctx.beginPath();
    ctx.moveTo(x1,y1);
    ctx.quadraticCurveTo(cx,cy-2,x2,y2);
    ctx.quadraticCurveTo(cx,cy+dy*v,x1,y1);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(x1,y1);
    ctx.quadraticCurveTo(cx,cy+dy*v,x2,y2);
    ctx.stroke();
  }
  lid(842,100,864.5,108,857,98,15,"#b39aa7");
  lid(880.5,113.5,892,115,886,108,14,"#b599a4");
}
