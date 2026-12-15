"use strict";

function easeRange(value,lo=0,hi=1) {
  const n=Math.max(0,Math.min(1,(value-lo)/(hi-lo)));
  return n*n*(3-2*n);
}

// 时间、画面位置、透视尺寸、侧倾。首尾在同一个远景衔接，平飞段比转弯段长。
const route = [
  [0,.19,.31,.21,-.06], [2.3,.29,.29,.39,-.1], [5.5,.36,.536,.98,0],
  [9.7,.39,.52,1,.015], [12.4,.54,.283,.49,-.155], [14,.681,.335,.477,.105],
  [16,.648,.492,.752,.19], [18.5,.478,.537,.626,.15], [19.55,.383,.518,.46,.045],
  [20.65,.42,.589,.49,.096], [22.5,.575,.674,.556,-.11], [24.55,.712,.647,.52,-.095],
  [26,.636,.612,.677,-.075], [29.4,.484,.543,1.034,.017],
  [34,.462,.534,1.016,-.015], [40,.448,.527,1.031,.023], [44,.459,.538,.998,.01],
  [45.5,.456,.55,.962,-.05],[48,.286,.487,.65,.098],[50,.157,.37,.31,.12],
  [51,.153,.343,.249,.1],[52,.19,.31,.21,-.06]
];
const lap=route[route.length-1][0];
function routePoint(t) {
  const i=Math.max(1,route.findIndex(p=>p[0]>t));
  const p=route[i-1], q=route[i], prev=route[i-2] || p, next=route[i+1] || q;
  const dt=q[0]-p[0], u=(t-p[0])/dt, v=1-u;
  const key=j=>p[j]+(q[j]-p[j])*u*u*(3-2*u)
    +u*v*dt*(v*(q[j]-prev[j])/(q[0]-prev[0])-u*(next[j]-p[j])/(next[0]-p[0]));
  return {x:key(1),y:key(2),size:key(3),bank:key(4)};
}
function flightShot(t,w,h) {
  const tall=w/h<=.9 || (w<=h && w<=650);
  const low=!tall && h<=550;
  const beat=Math.max(0,t)%lap, path=routePoint(beat);
  const rear=beat>=14 && beat<19.55 || beat>=45.5 && beat<51;
  const forward=beat>=24.55 && beat<45.5;
  const dir=rear || forward ? -1:1;
  const corner=Math.min(Math.abs(beat-14),Math.abs(beat-19.55),Math.abs(beat-24.55),
    Math.abs(beat-45.5),Math.abs(beat-51));
  const cut=1-easeRange(corner,.016,.41);
  const boost=Math.max(1-easeRange(corner,.1,2.65),
    easeRange(beat,9.75,12.45)*(1-easeRange(beat,14,16.35)));
  const drift=.67*Math.sin(.47*t+.42)+.33*Math.sin(.83*t);
  const lift=.015*Math.sin(1.19*t+.26)+.01*Math.sin(.68*t);
  const height=Math.min(h*(tall ? .449:low ? .653:.758),w*(tall ? .79:w/h<=1.2 ? .397:.454))*path.size;
  const left=!tall && ((beat>=12 && beat<17.96) || (beat>=22 && beat<27.6));
  const x=w*(tall ? .5+(path.x-.45)*.29 : path.x-(low || w/h<=1.5 ? (left ? -.031:.036) : 0));
  const y=h*((tall ? .35+(path.y-.54)*.51:Math.max(low ? .375:.248,path.y)+(low ? .052:0))+lift);
  const bank=path.bank+.021*Math.cos(1.19*t)+.016*Math.sin(.57*t);
  return {x:x+w*.014*drift,y,height,bank,drift,lift,boost,cut,dir,left,beat,
    pose:forward?"approach":rear?"reverse":"glider"};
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
function blink(ctx,t,pose) {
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
  if (pose==="reverse") {
    lid(336,126,346,126,341,121,10,"#bba1ab");
    lid(359,126,379,119,367,115,14,"#b398a3");
    return;
  }
  if (pose==="approach") {
    lid(424,129,451,135,438,126,15,"#ba9eaa");
    lid(470,131,497,124,485,120,19,"#ba9eaa");
    return;
  }
  if (pose==="caster") {
    lid(477,152,506,162,495,150,19,"#bb9eaa");
    lid(532,162,560,152,546,150,19,"#bb9eaa");
    return;
  }
  lid(842,100,864.5,108,857,98,15,"#b39aa7");
  lid(880.5,113.5,892,115,886,108,14,"#b599a4");
}
