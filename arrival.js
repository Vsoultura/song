"use strict";

// 开场只运行一次，云海中心的星芒就是透视消失点。动画结束后卸载整层。
(() => {
  const root=document.documentElement;
  const gate=$("#gate");
  if (!root.classList.contains("opening")) {
    gate.remove();
    return;
  }
  const enter=$("#enter");
  const canvas=$("#starlight");
  const heavens=$(".heavens");
  const welcome=$("#welcome");
  const ctx=canvas.getContext("2d");
  const tau=Math.PI*2;
  const clamp=n=>Math.max(0,Math.min(1,n));
  const ease=n=>1-(1-clamp(n))**3;
  const sparks=Array.from({length:340},(_,i)=>{
    const a=Math.random()*tau;
    return {a,x:Math.cos(a),y:Math.sin(a),phase:Math.random(),speed:.7+.9*Math.random(),
      color:[glints.gold,glints.pink,glints.ice,glints.gold][i%4]};
  });
  let w,h,radius,edge,frame,last=0,age=null,prepared=false,calm=false;
  let pointed=false;
  function resize() {
    w=gate.clientWidth;
    h=gate.clientHeight;
    edge=Math.min(w,h);
    radius=Math.hypot(w*.5,h*.524);
    const ratio=Math.min(devicePixelRatio||1,1.65,Math.sqrt(1900000/(w*h)));
    canvas.width=Math.round(w*ratio);
    canvas.height=Math.round(h*ratio);
    ctx?.setTransform(ratio,0,0,ratio,w*.5*ratio,h*.5239*ratio);
  }

  function glow(image,x,y,rx,ry,a) {
    ctx.globalAlpha=clamp(a);
    ctx.drawImage(image,x-rx,y-ry,rx*2,ry*2);
  }

  // 两簇金线贴着云脊流向星门，点击后收紧，再顺视线向外展开。
  function currents(t,pull) {
    for (const side of [-1,1]) {
      const length=radius*(1-.47*pull);
      const grad=ctx.createLinearGradient(0,0,length*side,0);
      grad.addColorStop(0,"#fff5c9");
      grad.addColorStop(.38,"#ffc78087");
      grad.addColorStop(.83,"#ffbc912d");
      grad.addColorStop(1,"#db9aff00");
      ctx.strokeStyle=grad;
      for (let pass=0;pass<6;pass++) {
        ctx.beginPath();
        for (let i=0;i<=80;i++) {
          const u=i/80;
          const bend=Math.sin(u*9-t*.96+pass*.24+side);
          const x=u*length*(1+.155*bend);
          const y=-h*u*(.46+.29*bend+.11*Math.sin(16*u+t+pass*.36));
          ctx.lineTo(x*side,y);
          if ((i+pass*5)%13===0) {
            const size=1.5+Math.sin(i*33+t*3);
            glow(glints.gold,x*side,y,size*3,size*2,.59*(1-u));
          }
        }
        ctx.globalAlpha=.58-.066*pass;
        ctx.lineWidth=pass===0?1.4:.72;
        ctx.stroke();
      }
    }
  }

  function stars(t,elapsed) {
    const pull=clamp(elapsed/.32);
    const burst=clamp((elapsed-.31)/1.02);
    const flare=Math.sin(Math.PI*burst)**2;
    ctx.clearRect(-w*.5,-h*.5239,w,h);
    ctx.globalCompositeOperation="lighter";
    if (burst<.36) currents(t,pull);
    for (let i=0;i<sparks.length;i++) {
      const s=sparks[i];
      const k=1-((s.phase+t*.12*s.speed)%1);
      const d=radius*(k**1.7*(1-pull*.97)+burst*burst*s.speed*2.6);
      if (d>radius*1.3) continue;
      const alpha=clamp(k*4)*clamp((1-k)*5);
      const x=s.x*d, y=s.y*d;
      const size=(.5+s.speed*k*3+flare*6)*Math.min(1.7,edge/655);
      if (burst>0 && burst<.94) {
        const len=d*(.14+.35*s.phase)*flare;
        ctx.strokeStyle=i%4===2?"#b3eeff":i%4===1?"#ffa78f":"#fff3c4";
        ctx.lineWidth=.45+1.35*s.phase;
        ctx.globalAlpha=clamp(.82*alpha*flare);
        ctx.beginPath();
        ctx.moveTo(x-s.x*len,y-s.y*len);
        ctx.lineTo(x,y);
        ctx.stroke();
      }
      glow(s.color,x,y,size*1.6,size*1.6,alpha);
    }
    const pulse=(1+.21*Math.cos(t*2.67))*(pointed?1.38:1);
    const power=edge*pulse*(.12+.085*pull);
    const strength=clamp(1-burst*1.7);
    glow(glints.gold,0,0,power*1.75,power*1.75,strength*.93);
    glow(glints.gold,0,0,power*3,4+pull*7,strength);
    glow(glints.gold,0,0,4+pull*7,power*2.3,strength);
    if (burst>0) {
      const blaze=Math.sin(Math.PI*clamp(burst*1.72));
      glow(glints.gold,0,0,radius*2.6*blaze,radius*2.6*blaze,blaze*.94);
      glow(glints.pink,0,0,radius*2,radius*blaze,.53*blaze);
      glow(glints.gold,0,0,w,h*.15,blaze);
    }
    ctx.globalAlpha=1;
  }

  function prepare() {
    prepared=true;
    $("#broadcast").inert=true;
    $("#homeTools").inert=true;
    liveShow.start();
  }
  function finish() {
    root.classList.remove("opening");
    $("#broadcast").inert=false;
    $("#homeTools").inert=false;
    if (root.classList.contains("home")) $("#broadcast").focus({preventScroll:true});
    window.removeEventListener("resize",resize);
    document.removeEventListener("visibilitychange",resume);
    window.removeEventListener("hashchange",checkRoute);
    reducedMotion.removeEventListener("change",resume);
    cancelAnimationFrame(frame);
    canvas.width=canvas.height=0;
    gate.remove();
  }
  function checkRoute() {
    if (!root.classList.contains("opening")) finish();
  }
  function step(now) {
    if (!root.classList.contains("opening")) return finish();
    if (age===null) {
      if (reducedMotion.matches) return;
      if (now-last>=32) {
        last=now;
        if (ctx) stars(now*.001,0);
        heavens.style.transform=`scale(${1.027+.024*Math.sin(now*.00057)})`;
      }
    } else {
      age+=Math.min(100,Math.max(0,now-last))*.001;
      last=now;
      const start=calm?0:.32;
      const end=calm?1.65:2.8;
      if (!prepared && age>=start) prepare();
      if (age>=end) return finish();
      if (!calm && age<1.37) {
        const pass=clamp((age-.31)/.89);
        heavens.style.transform=`scale(${1+.038*(1-clamp(age/.31))+pass*pass*1.85})`;
        heavens.style.opacity=1-ease((pass-.25)/.67);
        if (ctx) stars(now*.001,age);
      }
      const reveal=calm?1:clamp((age-.72)/.67);
      const fade=clamp((end-age)/(calm ? .28:.62));
      enter.style.opacity=1-reveal;
      gate.style.backgroundColor=`rgba(5,9,35,${.69*reveal*fade})`;
      if (reveal>0) {
        if (!welcome.textContent) welcome.textContent="欢迎你，央央大宝";
        welcome.style.opacity=fade*ease(reveal);
        if (!calm) welcome.style.transform=`scale(${.72+.28*ease(reveal)+.105*(1-fade)})`;
      }
    }
    frame=requestAnimationFrame(step);
  }
  function resume() {
    cancelAnimationFrame(frame);
    last=performance.now();
    if (!document.hidden) frame=requestAnimationFrame(step);
  }
  enter.addEventListener("click",()=>{
    enter.disabled=true;
    calm=reducedMotion.matches;
    age=0;
    resume();
  },{once:true});
  enter.addEventListener("pointermove",e=>{
    pointed=Math.hypot(e.clientX-w*.5,e.clientY-h*.5239)<edge*.17;
  });
  window.addEventListener("resize",resize);
  window.addEventListener("hashchange",checkRoute);
  document.addEventListener("visibilitychange",resume);
  reducedMotion.addEventListener("change",resume);
  resize();
  resume();
})();
