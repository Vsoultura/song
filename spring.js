"use strict";

// 水面坐标原点在水滴落点。粒子、倒影与波峰共用落点和时间轴。
(() => {
  const root = document.documentElement;
  if (!root.classList.contains("opening")) return;
  const spring = $("#spring");
  const canvas = $("#pool");
  const ctx = canvas.getContext("2d");
  const drop = $("#drop");
  const dew = $(".dew");
  const welcome = $("#welcome");
  const tau = 2*Math.PI;
  const clamp = n => Math.min(1,Math.max(n,0));
  const random = Math.random;
  const motes = Array.from({length:175},()=>({
    x:random(), y:random(), size:random(), phase:random()*tau, speed:.3+random()
  }));
  const beads = Array.from({length:170},(_,i)=>({
    angle:tau*i/170, speed:.12+random()*.45, height:.28+random()*.45,
    delay:random()*.09, size:.55+random()**2*2.7
  }));
  let w,h,scale,reach,started,calm,landed=false,prepared=false,frameId;
  const scene = new Image();
  function resize() {
    w = spring.clientWidth;
    h = spring.clientHeight;
    scale = Math.min(1.8,Math.max(.65,Math.min(w,h)/800));
    reach = Math.min(w*.49,h*.43);
    const ratio = Math.min(devicePixelRatio || 1,2,Math.sqrt(2600000/(w*h)));
    canvas.width = Math.round(w*ratio);
    canvas.height = Math.round(h*ratio);
    ctx?.setTransform(ratio,0,0,ratio,ratio*w*.5,ratio*h*.6);
    scene.src = w<=h ? "assets/lake-tall.webp" : "assets/lake.webp";
    if (reducedMotion.matches && started==null && ctx) draw(0,-1);
  }

  function light(x,y,rx,ry,color,opacity) {
    if (opacity<=0 || rx<=0 || ry<=0) return;
    ctx.save();
    ctx.translate(x,y);
    ctx.scale(rx,ry);
    ctx.globalAlpha = clamp(opacity);
    const gradient = ctx.createRadialGradient(0,0,0,0,0,1);
    gradient.addColorStop(0,"#fff8e5");
    gradient.addColorStop(.18,color);
    gradient.addColorStop(1,color+"00");
    ctx.fillStyle=gradient;
    ctx.fillRect(-1,-1,2,2);
    ctx.restore();
  }

  // 每道波峰由宽光晕、亮边和断续的反光组成，远处的水纹更窄。
  function wave(t,r,alpha,index) {
    if (r<2 || alpha<.01) return;
    const ry = r*.196;
    const phase = index*2.4 + t*.8;
    const gradient = ctx.createLinearGradient(-r,0,r,0);
    gradient.addColorStop(0,"#619bff");
    gradient.addColorStop(.26,"#79fcff");
    gradient.addColorStop(.5,"#f4faff");
    gradient.addColorStop(.78,"#ffbbd4");
    gradient.addColorStop(1,"#789dff");
    ctx.strokeStyle = gradient;
    ctx.beginPath();
    for (let i=0; i<=176; i++) {
      const a = i*tau/176, z = Math.sin(a);
      const flicker = Math.sin(a*16+phase)*.9 + Math.sin(a*26-t)*.52;
      ctx.lineTo(Math.cos(a)*r,ry*z*(1+.16*z)+flicker*Math.min(1,r/120));
    }
    ctx.closePath();
    for (const [width,strength] of [[13,.08],[5,.22],[1.35,1]]) {
      ctx.lineWidth = Math.max(.65,width*scale);
      ctx.globalAlpha = clamp(strength*alpha);
      ctx.stroke();
    }
    for (let i=0; i<26; i++) {
      const a=i*tau/26+phase*.1, z=Math.sin(a);
      const x=r*Math.cos(a), y=ry*z*(1+.16*z);
      const b = .5+.5*Math.cos(i*27+t*2.7);
      ctx.beginPath();
      ctx.globalAlpha=clamp(b*alpha);
      ctx.ellipse(x,y+scale*(3*Math.cos(2*i+t)+2),scale*(1+5*b),scale*.84,0,0,tau);
      ctx.fillStyle="#e7ffff";
      ctx.fill();
      if (b>.86) light(x,y,16*scale,6*scale,"#74dbff",alpha*b);
    }
  }

  function splash(age) {
    const flash = Math.exp(-age*2.7);
    light(0,0,w*.66,scale*9,"#c3fcff",flash*.96);
    light(0,0,h*.45,h*.36,"#59a5ff",flash);
    for (let i=0;i<6;i++) {
      const p=clamp((age-i*.16)/2.5);
      wave(age,Math.hypot(w,h)*.83*(1-(1-p)**2),1.04*(1-p)**1.8,i);
    }
    // 抛物线水珠落回水面后只保留细小涟漪。
    for (const bead of beads) {
      const t = age-bead.delay;
      if (t<0) continue;
      const flight = bead.height/.78;
      const distance = Math.min(t,flight)*bead.speed*h;
      const x = distance*Math.cos(bead.angle), y = distance*.22*Math.sin(bead.angle);
      const size = scale*bead.size;
      if (t>flight) {
        const ring = (t-flight)/.48;
        if (ring>=1 || bead.size<2) continue;
        ctx.strokeStyle="#92dfff";
        ctx.lineWidth=1;
        ctx.globalAlpha=.57*(1-ring);
        ctx.beginPath();
        ctx.ellipse(x,y,ring*size*12,ring*size*2.4,0,0,tau);
        ctx.stroke();
        continue;
      }
      const top = y-h*t*(bead.height-.78*t);
      light(x,top,4*size,4*size,"#75c6ff",.56);
      ctx.globalAlpha=.92;
      ctx.fillStyle=bead.size>2.6?"#fff1ce":"#c7fbff";
      ctx.beginPath();
      ctx.ellipse(x,top,size*.74,size*(1.2+Math.abs(t*2-flight)),-Math.cos(bead.angle),0,tau);
      ctx.fill();
    }
  }

  function draw(t,age) {
    ctx.clearRect(-w*.5,-h*.6,w,h);
    ctx.globalCompositeOperation="lighter";
    const shimmer = .74+Math.cos(t*1.9)*.14;
    const strength = age<0 ? 1 : clamp(1-age/3);
    light(0,0,reach*1.27,reach*.23,"#278cff",.48*strength);
    light(0,0,reach*.69,scale*6,"#a3ffff",shimmer*strength);
    light(0,-h*.064,reach*.15,h*.139,"#5295ff",.34*strength);
    for (let i=0;i<4;i++){
      const p=((t*.2+i*.25)%1);
      wave(t,reach*(.061+p**.84),Math.sin(Math.PI*p)**.7*shimmer*strength,i);
    }
    for (const [i,m] of motes.entries()) {
      const pulse=.5+.5*Math.sin(m.phase+t*m.speed*2);
      const rise=(m.y+t*m.speed*.041)%1;
      const alpha=pulse*Math.sin(rise*Math.PI);
      const x=w*(m.x-.5)+20*Math.sin(m.phase+t*.75), y=h*(.4-rise);
      const radius=scale*(1.5+4*m.size);
      light(x,y,radius*1.7,radius*1.7,i%2?"#ffc68d":"#83caff",alpha*.79);
      if (alpha>.75 && i%3===0) {
        light(x,y,radius*.26,radius*2,"#f4ffff",alpha);
        light(x,y,radius*1.3,radius*.22,"#d3efff",alpha);
      }
      if (i<72) {
        // 细碎的纵向倒影随波纹摇曳。
        const dy = reach*.37*m.y;
        const dx = (m.x-.5)*reach*(.19+m.y*.38) + 5*Math.sin(dy*3+t);
        ctx.globalAlpha = pulse*.72*(1-m.y)*strength;
        ctx.fillStyle=i%3===1?"#ffd8c2":"#a3efff";
        ctx.fillRect(dx,dy,scale*(2+12*m.size),scale*1.2);
      }
    }
    if (age>=0) splash(age);
  }

  function release() {
    root.classList.remove("opening");
    $("#broadcast").inert=false;
    $("#homeTools").inert=false;
    if (root.classList.contains("home")) $("#broadcast").focus({preventScroll:true});
    window.removeEventListener("resize",resize);
    reducedMotion.removeEventListener("change",refresh);
    canvas.width = canvas.height = 0;
  }

  function frame(now) {
    if (!root.classList.contains("opening")) return release();
    if (started==null) {
      if (ctx) draw(reducedMotion.matches?0:now/1000,-1);
      if (!reducedMotion.matches) frameId=requestAnimationFrame(frame);
      return;
    }
    const elapsed = (now-started)/1000;
    const fall = calm ? 0 : .59;
    const age = elapsed-fall;
    if (age<0) {
      const p = clamp(elapsed/fall);
      dew.style.transform = `translateY(${p*p*h*.15}px) scale(${1-.66*p**3},${1+.2*p-.83*p**5})`;
      dew.style.opacity = clamp((1-p)*7);
    } else if (!landed) {
      landed = true;
      dew.style.opacity = 0;
    }
    if (!calm && ctx) draw(now/1000,age);
    if (age>=(calm?0:.24) && !welcome.textContent) welcome.textContent="欢迎你，央央大宝";
    const fade = clamp((age-(calm?1.35:2.12))/(calm ? .35 : 1.18));
    if (fade>0) {
      if (!prepared) {
        prepared=true;
        $("#broadcast").inert=true;
        $("#homeTools").inert=true;
        liveShow.start();
      }
      welcome.style.opacity=clamp(1-fade*3);
      if (!calm) {
        const r=Math.hypot(w*.5,h*.6)*fade**1.4;
        spring.style.maskImage = `radial-gradient(circle at 50% 60%,transparent ${r-90}px,#000 ${r+90}px)`;
      }
      spring.style.opacity = 1-fade**2;
      if (fade>=1) return release();
    }
    requestAnimationFrame(frame);
  }

  function refresh() {
    if (started!=null) return;
    cancelAnimationFrame(frameId);
    frameId=requestAnimationFrame(frame);
  }
  window.addEventListener("resize",resize);
  reducedMotion.addEventListener("change",refresh);
  resize();
  refresh();
  canvas.addEventListener("click",event=>{
    if (Math.abs(event.clientX-w*.5)<reach*.77 && Math.abs(event.clientY-h*.6)<reach*.2) drop.click();
  });
  drop.addEventListener("click",()=>{
    drop.disabled=true;
    drop.blur();
    dew.style.animation="none";
    started=performance.now();
    calm=reducedMotion.matches;
    cancelAnimationFrame(frameId);
    requestAnimationFrame(frame);
  },{once:true});
})();
