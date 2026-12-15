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
  const root=document.documentElement;
  const castKey=$("#castKey");
  const viewRoot=$("#broadcast");
  const portrait=createPortrait(refresh);
  const orbit=createFlightCamera(refresh,portrait);
  const studio=createSkyStage(refresh),spell=createSpell();
  const wardrobe=createWardrobe(refresh,studio.prepare,()=>{portrait.full();orbit.reset();});
  const cadence=createCadence();
  let look,previousView,fromView,blend=1;
  let time=0,travel=0,strength=0,casting=false;
  let lastWheel=-Infinity,vistaZoom=0;
  const mist = new Image();
  let fallbackBlade,fallbackArt,painted;
  let ctx, w, h, edge, tall, last = -Infinity, clock = 0, tier=0;
  const tau = Math.PI*2;
  const fract = n => n-Math.floor(n);
  const clamp = n => Math.max(0,Math.min(1,n));
  const seeds = Array.from({length:204},()=>({
    x:Math.random(),y:Math.random(),z:Math.random(),a:tau*Math.random(),b:Math.random()
  }));

  function refresh() {
    if(ctx && !document.hidden) draw(0,true);
  }
  function preload() {
    if(!mist.src) {
      mist.src="assets/clouds.webp";
      const mountains=new Image();
      mountains.src="assets/vault.webp";
      mountains.decode().catch(()=>{});
    }
    wardrobe.preload();
  }

  function sizeBuffer() {
    tier=cadence.tier;
    // 云雾和光粒单独缩放，人物贴图与两列歌名不经过这张画布。
    const pixels=[1800000,1200000,820000,510000][tier];
    const ratio = Math.min(devicePixelRatio || 1,2,Math.sqrt(pixels/(w*h)));
    const pw=Math.max(1,Math.floor(w*ratio)), ph=Math.max(1,Math.floor(h*ratio));
    if (canvas.width!==pw) canvas.width=pw;
    if (canvas.height!==ph) canvas.height=ph;
    ctx.setTransform(pw/w,0,0,ph/h,0,0);
  }
  function resize() {
    preload();
    wardrobe.start();
    w=canvas.clientWidth;
    h=canvas.clientHeight;
    edge=Math.min(w,h);
    if (!edge) return;
    tall=w/h<=.9 || (w<=h && w<=650);
    ctx=canvas.getContext("2d");
    if (!ctx) return;
    sizeBuffer();
    if(casting) spell.update(0,tall);
    last=-Infinity;
    cadence.reset();
    draw(0,true);
  }
  function glow(sprite,x,y,r,alpha,ry=r) {
    ctx.globalAlpha=clamp(alpha);
    ctx.drawImage(sprite,x-r,y-ry,r*2,ry*2);
  }

  function heavens(t) {
    ctx.globalCompositeOperation="lighter";
    const stars=100-16*tier;
    for (let i=0;i<stars;i++) {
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

  // 云和花瓣沿同一条三维航线经过。投影决定近远速度和过弯时的视差。
  function slipstream(shot,front,face) {
    ctx.save();
    const cs=Math.cos(shot.orbit),sn=Math.sin(shot.orbit);
    const up=Math.sin(shot.elevation),flat=Math.cos(shot.elevation);
    const unit=tall ? w:h;
    const lens=unit*1.45;
    const flow=1-shot.move*.93;
    const particles=seeds.length-35*tier;
    for (let i=0;i<particles;i++) {
      const s=seeds[i],cloud=i<15;
      if(cloud && i>=15-tier*3) continue;
      const z=fract(s.z-travel/18)*18-9;
      const x=(s.x-.5)*10;
      const y=cloud ? -1.09-.33*s.y:1.83*(s.y-.5)*2+.16*Math.sin(time*.78+s.a);
      const along=x*sn+z*cs,behind=along*flat+y*up;
      const depth=4.7-behind;
      if ((behind>.12)!==front || depth<.48) continue;
      const near=1/depth;
      const px=shot.x+(x*cs-z*sn)*lens*near;
      const py=shot.y+(along*up-y*flat)*lens*near;
      const radius=cloud ? 5.3*lens*near:(.011+.025*s.b)*lens*near;
      const rx=cloud ? radius*.5:radius,ry=cloud ? radius*.135:radius;
      if(px< -rx || px>w+rx || py< -ry || py>h+ry) continue;
      let a=flow*Math.min(1,9-Math.abs(z))*clamp((depth-.48)*1.6);
      if (front && face) a*=easeRange(Math.hypot(px-face.x,py-face.y),unit*.09,unit*.29);
      if (cloud) {
        if (!mist.naturalWidth || a<.01) continue;
        ctx.globalCompositeOperation="source-over";
        ctx.globalAlpha=.31*a;
        ctx.drawImage(mist,px-radius*.5,py-radius*.135,radius,radius*.27);
      } else if(i%7) {
        ctx.globalCompositeOperation="lighter";
        glow(i%3 ? glints.ice:glints.gold,px,py,radius*1.54,a*.72);
        if(s.b>.84) {
          ctx.save();
          ctx.translate(px,py);
          ctx.rotate(Math.atan2(up*cs+(py-shot.y)*cs*flat/lens,sn-(px-shot.x)*cs*flat/lens));
          glow(glints.ice,0,0,radius*(2+9*shot.boost),a*.47,1);
          ctx.restore();
        }
      } else {
        const r=radius*.51;
        ctx.save();
        ctx.translate(px,py);
        ctx.rotate(s.a+Math.sin(time+s.x*8)*1.6);
        ctx.scale(r,r*(.35+.5*Math.cos(time*2.1+s.a)));
        ctx.globalCompositeOperation="source-over";
        ctx.globalAlpha=a*.74;
        ctx.fillStyle=i%3?"#ffaac9":"#ffe6c0";
        ctx.beginPath();
        ctx.moveTo(-1,0);
        ctx.bezierCurveTo(-.5,-.14,.12,-1.21,1,-.36);
        ctx.quadraticCurveTo(.9,.67,-1,0);
        ctx.fill();
        ctx.restore();
      }
    }
    ctx.restore();
  }

  // 剑光和灵力锚点直接取自当前帧的透视投影，不依赖特定站姿。
  function wake(points,t,shot) {
    const {tip,hilt,tail}=points;
    const length=Math.hypot(tip.x-hilt.x,tip.y-hilt.y);
    const width=length*.048;
    const power=(.83-.55*shot.move)*shot.visibility;
    ctx.save();
    ctx.translate(hilt.x,hilt.y);
    ctx.rotate(Math.atan2(tip.y-hilt.y,tip.x-hilt.x));
    ctx.globalCompositeOperation="lighter";
    glow(glints.ice,length*.55,0,length*.91,power,width*1.42);
    glow(glints.ice,-length*.38,0,length*.78,power,width*1.21);
    glow(glints.ice,length*fract(travel*.68),0,width*3,power,width);
    const sweep=length*(1.36+shot.boost*.6);
    const ink=ctx.createLinearGradient(-sweep,0,0,0);
    ink.addColorStop(0,"#80ecff00");
    ink.addColorStop(1,"#bafcff");
    for(let i=-1;i<=1;i++) {
      ctx.beginPath();
      for(let j=0;j<=42;j++) {
        const u=j/42;
        ctx.lineTo(-u*sweep,width*u*(1.1*i+1.21*Math.sin(u*8-2.32*t+i)));
      }
      ctx.globalAlpha=.8*power;
      ctx.strokeStyle=ink;
      ctx.lineWidth=Math.max(1,width*(i===0 ? .094:.032));
      ctx.stroke();
    }
    ctx.restore();
    ctx.save();
    ctx.globalCompositeOperation="lighter";
    glow(glints.ice,tail.x,tail.y,width,.75*shot.visibility);
    glow(glints.ice,tip.x,tip.y,width*1.81,.83*shot.visibility);
    glow(glints.ice,tip.x,tip.y,width*2.25,.9*shot.visibility,1.33);
    glow(glints.ice,tip.x,tip.y,1.22,.76*shot.visibility,width);
    ctx.restore();
  }

  function releaseArt() {
    if(!fallbackArt) return;
    fallbackArt.remove();
    fallbackBlade.remove();
    fallbackArt.width=fallbackBlade.width=0;
    fallbackArt=fallbackBlade=painted=null;
  }
  // 无 WebGL 时只在换人时绘制原图。合成层按原生分辨率采样，和云雾降档无关。
  function drawRest(shot,magic,t) {
    const {x,y,span,bank}=shot;
    const dancer=look.image,art=riderArt(look.asset);
    const [cx,footY]=art.base,cy=footY-765-(shot.raise||0),scale=span/1531;
    if(!fallbackArt) {
      fallbackBlade=swordArt(false);
      fallbackArt=document.createElement("canvas");
      for(const layer of [fallbackBlade,fallbackArt]) {
        layer.className="flight-art";
        layer.setAttribute("aria-hidden","true");
      }
      canvas.after(fallbackBlade,fallbackArt);
    }
    if(painted!==dancer) {
      fallbackArt.width=dancer.width;
      fallbackArt.height=dancer.height;
      fallbackArt.getContext("2d").drawImage(dancer,0,0);
      painted=dancer;
    }
    const below=((art.seat || footY)-cy)*scale;
    const foot=x+Math.sin(bank)*below;
    const level=y+Math.cos(bank)*below;
    const az=Math.abs(shot.orbit);
    const depth=Math.cos(az);
    const sideProjection=Math.sin(az);
    const slope=(.107+shot.tilt+depth*(.185+shot.elevation));
    const angle=Math.atan2(slope,sideProjection);
    const a=(shot.side===1 ? angle:Math.PI-angle)-bank;
    const reach=art.seat ? .72:.655;
    const d=span*reach*Math.hypot(sideProjection,slope);
    function along(k) {
      return {x:foot+k*d*Math.cos(a),y:level+k*d*Math.sin(a)+.012*span};
    }
    function onArt(px,py) {
      const dx=(px-cx)*scale,dy=(py-cy)*scale;
      return {x:x+dx*Math.cos(bank)+dy*Math.sin(bank),y:y-dx*Math.sin(bank)+dy*Math.cos(bank)};
    }
    const palm=onArt(...art.palm);
    if(magic>0) spell.backdrop(ctx,w,h,t,magic,shot.tall,palm,tier);
    fallbackBlade.style.opacity=fallbackArt.style.opacity=shot.visibility;
    fallbackBlade.style.transform="translate3d("+foot+"px,"+(level+.012*span)+"px,0) rotate("+a+
      "rad) scale("+2*d/fallbackBlade.width+","+.12*d/fallbackBlade.height+") translate(-50%,-33.333%)";
    fallbackArt.style.transform="translate3d("+x+"px,"+y+"px,0) rotate("+(-bank)+
      "rad) scale("+scale+") translate("+(-cx)+"px,"+(-cy)+"px)";
    return {tip:along(1),hilt:along(-.68),tail:along(-1),head:onArt(...art.focus),palm};
  }

  // 剑式切换时灵光沿交错弧线收拢。位置独立于起止机位，换向时光心不会跳动。
  function changeover(phase,hero) {
    const opacity=Math.sin(phase*Math.PI)**2;
    const size=edge*(tall ? .96:.82);
    const x=w*(tall ? .492:.55+Math.max(0,1.52-w/h)*.13), y=h*(tall ? .37:.47);
    ctx.save();
    ctx.translate(x,y);
    ctx.rotate(-.29);
    ctx.globalCompositeOperation="lighter";
    const burst=opacity**4;
    glow(glints.ice,0,0,size*.57,opacity*.9,size*.83);
    glow(glints.gold,0,0,size*.133,burst,size*.76);
    glow(glints.ice,0,0,size*.71,burst,size*.012);
    ctx.strokeStyle=riders[hero].hue;
    for(let j=0;j<3;j++) {
      ctx.rotate(tau/3);
      for(let k=0;k<4;k++) {
        const a=phase*3.8+.14*k-.7;
        const r=size*(.49+.026*k)*(.85+.29*Math.cos(phase*tau));
        const ry=r*(.4+k*.034);
        ctx.globalAlpha=opacity*(.86-.18*k);
        ctx.lineWidth=k ? 1:2.2;
        ctx.beginPath();
        ctx.ellipse(0,0,r,ry,0,a-2.21,a);
        ctx.stroke();
        glow(k%2 ? glints.ice:glints.gold,Math.cos(a)*r,Math.sin(a)*ry,size*.07,opacity);
      }
    }
    for(let i=0;i<54;i++) {
      const {x,z,a,b}=seeds[i];
      const theta=a+phase*3.7,r=size*(.08+x*.49)*(1.4-opacity*.62);
      glow(i%3 ? glints.gold:glints.ice,Math.sin(theta)*r,Math.cos(theta)*r,size*(.009+.03*z),opacity*(.5+b));
    }
    ctx.restore();
  }

  // 花雨绕行两周，花瓣随远近改变投影大小，避开人脸。
  function blossoms(shot,t) {
    const power=shot.visibility*(1-shot.move)*shot.enter;
    ctx.save();
    ctx.globalCompositeOperation="source-over";
    for(let i=0;i<67;i++) {
      const s=seeds[i],u=fract(s.z+.155*t);
      const a=2*tau*u+.81*s.a-.42*t;
      const near=.82+.36*Math.sin(a);
      const x=shot.x+shot.span*((.26+s.x*.36)*Math.cos(a)-.05);
      const y=shot.y+shot.span*(.63-1.16*u+.067*Math.sin(a));
      if(u>.66 && Math.abs(x-shot.x)<shot.span*.21) continue;
      const r=shot.span*(.005+.016*s.b)*near;
      ctx.save();
      ctx.translate(x,y);
      ctx.rotate(a+s.a+.43*t);
      ctx.scale(r,r*(.62+.38*Math.sin(4*t+s.a)));
      ctx.globalAlpha=clamp(power*near*Math.sin(Math.PI*u)**.55);
      ctx.fillStyle=i%3===0 ? "#ffe1cc":i%3===1 ? "#ff94b5":"#ffc3df";
      ctx.beginPath();
      ctx.moveTo(-1,0);
      ctx.bezierCurveTo(-.5,-.74,.52,-.94,1,-.58);
      ctx.quadraticCurveTo(.83,.7,-1,0);
      ctx.fill();
      ctx.restore();
    }
    ctx.restore();
  }

  function cast(on) {
    if (casting===on) return;
    casting=on;
    root.classList.toggle("casting",on);
    castKey.setAttribute("aria-pressed",String(on));
    const title=on ? "收剑":"万剑齐发";
    castKey.title=on ? "收剑 · Esc":title;
    castKey.setAttribute("aria-label",title);
    castKey.querySelector("span").textContent=title;
    if (on) {
      spell.open(tall);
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
    if (action==="pause") spell.pause();
    else spell.move(amount);
    if (reducedMotion.matches) draw(0,true);
  }
  castKey.addEventListener("click",()=>cast(!casting));

  function draw(now,force=false) {
    if (!ctx || (!force && (reducedMotion.matches || !cadence.tick(now)))) return;
    const dt=!force && Number.isFinite(last) ? Math.min(90,now-last)*.001 : 0;
    if (!force) {
      if (!casting && !strength) clock+=dt;
      time+=dt;
      if (casting) spell.update(strength>.75 ? dt:0,tall);
      last=now;
    }
    if(tier!==cadence.tier) sizeBuffer();
    const calm=reducedMotion.matches;
    const t=calm ? 6:time;
    strength=calm ? Number(casting):clamp(strength+(casting?1/2.16:-1/1.88)*dt);
    const entry=wardrobe.frame(dt);
    if(!entry) return;
    const full=portrait.frame(clock,dt,casting || strength>0,calm);
    if(look!==entry) viewRoot.dataset.rider=entry.asset;
    if(look && look.form!==entry.form) {
      if(!casting) clock=6;
      fromView=previousView;
      blend=calm || !fromView ? 1:0;
    }
    look=entry;
    const shot=flightShot(calm ? 6:clock,w,h,strength,entry.form);
    orbit.apply(shot,Math.max(0,calm ? 6:clock),dt,w,h,calm);
    if(shot.enter===1 && !viewRoot.dataset.approach) viewRoot.dataset.approach="1";
    const phase=wardrobe.phase;
    shot.visibility=easeRange(Math.abs(phase-.5),.035,.34)*full;
    const magic=easeRange(strength,.55,.96);
    travel+=dt*(.97+shot.boost*1.65)*(1-shot.move*.85);
    ctx.clearRect(0,0,w,h);
    // 人物在交错光带中换姿，远处的月亮和近处的云仍然连续经过镜头。
    let view=shot;
    blend=calm ? 1:Math.min(1,blend+dt/.68);
    if(blend<1) {
      view={...shot};
      for(const key of ["x","y","orbit","elevation","turn","boost","lift","enter"]) {
        view[key]=fromView[key]+(shot[key]-fromView[key])*easeRange(blend);
      }
    }
    previousView=view;
    // 低档把远山当前的缩放固定在布局尺寸上，只做整像素平移，避免每帧重采样整幅画。
    const zoom=1.057+.065*view.boost+.086*(1-view.enter)+.074*view.turn;
    const shift=tall?0:(.084+.109*view.turn-.025*view.boost+.086*view.pan)*w;
    if(tier>=2) {
      if(!vista.style.inset) {
        vistaZoom=zoom;
        vista.style.inset=(50-52*zoom)+"%";
      }
      const dpr=devicePixelRatio || 1;
      const x=Math.round(shift*dpr)/dpr,y=Math.round(-.62*1.04*h*view.lift*dpr)/dpr;
      vista.style.transform="translate3d("+x+"px,"+y+"px,0)";
    } else {
      if(vista.style.inset) vista.style.removeProperty("inset");
      if(vistaZoom) {
        vistaZoom+=(zoom-vistaZoom)*Math.min(1,dt*8);
        if(Math.abs(zoom-vistaZoom)<.001) vistaZoom=0;
      }
      vista.style.transform="translate3d("+shift+"px,"+(-62*view.lift)+"%,0) scale("+(vistaZoom || zoom)+")";
    }
    heavens(t);
    slipstream(view,false);
    let anchors=studio.frame(w,h,t,shot,strength,cadence.actorTier,entry);
    if((anchors || !shot.visibility) && fallbackArt) releaseArt();
    if(anchors && magic>0) spell.backdrop(ctx,w,h,t,magic,tall,anchors.palm,tier);
    if(!anchors && shot.visibility && entry.image.width) anchors=drawRest(shot,magic,t);
    const origin=anchors?.palm || {x:shot.x,y:shot.y};
    if (anchors) wake(anchors,t,shot);
    slipstream(view,true,anchors?.head);
    if(entry.form===6 && strength<.8) blossoms(shot,t);
    portrait.present(w,h,t,shot,tier,entry,phase);
    if(phase<1) changeover(phase,entry.hero);
    if (strength>.28) {
      const a=easeRange(strength,.28,.81),r=a*edge*(.073+.009*Math.sin(t*4));
      ctx.save();
      ctx.globalCompositeOperation="lighter";
      glow(glints.ice,origin.x,origin.y,r,a*.87);
      glow(glints.gold,origin.x,origin.y,r*.45,a);
      glow(glints.ice,origin.x,origin.y,r*1.5,a*.88,2);
      for(let i=0;i<19;i++) {
        const angle=i*2.4+t*2.67,d=r*(.24+.15*Math.sin(i+t*3));
        glow(glints.ice,origin.x+Math.cos(angle)*d,origin.y+Math.sin(angle)*d*.46,1+r*.061,a*.96);
      }
      ctx.restore();
    }
    if (magic>0) spell.foreground(ctx,w,h,t,magic,tall,origin);
  }

  function idle() {
    // 弹窗打开时暂停采样，避免把等待时间当成渲染缓慢。
    cadence.reset();
    last=-Infinity;
  }

  function release() {
    ctx=look=previousView=fromView=null;
    blend=1;
    wardrobe.stop();
    portrait.release();
    releaseArt();
    studio.release();
    spell.release();
    if(root.classList.contains("live")) {
      if (casting) cast(false);
      strength=0;
    }
    canvas.width=canvas.height=0;
    vistaZoom=0;
    vista.style.removeProperty("inset");
    vista.style.removeProperty("transform");
  }
  function enter(animated) {
    orbit.reset();
    portrait.reset();
    clock=animated ? -1.95 : 6;
    travel=time=0;
    resize();
  }
  return {orbit,portrait,wardrobe,preload,enter,draw,resize,release,idle,control,get casting(){return casting;}};
}
