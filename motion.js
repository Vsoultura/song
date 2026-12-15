"use strict";

// 镜头先掠过云层再退到人物前方。以人物全高为一个世界单位。
function flightShot(t,w,h) {
  const narrow=w<=h;
  const a=Math.min(1,Math.max(0,(t-.55)/3.5));
  const u=a*a*(3-2*a);
  // 摄影机向后跟进，短暂落后再逐渐追上她。速度差决定相对距离。
  const f=1.33;
  const lag=Math.pow(Math.sin(t*.263),4);
  const z=1.69+3.95*(1-u)**2+.205*lag-.049*Math.sin(t*.77);
  const bank=.022*Math.sin(.72*t)+.013*Math.sin(t*.51);
  const pitch=-.085+.236*u+.009*Math.sin(t*.49);
  const eye=.49-.232*u+.023*Math.sin(t*1.39)+.016*Math.cos(t*.89);
  const ground=.5+f*Math.tan(pitch);
  const project=y=>.5-f*Math.tan(Math.atan2(y-eye,z)-pitch);
  const top=project(1), base=project(0);
  const height=Math.min(h*(base-top),w*(narrow ? .818:.65)*(1.75/z));
  const x=w*((narrow ? .232:(w/h<1.25 ? .32:.354))+(narrow ? .151:.118)*(1-u)+
    (narrow ? .018:.043)*Math.sin(t*.467+.42)+.01*Math.sin(t*1.1));
  const y=h*((top+base)/2-(narrow ? .012:0));
  return {x,y,height,bank,ground,u,z};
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
    strand(666,411,922,25,.22,.6,1.1,1.4,"#c3d4ff",.48),
    strand(609,518,912,52,-.18,.78,1.2,2.4,"#e4f3ff",.46),
    strand(730,435,-548,15,.32,.65,1.4,3.1,"#bdd2f6",.36),
    strand(410,249,711,3,.15,.22,1.5,2.7,"#ce434d",.72)
  ];
  const hair=Array.from({length:9},(_,i)=>
    strand(583+i*2,159+i*7,487+i*14,.9+i*.19,.155+i*.008,.26,1.56,i*.106,i%3?"#252034":"#685675",.63));
  const cloth=strand(620,498,677,23,.26,.36,1,4.8,"#eaf6ff",.39);
  const cord=strand(707,646,672,3.3,.25,.22,1.05,2.7,"#ac323b",.74);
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
      ctx.strokeStyle="#fff5cd";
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
  lid(660,122.5,686,133,675,121,16,"#b99084");
  lid(705,138,725,140,714,131,15,"#ad877d");
}
