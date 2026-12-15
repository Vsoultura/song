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
  const costume=createCostume(), spell=createSpell();
  const root=document.documentElement;
  const castKey=$("#castKey");
  const figures={glider:new Image(),reverse:new Image(),approach:new Image(),caster:new Image()};
  const score=$(".live-score");
  const trail=new Float32Array(92*3);
  const points=trail.length/3;
  let head=0, used=0;
  let time=0,breeze=0,windTime=0,strength=0,casting=false,autoTime=0,due=33;
  let lastWheel=-Infinity;
  const mist = new Image();
  const sky = new Image();
  let ctx, w, h, edge, tall, last = -Infinity, clock = 0, density = 1;
  let limit = 1000/30, count = 0, sampleStart = 0;
  const tau = Math.PI*2;
  const fract = n => n-Math.floor(n);
  const clamp = n => Math.max(0,Math.min(1,n));
  const seeds = Array.from({length:204},()=>({
    x:Math.random(),y:Math.random(),z:Math.random(),a:tau*Math.random(),b:Math.random()
  }));

  function preload() {
    if (figures.glider.src) return;
    mist.src = "assets/clouds.webp";
    sky.src = "assets/vault.webp";
    for (const [name,img] of Object.entries(figures)) {
      img.addEventListener("load",()=>{ if (ctx) draw(0,true); },{once:true});
      img.src="assets/"+name+".webp";
    }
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
    used=0;
    if(casting) spell.update(0,tall);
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
      const start=(tall ? 1.32:.97)-z*(tall?2.1:1.67);
      const x=w*start;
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
      const start=(tall ? 1.14:.88)-p*(tall ? 1.32:1.06);
      const x=w*start;
      const y=h*((s.y-.06)*(tall ? .69:1.14)+.083*p+.02*Math.sin(s.a+t*1.8));
      if (x< -30 || x>w+30 || y< -30 || y>h+30) continue;
      const quiet=tall ? y>h*.58 : (shot.left ? x<w*.37 : x>w*.62);
      const a=clamp((1-p)*6)*clamp(p*6)*(quiet ? .14:1);
      if (!front) {
        const r=unit*(1+depth*4);
        glow(i%3 ? glints.ice:glints.gold,x,y,r,a*.85);
        if (s.b>.77) glow(glints.ice,x,y,r*(4+shot.boost*19),a*(.49+.4*shot.boost),1.3*unit);
        continue;
      }
      const r=unit*depth*(1.7+3*s.y);
      const faceX=shot.x+shot.height*(shot.pose==="approach"?-.04:.185*shot.dir), faceY=shot.y-shot.height*.413;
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
  function wake(t,boost) {
    ctx.save();
    ctx.translate(263,1005);
    ctx.rotate(.176);
    ctx.scale(1+.37*boost,1+.42*boost);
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

  // 回看最近数秒的路径，剑尾光带贴着飞过的位置渐隐。环形数组不随直播时长增长。
  function pathLight(t,shot) {
    if (reducedMotion.matches) return;
    const {x,y,height,pose,bank}=shot;
    const a=pose==="glider" ? -.315:pose==="reverse" ? .187:.04;
    const b=pose==="glider" ? .325:pose==="reverse" ? .362:.267;
    const px=x+height*(a*Math.cos(bank)-b*Math.sin(bank));
    const py=y+height*(a*Math.sin(bank)+b*Math.cos(bank));
    const prev=(head+points-1)%points*3;
    if (used && Math.hypot(trail[prev]-px,trail[prev+1]-py)>edge*.14) used=0;
    if (!used || t-trail[prev+2]>.039) {
      trail[head*3]=px; trail[head*3+1]=py; trail[head*3+2]=t;
      head=(head+1)%points;
      used=Math.min(points,used+1);
    }
    ctx.save();
    ctx.globalCompositeOperation="lighter";
    ctx.lineCap="round";
    let oldX=px, oldY=py;
    const trailPower=.16+.84*shot.boost;
    for (let j=0;j<used;j++) {
      const i=(head-1-j+points)%points*3;
      const d=t-trail[i+2];
      if (d>3.25) break;
      const rx=trail[i], ry=trail[i+1]+Math.sin(t*3-d*4)*edge*d*.0026;
      const k=(1-d/3.25)*trailPower;
      ctx.globalAlpha=.52*k;
      ctx.beginPath();
      ctx.moveTo(oldX,oldY); ctx.lineTo(rx,ry);
      ctx.lineWidth=.005*edge*k;
      ctx.strokeStyle="#b9faff";
      ctx.stroke();
      ctx.lineWidth=.023*edge*k;
      ctx.strokeStyle="#3aabff44";
      ctx.stroke();
      if (j%3===1) glow(glints.ice,rx,ry,edge*.035*k,.27*k);
      oldX=rx; oldY=ry;
    }
    ctx.restore();
  }

  function eyeShine(t) {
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
  }

  function rider(t,shot,magic) {
    const castingPose=magic>=.42;
    const pose=castingPose && figures.caster.naturalWidth ? "caster":
      figures[shot.pose].naturalWidth ? shot.pose:"glider";
    const figure=figures[pose];
    if (!figure.naturalWidth) return;
    const castingHeight=Math.min(h*(tall ? .475:.872),w*(tall ? .89:.676));
    const mix=easeRange(magic,0,.93);
    const x=shot.x*(1-mix)+w*.5*mix;
    const y=shot.y*(1-mix)+h*((tall ? .281:.493)+.009*Math.sin(t*1.43))*mix;
    const height=shot.height*(1-mix)+castingHeight*mix;
    const scale=height/figure.naturalHeight;
    ctx.save();
    ctx.translate(x,y);
    ctx.rotate(shot.bank*(1-mix));
    ctx.scale(scale,scale);
    ctx.translate(-figure.naturalWidth/2,-figure.naturalHeight/2);
    if (pose==="glider") {
      silks.update(t);
      wake(windTime,shot.boost);
      ctx.globalCompositeOperation="source-over";
      silks.behind(ctx);
    } else if (pose==="reverse" || pose==="approach") {
      ctx.save();
      if (pose==="reverse") {
        ctx.translate(861,1078);
        ctx.rotate(.26);
        ctx.scale(-.836,1);
      } else {
        ctx.translate(562,1161);
        ctx.rotate(-.613);
        ctx.scale(-.59,.87);
      }
      ctx.rotate(-.176);
      ctx.translate(-263,-1005);
      wake(windTime,shot.boost);
      ctx.restore();
    }
    ctx.globalCompositeOperation="source-over";
    ctx.globalAlpha=1;
    costume.draw(ctx,figure,pose,t,shot.boost,height*canvas.width/w);
    if (pose==="glider") {
      silks.inFront(ctx);
      ctx.globalCompositeOperation="lighter";
      eyeShine(t);
    }
    ctx.globalCompositeOperation="source-over";
    if (!reducedMotion.matches) blink(ctx,t,pose);
    ctx.globalCompositeOperation="lighter";
    const u=fract(windTime*.49);
    const flash=.66+.19*Math.cos(t*3.1);
    if (pose!=="caster") {
      const reverse=pose==="reverse", forward=pose==="approach";
      const tx=reverse ? 32:forward ? 65:1271;
      const ty=reverse ? 861:forward ? 1518:1183;
      const hx=reverse ? 861:forward ? 562:264;
      const hy=reverse ? 1078:forward ? 1161:1003;
      glow(glints.ice,hx+(tx-hx)*u,hy+(ty-hy)*u,134,.98*Math.sin(u*Math.PI),54);
      glow(glints.ice,tx,ty,93,flash);
      glow(glints.ice,tx,ty,155,flash,5);
      glow(glints.ice,tx,ty,5,flash,73);
      glow(glints.ice,hx,hy,61,flash);
    }
    if (pose==="glider") {
      glow(glints.gold,915,460,41,.3+.25*Math.cos(t*2.4));
      glow(glints.ice,775,50,34,.4+.29*Math.sin(t*1.8));
    } else if(pose==="reverse") {
      glow(glints.ice,459,68,30,flash*.55);
    } else {
      const px=pose==="caster" ? 519:231, py=pose==="caster" ? 246:179;
      const pulse=.58+.32*Math.cos(t*3.2);
      glow(glints.ice,px,py,82,pulse*.68);
      glow(glints.ice,px,py,100,pulse,5);
      glow(glints.ice,px,py,5,pulse,93);
      for (let i=0;i<13;i++) {
        const ang=t*1.4+tau*i/13;
        glow(glints.ice,px+Math.cos(ang)*56,py+Math.sin(ang)*19,5+i%4,pulse);
      }
    }
    ctx.restore();
  }

  // 卷云沿切线掠过近景，在拐弯及结印时遮挡换机位的瞬间。
  function wipe(shot,k) {
    const change=1-easeRange(Math.abs(k-.42),.02,.34);
    const energy=Math.max(shot.cut*(1-k),change);
    if (energy<=0) return;
    const x=shot.x+(w*.5-shot.x)*k;
    const y=shot.y*(1-k)+h*(tall ? .29:.47)*k;
    const size=Math.max(shot.height,edge*(tall ? .46:.72));
    ctx.save();
    ctx.translate(x,y);
    ctx.rotate(-.19*shot.dir);
    ctx.globalCompositeOperation="lighter";
    if (mist.naturalWidth) {
      ctx.globalAlpha=energy*.57;
      ctx.drawImage(mist,-size*1.91,-size*.635,size*3.8,size*1.27);
    }
    glow(glints.ice,0,0,size*1.46,.55*energy,size*.88);
    glow(glints.ice,0,0,w,.82*energy,edge*.047);
    for (let i=0;i<32;i++) {
      const s=seeds[i];
      glow(glints.ice,(s.x-.5)*w,(s.y-.5)*size,size*(s.b+.15),energy*.73,edge*.003);
    }
    ctx.restore();
  }

  function cast(on,automatic=false) {
    if (casting===on) return;
    casting=on;
    autoTime=automatic ? 7.63:0;
    root.classList.toggle("casting",on);
    castKey.setAttribute("aria-pressed",String(on));
    const title=on ? "收剑":"万剑齐发";
    castKey.title=on ? "收剑 · Esc":title;
    castKey.setAttribute("aria-label",title);
    castKey.querySelector("span").textContent=title;
    if (on) {
      spell.open(tall);
      used=0;
      due=clock+lap-((clock-33+lap)%lap);
      if (due-clock<16) due+=lap;
    } else {
      spell.close();
      if (document.activeElement===castKey) $("#broadcast").focus({preventScroll:true});
    }
    if (reducedMotion.matches) draw(0,true);
  }
  function control(action,amount=0) {
    if (action==="close") return cast(false);
    if (action==="wheel") {
      if (performance.now()-lastWheel<380) return;
      lastWheel=performance.now();
    }
    autoTime=0;
    if (action==="pause") spell.pause();
    else spell.move(amount);
    if (reducedMotion.matches) draw(0,true);
  }
  castKey.addEventListener("click",()=>cast(!casting));

  function draw(now,force=false) {
    if (!ctx || (!force && (reducedMotion.matches || now-last<limit-1))) return;
    const dt=!force && Number.isFinite(last) ? Math.min(90,now-last)*.001 : 0;
    if (!force) {
      if (!casting && !strength) clock+=dt;
      time+=dt;
      if (autoTime>0 && (autoTime-=dt)<=0) cast(false);
      if (casting) spell.update(dt,tall);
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
    const calm=reducedMotion.matches;
    const t=calm ? 6:time;
    const shot=flightShot(calm ? 6:clock,w,h);
    if (calm) strength=Number(casting);
    else strength=clamp(strength+(casting ? 1:-1.27)*dt);
    const magic=easeRange(strength);
    windTime+=dt*(1+shot.boost*3.25)*(1-magic*.7);
    breeze+=dt*shot.dir*(1+shot.boost*2.6)*(1-magic*.7);
    if (shot.left!==root.classList.contains("rear")) root.classList.toggle("rear",shot.left);
    // 歌单在越过画面中线的短暂空档换边，手机则不换边。
    const swap=Math.min(Math.abs(shot.beat-12),Math.abs(shot.beat-17.96),
      Math.abs(shot.beat-22),Math.abs(shot.beat-27.6));
    const opacity=(1-magic)*(tall ? 1:easeRange(swap,0,.46));
    score.style.opacity=opacity<1 ? String(opacity):"";
    ctx.clearRect(0,0,w,h);
    const zoom=1.045+.14*shot.boost+.014*Math.sin(t*.38)+magic*.12;
    // 在两次转弯时连续横移同一片月色，边缘以远处的夜空接景。
    const pan=tall ? 0:Math.max(
      easeRange(shot.beat,10.38,13.84)-easeRange(shot.beat,16.69,19.42),
      easeRange(shot.beat,20.25,23.88)-easeRange(shot.beat,25.85,29.46));
    const shift=pan*.426*w-w*.0145*shot.drift;
    vista.style.transform="translate3d("+shift+"px,"+(-57*shot.lift)+"%,0) scale("+zoom+")";
    heavens(t);
    clouds(breeze,false,shot);
    wind(breeze,false,shot);
    if (magic>0) spell.backdrop(ctx,w,h,t,magic,tall);
    else pathLight(t,shot);
    rider(t,shot,magic);
    if (!magic) {
      clouds(breeze,true,shot);
      wind(breeze,true,shot);
    }
    wipe(shot,magic);
    if (magic>0) spell.foreground(ctx,w,h,t,magic,tall);
  }

  function idle() {
    // 弹窗打开时暂停采样，避免把等待时间当成渲染缓慢。
    sampleStart=count=0;
    last=-Infinity;
  }

  function release() {
    ctx=null;
    costume.release();
    used=0;
    if(root.classList.contains("live")) {
      if (casting) cast(false);
      root.classList.remove("rear");
      score.style.removeProperty("opacity");
      strength=0;
    }
    canvas.width=canvas.height=0;
    vista.style.removeProperty("transform");
  }
  function enter(animated) {
    clock=animated ? -1.95 : 6;
    due=33;
    breeze=windTime=time=0;
    resize();
  }
  function autoCast() {
    if (!casting && !strength && !reducedMotion.matches && clock>=due) {
      if(clock-due<2.5 && $("#searchPane").hidden) cast(true,true);
      else due+=lap;
    }
  }
  return {preload,enter,draw,resize,release,idle,autoCast,control,get casting(){return casting;}};
}
