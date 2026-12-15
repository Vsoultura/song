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
    sky.src = "assets/vault.webp";
    fairy.addEventListener("load",()=>{
      figure=fairy;
      if (ctx) draw(0,true);
    },{once:true});
    fairy.src = "assets/glider.webp";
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
    tall=w/h<=.9 || (w<=h && w<=650);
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

  // 前侧跟拍时远云慢、近云快。近云压在剑下，脸和歌单留在清晰区。
  function clouds(t,front,shot) {
    if (!mist.naturalWidth) return;
    ctx.globalCompositeOperation="source-over";
    for (let i=front?6:0;i<(front?9:6);i++) {
      const p=fract(i*.381966+t/(front?6.4:18+i));
      const z=p/(1.75-.75*p);
      const x=w*((tall ? 1.32:.97)-z*(tall?2.1:1.67));
      const y=h*((tall ? .34:.5)+(front ? (tall ? .18:.32):i%3*.102)+
        z*(tall ? .08:.16)+.04*Math.cos(i*3.32)+shot.lift*(front ? -1:-.44));
      const width=Math.max(w,h)*(.36+z*(front ? 1.38:.85));
      ctx.globalAlpha=clamp(p*5)*clamp((1-p)*4)*(front ? .38:.37);
      ctx.drawImage(mist,x-width/2,y-width*.135,width,width*.27);
    }
  }

  function wind(t,front,shot) {
    const unit=Math.min(1.55,Math.max(.68,edge/800));
    ctx.globalCompositeOperation=front?"source-over":"lighter";
    for (let i=front?174:40;i<(front?204:174);i++) {
      const s=seeds[i];
      const p=fract(s.z+t*(.053+.21*s.b)*(front?1.32:1));
      const depth=.45+1.6*s.x;
      const x=w*((tall ? 1.14:.88)-p*(tall ? 1.32:1.06));
      const y=h*((s.y-.06)*(tall ? .69:1.14)+.083*p+.02*Math.sin(s.a+t*1.8));
      if (x< -30 || x>w+30 || y< -30 || y>h+30) continue;
      const quiet=tall ? y>h*.58 : x>w*.575;
      const a=clamp((1-p)*6)*clamp(p*6)*(quiet ? .14:1);
      if (!front) {
        const r=unit*(1+depth*4);
        glow(i%3 ? glints.ice:glints.gold,x,y,r,a*.85);
        if (s.b>.77) glow(glints.ice,x,y,r*4,a*.49,1.3*unit);
        continue;
      }
      const r=unit*depth*(1.7+3*s.y);
      const faceX=shot.x+shot.height*.185, faceY=shot.y-shot.height*.413;
      const away=Math.hypot(x-faceX,y-faceY)/shot.height;
      ctx.save();
      ctx.globalAlpha=a*.86*clamp((away-.064)*12);
      ctx.translate(x+unit*12*Math.sin(t+s.a),y);
      ctx.rotate(s.a+Math.sin(t+s.x*8)*1.6);
      ctx.scale(r,r*(.35+.5*Math.cos(t*2.1+s.a)));
      ctx.fillStyle=i%3?"#ffaac9":"#ffe6c0";
      ctx.beginPath();
      ctx.moveTo(-1,0);
      ctx.bezierCurveTo(-.5,-.14,.12,-1.21,1,-.36);
      ctx.quadraticCurveTo(.9,.67,-1,0);
      ctx.fill();
      ctx.restore();
    }
  }

  // 将局部 x 轴对齐剑身，尾流依次离开剑身、向后扩散。
  function wake(t) {
    ctx.save();
    ctx.translate(263,1005);
    ctx.rotate(.176);
    ctx.globalCompositeOperation="lighter";
    glow(glints.ice,491,3,951,.66,126);
    glow(glints.ice,-410,4,984,.75,72);
    for (let i=0;i<4;i++) {
      const phase=t*2.8+i*1.8;
      ctx.beginPath();
      for (let j=0;j<=32;j++) {
        const u=j/32;
        const y=u*(49*Math.sin(6*u-phase)+49*(i-1.3));
        ctx.lineTo(410-1680*u,y);
      }
      ctx.strokeStyle=i===2?"#f5faff":"#67dcff";
      ctx.lineWidth=i===1?5:1.7;
      ctx.globalAlpha=i===1 ? .78:.49;
      ctx.stroke();
    }
    for (let i=0;i<58;i++) {
      const s=seeds[i], u=fract(s.z+t*(.66+s.x*.5));
      const y=(s.y-.44)*(107+u*214)+Math.sin(s.a+t*3)*18*u;
      glow(i%5 ? glints.ice:glints.gold,888-1940*u,y,13+s.b*34,
        .93*Math.sin(u*Math.PI),2+7*s.b);
    }
    ctx.restore();
  }

  function rider(t,shot) {
    if (!figure) return;
    const {x,y,height,bank}=shot;
    const scale=height/1217;
    ctx.save();
    ctx.translate(x,y);
    ctx.rotate(bank);
    ctx.scale(scale,scale);
    ctx.translate(-646,-608.5);
    silks.update(t);
    wake(t);
    ctx.globalCompositeOperation="source-over";
    silks.behind(ctx);
    ctx.globalAlpha=1;
    ctx.drawImage(figure,0,0);
    silks.inFront(ctx);
    ctx.globalCompositeOperation="lighter";
    // 下虹膜反光，保留深色瞳孔和上睫毛。
    const light=.34+.1*Math.cos(t*1.8);
    glow(glints.ice,858,106,8,light,3.9);
    glow(glints.ice,885,116,6,light,3.6);
    ctx.globalCompositeOperation="source-over";
    ctx.globalAlpha=.9;
    ctx.fillStyle="#182b4d";
    ctx.beginPath();
    ctx.ellipse(857.5,103.8,1.85,2.54,.22,0,tau);
    ctx.moveTo(887.5,113.6);
    ctx.ellipse(886,113.6,1.48,2.05,.22,0,tau);
    ctx.fill();
    ctx.globalCompositeOperation="lighter";
    glow(glints.ice,855,103.6,2.6,.9);
    glow(glints.ice,884,113.2,2.2,.84);
    ctx.globalCompositeOperation="source-over";
    if (!reducedMotion.matches) blink(ctx,t);
    ctx.globalCompositeOperation="lighter";
    const u=fract(t*.49);
    glow(glints.ice,292+988*u,1032+158*u,134,.98*Math.sin(u*Math.PI),54);
    const flash=.66+.19*Math.cos(t*3.1);
    glow(glints.ice,1271,1183,93,flash);
    glow(glints.ice,1271,1183,155,flash,5);
    glow(glints.ice,1271,1183,5,flash,73);
    glow(glints.ice,264,1002,61,flash);
    glow(glints.gold,915,460,41,.3+.25*Math.cos(t*2.4));
    glow(glints.ice,775,50,34,.4+.29*Math.sin(t*1.8));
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
    const zoom=1.025+.065*(1-shot.u)+.015*Math.sin(t*.38);
    vista.style.transform="translate3d("+(-1.45*shot.drift)+"%,"+(-57*shot.lift)+"%,0) scale("+zoom+")";
    heavens(t);
    clouds(t,false,shot);
    wind(t,false,shot);
    rider(t,shot);
    clouds(t,true,shot);
    wind(t,true,shot);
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
