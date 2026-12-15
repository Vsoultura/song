"use strict";

// 开场与主页短暂重叠，剑光划开的空隙里直接显示正在飞行的场景。
(() => {
  const root=document.documentElement,gate=$("#gate");
  if(!root.classList.contains("opening")) {
    gate.remove();
    return;
  }
  const enter=$("#enter"),canvas=$("#starlight"),lake=$("#moonLake"),sword=$("#moonSword");
  const welcome=$("#welcome"),salute=welcome.querySelector(".salute");
  const brand=$("#homeTools h1"),broadcast=$("#broadcast"),tools=$("#homeTools");
  const art=paintMoonGate(canvas,lake,sword);
  const cadence=createCadence();
  const title=brand.cloneNode(true);
  title.removeAttribute("aria-label");
  welcome.append(title);
  const seal=title.querySelector(".song-seal");
  let w,h,to,from,frame,last=0,age=null,time=0,hover=0,near=false;
  let started=false,closed=false,painted=false,calm=false,tier;
  // 月湖完全覆盖画面时预备首页的静止首帧和文字排版。点击之前不启动飞行循环。
  broadcast.inert=tools.inert=true;
  function prime() {
    if(!closed && painted && age===null && !document.hidden) liveShow.start(true);
  }

  function measure() {
    to=brand.getBoundingClientRect();
    from={width:welcome.offsetWidth,height:welcome.offsetHeight};
  }
  function resize() {
    w=gate.clientWidth;
    h=gate.clientHeight;
    if(!w || !h) return;
    tier=cadence.tier;
    if(!enter.hidden) art?.resize(w,h,tier);
    if(started) measure();
    resume();
  }
  function open() {
    started=true;
    liveShow.start();
    measure();
  }
  function finish() {
    if(closed) return;
    closed=true;
    root.classList.remove("opening");
    broadcast.inert=tools.inert=false;
    if(root.classList.contains("home")) broadcast.focus({preventScroll:true});
    cancelAnimationFrame(frame);
    window.removeEventListener("resize",resize);
    window.removeEventListener("hashchange",checkRoute);
    document.removeEventListener("visibilitychange",resume);
    reducedMotion.removeEventListener("change",resume);
    art?.release();
    gate.remove();
  }
  function checkRoute() {
    if(!root.classList.contains("opening")) finish();
  }
  function transition() {
    const reveal=calm ? easeRange(age,0,.24):easeRange(age,1.05,1.7);
    const stamp=calm ? 1:easeRange(age,1.32,1.71);
    seal.style.opacity=stamp;
    seal.style.transform="scale("+(1+.43*(1-stamp)-.056*Math.sin(stamp*Math.PI))+")";
    const settle=calm ? 0:easeRange(age,2.29,3.11);
    const fade=calm ? easeRange(age,.91,1.28):settle;
    // 使用页眉真实尺寸作为终点，横竖屏切换后重新测量。
    const size=calm ? 1:.9+.1*reveal;
    const scale=size+(to.width/from.width-size)*settle;
    const x=w*.5+(to.left+to.width/2-w*.5)*settle;
    const y=h*.495+(to.top+to.height/2-h*.495)*settle-h*.075*Math.sin(Math.PI*settle);
    welcome.style.transform="translate3d("+(x-scale*from.width*.5)+"px,"+
      (y-scale*from.height*.5)+"px,0) scale("+scale+")";
    welcome.style.opacity=reveal*(calm ? 1-fade:1);
    salute.style.opacity=1-easeRange(calm ? fade:settle,0,.42);
    gate.style.backgroundColor="rgba(3,11,37,"+(.59*(1-fade))+")";
    if(calm || !painted) enter.style.opacity=1-easeRange(age,0,calm ? .28:.85);
    else if(age>=1.74 && !enter.hidden) {
      enter.hidden=true;
      art?.release();
    }
  }

  function step(now) {
    if(!root.classList.contains("opening")) return finish();
    if(!reducedMotion.matches && !cadence.tick(now)) {
      frame=requestAnimationFrame(step);
      return;
    }
    const dt=Math.min(90,Math.max(0,now-last))*.001;
    last=now;
    if(age!==null) {
      age+=dt;
      if(!started && (calm || age>=.28)) open();
      if(age>=(calm ? 1.28:3.11)) return finish();
    }
    if(!reducedMotion.matches) {
      time+=dt;
      hover+=(Number(near)-hover)*Math.min(1,dt*6);
    }
    if(art && !enter.hidden && (!calm || age===null)) {
      if(tier!==cadence.tier && age===null) {
        tier=cadence.tier;
        art.resize(w,h,tier);
      }
      if(art.draw(time,age||0,hover) && !painted) {
        painted=true;
        enter.classList.add("painted");
        if(window.requestIdleCallback) window.requestIdleCallback(prime,{timeout:500});
        else setTimeout(prime,100);
      }
    }
    if(started) transition();
    if(age!==null || !reducedMotion.matches) frame=requestAnimationFrame(step);
  }
  function resume() {
    cancelAnimationFrame(frame);
    if(closed || document.hidden) return;
    last=performance.now();
    cadence.reset();
    if(age!==null && reducedMotion.matches) calm=true;
    frame=requestAnimationFrame(step);
  }
  enter.addEventListener("click",()=>{
    if(age!==null) return;
    enter.disabled=true;
    age=0;
    calm=reducedMotion.matches || !art || !painted;
    resume();
  },{once:true});
  enter.addEventListener("pointermove",e=>{
    near=Math.hypot(e.clientX-w/2,e.clientY-h*.49)<Math.min(w,h)*.24;
  });
  enter.addEventListener("pointerleave",()=>{near=false;});
  lake.addEventListener("load",resume);
  sword.addEventListener("load",resume);
  window.addEventListener("resize",resize);
  window.addEventListener("hashchange",checkRoute);
  document.addEventListener("visibilitychange",resume);
  reducedMotion.addEventListener("change",resume);
  document.fonts.ready.then(()=>{if(started && !closed) measure();});
  resize();
})();
