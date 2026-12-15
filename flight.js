"use strict";

// 光晕只画一次，星点、萤火、剑光与开场共用小纹理。
function haloSprite(color) {
  const tile = document.createElement("canvas");
  tile.width = tile.height = 96;
  const brush = tile.getContext("2d");
  if (!brush) return tile;
  const stops = brush.createRadialGradient(48,48,0,48,48,48);
  stops.addColorStop(0,"#fffdf6");
  stops.addColorStop(.09,color+"ed");
  stops.addColorStop(.25,color+"72");
  stops.addColorStop(.56,color+"21");
  stops.addColorStop(1,color+"00");
  brush.fillStyle = stops;
  brush.fillRect(0,0,96,96);
  return tile;
}

const glints = {
  gold:haloSprite("#ffc378"), ice:haloSprite("#75e6ff"), pink:haloSprite("#ff8ca9")
};

// 从远处朝镜头飞行。每一层的投影大小和速度来自同一个景深参数。
function createFlight(canvas) {
  const vista = $(".live-art");
  const silks=createSilks();
  const fairy = new Image();
  const mist = new Image();
  const sky = new Image();
  let ctx, w, h, edge, tall, figure, last = -Infinity, clock = 0, density = 1;
  let limit = 1000/30, count = 0, sampleStart = 0;
  const tau = Math.PI*2;
  const fract = n => n-Math.floor(n);
  const clamp = n => Math.max(0,Math.min(1,n));
  const seeds = Array.from({length:204},()=>({
    x:Math.random(),y:Math.random(),z:Math.random(),a:tau*Math.random(),b:Math.random()
  }));

  function preload() {
    if (fairy.src) return;
    mist.src = "assets/clouds.webp";
    sky.src = "assets/realm.webp";
    fairy.addEventListener("load",()=>{
      figure=fairy;
      if (ctx) draw(0,true);
    },{once:true});
    fairy.src = "assets/fairy.webp";
  }

  function sizeBuffer() {
    const ratio = Math.min(devicePixelRatio || 1,2,Math.sqrt(2250000/(w*h)))*density;
    const pw=Math.max(1,Math.floor(w*ratio)), ph=Math.max(1,Math.floor(h*ratio));
    if (canvas.width!==pw) canvas.width=pw;
    if (canvas.height!==ph) canvas.height=ph;
    ctx.setTransform(pw/w,0,0,ph/h,0,0);
  }
  function resize() {
    preload();
    w=canvas.clientWidth;
    h=canvas.clientHeight;
    edge=Math.min(w,h);
    if (!edge) return;
    tall=w<=h;
    ctx=canvas.getContext("2d");
    if (!ctx) return;
    sizeBuffer();
    last=-Infinity;
    count=sampleStart=0;
    draw(0,true);
  }
  function glow(sprite,x,y,r,alpha,ry=r) {
    ctx.globalAlpha=clamp(alpha);
    ctx.drawImage(sprite,x-r,y-ry,r*2,ry*2);
  }

  function heavens(t) {
    ctx.globalCompositeOperation="lighter";
    for (let i=0;i<100;i++) {
      const s=seeds[i];
      const opacity = (.5+.5*Math.cos(t*(1+s.b*2)+s.a))**3;
      const r = (2+11*s.z*s.z)*Math.min(edge/640,1.5);
      if (opacity<.035) continue;
      const x=w*s.x, y=h*s.y*.66;
      if (x<w*.47 && x>w*(tall ? 0 : .205) && y<h*.42) continue;
      glow(s.z>.5?glints.gold:glints.ice,x,y,r,opacity*.8);
      if (s.z>.82) {
        glow(glints.ice,x,y,1.4,opacity,r*1.42);
        glow(glints.gold,x,y,r,opacity,1);
      }
    }
    for (let i=0;i<3;i++) {
      const p=fract((t-i*1.49)/14)*8;
      if (p>=1) continue;
      const x=w*(.75+.073*i-.51*p), y=h*(.41*p-.06);
      const tail=ctx.createLinearGradient(x,y,x+w*.12,y-h*.097);
      tail.addColorStop(0,"#ffeed7");
      tail.addColorStop(1,"#ffbbde00");
      ctx.globalAlpha=Math.sin(p*Math.PI);
      ctx.strokeStyle=tail;
      ctx.lineWidth=1.28;
      ctx.beginPath();
      ctx.moveTo(x,y);
      ctx.lineTo(x+w*.12,y-h*.097);
      ctx.stroke();
      glow(glints.gold,x,y,edge*.024,ctx.globalAlpha);
    }
  }

  // 远云从消失点向两侧散开，近云依次越过镜头下方。
  function clouds(t,front,shot) {
    if (!mist.naturalWidth) return;
    ctx.globalCompositeOperation="source-over";
    for (let i=front?6:0;i<(front?9:6);i++) {
      const side=i%2 ? 1 : -1;
      const p=fract(i*.381966+t/(front?8.6:22+i));
      const z=p/(2.35-1.35*p);
      const x=w*((tall ? .31:.36)+side*(.06+z*(front ? .93:.72)));
      const y=h*(shot.ground-.18+(front ? .13:0)+z*(front ? .53:.41)+.038*(i%3));
      const width=Math.max(w,h)*(.24+z*(front?1.5:.83));
      ctx.globalAlpha=clamp(p*6)*clamp((1-p)*5)*(front ? .32:.36);
      ctx.drawImage(mist,x-width/2,y-width*.135,width,width*.27);
    }
  }

  function wind(t,front) {
    const unit=Math.min(1.55,Math.max(.68,edge/800));
    ctx.globalCompositeOperation=front?"source-over":"lighter";
    for (let i=front?174:40;i<(front?204:174);i++) {
      const s=seeds[i];
      const p=fract(s.z+t*(.064+.16*s.b));
      const depth=1/(1.12-.97*p);
      const x=w*((tall ? .27:.35)+Math.cos(s.a)*depth*(.086+s.x*.09));
      const y=h*(.48+Math.sin(s.a)*depth*(.085+s.y*.14));
      if (x< -30 || x>w || y< -30 || y>h+30) continue;
      const quiet=x>w*.62 || (!front && y<h*.43 && x<w*.49);
      const a=clamp((1-p)*6)*clamp(p*6)*(quiet ? .18:1);
      if (!front) {
        glow(i%2 ? glints.gold:glints.ice,x,y,unit*(1+depth*3.6),a*.84);
        continue;
      }
      const r=unit*depth*(1.5+2.7*s.y);
      ctx.save();
      ctx.globalAlpha=a*.85;
      ctx.translate(x+unit*18*Math.sin(t+s.a),y);
      ctx.rotate(s.a+Math.sin(t+s.x*8)*1.6);
      ctx.scale(r,r*(.35+.5*Math.cos(t*2.1+s.a)));
      ctx.fillStyle=i%3?"#ffb3c0":"#ffe6c0";
      ctx.beginPath();
      ctx.moveTo(-1,0);
      ctx.bezierCurveTo(-.5,-.14,.12,-1.21,1,-.36);
      ctx.quadraticCurveTo(.9,.67,-1,0);
      ctx.fill();
      ctx.restore();
    }
  }

  // 剑光的起点与人物共用同一套投影，末端的气流向远方收束。
  function wake(t) {
    ctx.globalCompositeOperation="lighter";
    for (let i=0;i<5;i++) {
      const color=i%2?glints.gold:glints.ice;
      const phase=2.1*t+i*1.4;
      ctx.beginPath();
      for (let j=0;j<=38;j++) {
        const u=j/38;
        ctx.lineTo(305-1300*u,1210-328*u+u*(58*Math.sin(7*u-phase)+22*(i-2)));
      }
      ctx.strokeStyle=i%2?"#ffd4aa":"#79deff";
      ctx.lineWidth=i?2:5;
      ctx.globalAlpha=i ? .43:.67;
      ctx.stroke();
      for (let n=0;n<12;n++) {
        const u=fract(t*.65+n*.083+i*.12);
        const y=1210-328*u+u*(58*Math.sin(7*u-phase)+22*(i-2));
        glow(color,305-1300*u,y,11+(n%4)*8,.83*(1-u));
      }
    }
    glow(glints.ice,516,1250,690,.58,122);
  }

  function rider(t,shot) {
    if (!figure) return;
    const {x,y,height,bank}=shot;
    const scale=height/1402;
    ctx.save();
    ctx.translate(x,y);
    ctx.rotate(bank);
    ctx.scale(scale,scale);
    ctx.translate(-616,-701);
    silks.update(t);
    wake(t);
    ctx.globalCompositeOperation="source-over";
    silks.behind(ctx);
    ctx.globalAlpha=1;
    ctx.drawImage(figure,0,0);
    silks.inFront(ctx);
    if (!reducedMotion.matches) blink(ctx,t);
    ctx.globalCompositeOperation="lighter";
    const u=fract(t*.6);
    glow(glints.ice,264+802*u,1210+170*u,122,.89*Math.sin(u*Math.PI),56);
    glow(glints.ice,1080,1391,92,.85);
    glow(glints.ice,1080,1391,184,.78,5);
    glow(glints.ice,1080,1391,5,.88,90);
    glow(glints.gold,747,510,47,.25+.28*Math.cos(t*2.4));
    glow(glints.ice,643,37,22,.31+.24*Math.sin(t*1.8));
    ctx.restore();
  }

  function draw(now,force=false) {
    if (!ctx || (!force && (reducedMotion.matches || now-last<limit-1))) return;
    if (!force) {
      if (Number.isFinite(last)) clock+=Math.min(90,now-last)*.001;
      last=now;
      // 每五秒统计一次实际帧率，渲染吃紧时降档。只保留计数，不存帧历史。
      if (!sampleStart) sampleStart=now;
      count++;
      if (now-sampleStart>5000) {
        if (count*1000/(now-sampleStart)<21 && density===1) {
          density=.76;
          limit=1000/20;
          sizeBuffer();
        }
        sampleStart=now;
        count=0;
      }
    }
    const t=reducedMotion.matches ? 5 : clock;
    ctx.clearRect(0,0,w,h);
    const shot=flightShot(t,w,h);
    const pitch=(shot.ground-.68)*.52;
    const zoom=1.04+Math.abs(pitch)*2+.014*Math.sin(t*.38);
    vista.style.transform="translate3d("+(-.96*Math.sin(t*.47))+"%,"+(pitch*100)+"%,0) scale("+zoom+")";
    heavens(t);
    clouds(t,false,shot);
    wind(t,false);
    rider(t,shot);
    clouds(t,true,shot);
    wind(t,true);
  }

  function idle() {
    // 弹窗打开时暂停采样，避免把等待时间当成渲染缓慢。
    sampleStart=count=0;
    last=-Infinity;
  }

  function release() {
    ctx=null;
    canvas.width=canvas.height=0;
    vista.style.removeProperty("transform");
  }
  function enter(animated) {
    clock=animated ? 0 : 4.5;
    resize();
  }
  return {preload,enter,draw,resize,release,idle};
}
