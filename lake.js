"use strict";

// 湖畔的光影单独以 30 帧绘制。歌名使用独立的 DOM 合成层，保持与屏幕刷新同步。
function createLake(canvas) {
  let ctx, width, height, shortEdge, tall, ox, oy, artWidth, artHeight;
  let last = -Infinity;
  let stars, fireflies, petals, lanterns, sparks, moon, horizon;
  const tau = Math.PI*2;
  const rand = Math.random;
  const seeds = n => Array.from({length:n},()=>[rand(),rand(),rand(),rand(),rand()]);
  const fract = n => n-Math.floor(n);
  const envelope = (p,fade) => Math.min(1,p/fade,(1-p)/fade);
  const unit = n => Math.max(.65,Math.min(1.65,shortEdge/840))*n;

  function sprite(color) {
    const image = document.createElement("canvas");
    image.width = image.height = 96;
    const paint = image.getContext("2d");
    const halo = paint.createRadialGradient(48,48,0,48,48,48);
    halo.addColorStop(0,"#fffde7");
    halo.addColorStop(.07,color+"e0");
    halo.addColorStop(.22,color+"61");
    halo.addColorStop(.55,color+"16");
    halo.addColorStop(1,color+"00");
    paint.fillStyle=halo;
    paint.fillRect(0,0,96,96);
    return image;
  }

  function resize() {
    last = -Infinity;
    if (reducedMotion.matches) return release();
    ctx = canvas.getContext("2d");
    if (!ctx) return;
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    if (!width || !height) return;
    const ratio = Math.min(devicePixelRatio || 1,1.6,Math.sqrt(2300000/(width*height)));
    canvas.width = Math.round(width*ratio);
    canvas.height = Math.round(height*ratio);
    ctx.setTransform(ratio,0,0,ratio,0,0);
    shortEdge = Math.min(width,height);
    tall = width<=height;
    // 与背景的 cover、平板留白和超宽屏裁切规则使用同一套坐标。
    const aspect = tall ? 941/1672 : 1672/941;
    const fitWidth = !tall && width/height<=1.5;
    artWidth = fitWidth ? width : Math.max(width,height*aspect);
    artHeight = artWidth/aspect;
    ox=(width-artWidth)*.5;
    oy=(height-artHeight)*(tall && width/height>=2/3 ? .3 : width/height>=2.1 ? .48 : .5);
    moon = {x:ox+artWidth*(tall ? .222 : .112),y:oy+artHeight*(tall ? .139 : .26),
      r:artWidth*(tall ? .105 : .062)};
    horizon = oy+artHeight*(tall ? .851 : .674);
    stars=seeds(tall ? 88 : 148);
    fireflies=seeds(tall ? 37 : 72);
    lanterns=seeds(tall ? 5 : 9);
    petals=seeds(tall ? 23 : 44);
    sparks=seeds(125);
    if (!gold) {
      gold=sprite("#ffb449");
      pink=sprite("#ffaabd");
      ice=sprite("#c4cdff");
    }
  }

  let gold,pink,ice;
  function glow(image,x,y,r,alpha) {
    ctx.globalAlpha=alpha;
    ctx.drawImage(image,x-r,y-r,r*2,r*2);
  }

  function sky(time) {
    ctx.globalCompositeOperation="lighter";
    // 月晕随云层的明暗缓缓呼吸。
    glow(pink,moon.x,moon.y,moon.r*(2.8+.32*Math.sin(time*.6)),.23+.09*Math.sin(time*.63));
    for (const [u,v,phase,freq,size] of stars) {
      const x=u*width, y=v*height*(tall ? .48 : .39);
      const light = (.5+.5*Math.sin(time*(.46+freq*1.6)+phase*tau))**3;
      if (light<.04) continue;
      const r = unit((2+11*size**3)*(.6+light*.55));
      glow(freq>.65?pink:ice,x,y,r,.78*light);
      if (size>.87 && light>.5) {
        ctx.fillStyle="#fff4e8";
        ctx.fillRect(x-.42,y-r*.62,.84,r*1.24);
        ctx.fillRect(x-r*.36,y-.42,r*.72,.84);
      }
    }

    // 流星分先后掠过，尾迹逐渐变细、消失。
    for (let i=0;i<3;i++) {
      const age=fract((time-[0,1.07,4.92][i])/12.4)*12.4;
      if (age>1.74) continue;
      const p = age/1.74;
      const x = width*(.9-.127*i-.52*p);
      const y = height*(tall ? .016+.2*p+.019*i : -.034+.38*p+.046*i);
      const dx=width*.17,dy=height*(tall ? .065 : .124);
      const streak = ctx.createLinearGradient(x,y,x+dx,y-dy);
      streak.addColorStop(0,"#fff5df");
      streak.addColorStop(.2,"#ffc5dcab");
      streak.addColorStop(1,"#aeb8ff00");
      const opacity = Math.sin(Math.PI*p)**1.5;
      ctx.globalAlpha=opacity;
      ctx.lineWidth=unit(1.6-i*.28);
      ctx.strokeStyle=streak;
      ctx.beginPath();
      ctx.moveTo(x,y);
      ctx.lineTo(x+dx,y-dy);
      ctx.stroke();
      glow(ice,x,y,unit(16),opacity);
    }
  }

  function reflections(time) {
    const waterHeight = artHeight*(tall ? .149 : .326);
    for (const [u,v,phase,jitter,size] of sparks) {
      const side = u<.5 ? .098 : .917;
      const x=ox+artWidth*(side+(phase-.5)*(.034+v*.105)+.006*Math.sin(time*.8+jitter*10));
      const y=horizon+v*waterHeight;
      const twinkle=(.5+.5*Math.sin(time*(1.6+size*2.8)+jitter*tau))**4;
      if (twinkle<.03) continue;
      ctx.globalAlpha = twinkle*.86;
      ctx.fillStyle=u<.5?"#ffca9f":"#ffaf8f";
      ctx.beginPath();
      ctx.ellipse(x,y,unit((.3+size*14)*(v+.35)),unit(.4+v*.85),0,0,tau);
      ctx.fill();
      if (size>.72) glow(gold,x,y,unit(14),twinkle*.67);
    }
    // 落在水面上的花雨留下双重涟漪，波纹从落点向外扩散。
    for (let i=0;i<7;i++) {
      const age=time/5.5+i/7;
      const p=fract(age);
      const x=width*(.05+.9*fract(i*.618+Math.floor(age)*.35));
      const y=horizon+waterHeight*(.24+.6*fract(i*.73));
      const radius=(.06+Math.sqrt(p))*unit(91);
      ctx.lineWidth=.9;
      ctx.strokeStyle="#ffc69b";
      for (let ring=0;ring<2;ring++) {
        const r=radius*(1-ring*.33);
        ctx.globalAlpha = (1-p)**2*.59;
        ctx.beginPath();
        ctx.ellipse(x,y,r,r*.12,0,0,tau);
        ctx.stroke();
      }
    }
  }

  function lights(time) {
    for (const [u,v,phase,speed,z] of fireflies) {
      const p=fract(v+time*(.012+speed*.026));
      const x=width*u+unit(31)*Math.sin(phase*tau+p*6+time*.59);
      const y=height*(1.04-p*.87);
      const bright=(.55+.45*Math.sin(time*(1+speed)+tau*phase))*envelope(p,.16);
      const edge = x/width<.2 || x/width>.8 || y>.84*height;
      glow(z>.78?pink:gold,x,y,unit(5+17*z*z),bright*(edge ? .93 : .37));
    }
    for (const [u,v,phase,speed,z] of lanterns) {
      const p=fract(v+time*(.011+speed*.009));
      const side=u<.5?1:-1;
      const depth=.46+.9*z;
      const size=unit((tall?12:16)*depth*(1-p*.45));
      const x=(side>0?0:width)+side*width*(.03+.13*phase+.04*Math.sin(p*6+phase*14));
      const y=horizon*(1-p)-size;
      const alpha=envelope(p,.14)*(tall ? .71 : .92);
      glow(gold,x,y,size*2.4,alpha*(.52+Math.sin(time*3+phase)*.08));
      ctx.save();
      ctx.globalCompositeOperation="source-over";
      ctx.translate(x,y);
      ctx.rotate(.13*Math.cos(time*.83+phase*tau));
      ctx.scale(size,size);
      ctx.globalAlpha=alpha;
      const shade=ctx.createLinearGradient(0,-.57,0,.58);
      shade.addColorStop(0,"#db6a47");
      shade.addColorStop(.54,"#ffa25e");
      shade.addColorStop(.93,"#fff6b1");
      ctx.fillStyle=shade;
      ctx.beginPath();
      ctx.moveTo(-.3,.48);
      ctx.quadraticCurveTo(-.65,-.67,0,-.59);
      ctx.quadraticCurveTo(.65,-.67,.3,.48);
      ctx.quadraticCurveTo(0,.6,-.3,.48);
      ctx.fill();
      ctx.fillStyle="#fffadd";
      ctx.beginPath();
      ctx.ellipse(0,.45,.26,.09,0,0,tau);
      ctx.fill();
      ctx.restore();
    }
  }


  // 两束金色流光沿着水面游过，曲线每一帧由同一条轨迹采样。
  function ribbons(time) {
    const reach = tall ? .74 : .52;
    for (let i=0;i<2;i++) {
      const p=fract((time+i*4+5)/17);
      if (p>.8) continue;
      const alpha = envelope(p/.8,.22);
      const y0=height*(tall ? .9 : .925);
      const head = p*2-.08;
      const direction=i ? -1 : 1;
      const amplitude=shortEdge*(tall ? .064 : .048);
      const lineY = (x,offset) => y0+amplitude*(.7*Math.sin(8*x-time*.54+i)+.36*Math.cos(x*17+time*.55)
        +offset*Math.sin(x*13-time)*Math.sin((head-x)*9));
      const lineX = x => width*(i?1-x:x);
      const grad=ctx.createLinearGradient(lineX(head-reach),0,lineX(head),0);
      grad.addColorStop(0,"#e6988900");
      grad.addColorStop(.62,i?"#ff9fcb85":"#ffc57885");
      grad.addColorStop(1,"#fff4cc");
      ctx.strokeStyle=grad;
      for (let j=-2;j<=2;j++) {
        ctx.beginPath();
        ctx.lineWidth=unit(j===0?1.5:.8);
        ctx.globalAlpha=alpha*(j===0 ? .75 : .32);
        for (let k=0;k<=84;k++) {
          const x=head-reach*k/84;
          ctx.lineTo(lineX(x),lineY(x,j*.18));
        }
        ctx.stroke();
      }
      glow(i?pink:gold,lineX(head),lineY(head,0),unit(30),alpha);
      for(let n=0;n<48;n++) {
        const [a,b,c,d]=sparks[n];
        const x=head-a*reach;
        const y=lineY(x,c-.5)+amplitude*a*(b-.5);
        glow(i?pink:gold,lineX(x)+direction*unit(d*4),y,unit(4+c*6),alpha*(1-a)*(.55+.45*Math.sin(time*4+d*19)));
      }
    }
  }

  function blossoms(time) {
    ctx.globalCompositeOperation="source-over";
    for (const [u,v,phase,speed,size] of petals) {
      const p = fract(v+time*(.031+.034*speed));
      const depth = .34+size**2;
      const x = width*fract(u+p*.31+.06*Math.sin(time*.66+phase*tau));
      const y = height*(p*1.11-.055)+unit(10)*Math.sin(time*.95+u*tau);
      const r = unit(10.8*depth);
      const drift = time*(.9+phase)+v*9;
      const border = x/width<.18 || x/width>.82 || y<.13*height || y>.86*height;
      ctx.save();
      ctx.globalAlpha=(border ? .88 : .29)*envelope(p,.06)*Math.min(1,depth);
      ctx.translate(x,y);
      ctx.rotate(.92*Math.cos(drift*.72)+phase*9);
      ctx.scale(r,r*(.12+.88*Math.abs(Math.cos(drift))));
      ctx.fillStyle=phase>.6?"#ffb2d2":"#ff8db8";
      ctx.beginPath();
      ctx.moveTo(-1,0);
      ctx.bezierCurveTo(-.4,-.14,.18,-.98,1,-.44);
      ctx.quadraticCurveTo(.92,.66,-1,0);
      ctx.fill();
      ctx.fillStyle="#ffdfdf";
      ctx.beginPath();
      ctx.moveTo(-1,0);
      ctx.quadraticCurveTo(.58,.2,1,-.44);
      ctx.quadraticCurveTo(.71,.47,-1,0);
      ctx.fill();
      ctx.restore();
    }
  }

  function draw(now) {
    if (!ctx || now-last<32) return;
    last=now;
    ctx.clearRect(0,0,width,height);
    const time=now*.001;
    sky(time);
    reflections(time);
    ribbons(time);
    lights(time);
    blossoms(time);
  }
  function release() {
    ctx=null;
    canvas.width=canvas.height=0;
    stars=fireflies=petals=lanterns=sparks=null;
  }
  return {draw,resize,release};
}
