"use strict";

// 开场与主页共用星光纹理。湖面、落花、剑影、月轮和斜开的云隙只占一张临时画布。
function paintMoonGate(canvas,lake,sword) {
  const c=canvas.getContext("2d");
  if(!c) return null;
  const {sin,cos,PI,min,max}=Math;
  const tau=PI*2, fract=x=>x-Math.floor(x);
  const dust=Array.from({length:146},()=>({
    x:Math.random(),y:Math.random(),z:Math.random(),a:Math.random()*tau
  }));
  const still=document.createElement("canvas");
  let w,h,unit,length,water,angle,distance,reach,panoramaSource,bank;

  function resize(width,height,tier) {
    w=width;
    h=height;
    unit=min(h,w*1.7);
    length=unit*.414;
    water=h*.765;
    angle=-Math.atan2(h*.48,w*.89);
    distance=(w*cos(angle)-h*sin(angle))*.5;
    reach=(h*cos(angle)-w*sin(angle))*.5;
    const pixels=[1940000,1510000,1120000,890000][tier];
    const ratio=min(devicePixelRatio||1,2,Math.sqrt(pixels/(w*h)));
    canvas.width=Math.round(w*ratio);
    canvas.height=Math.round(h*ratio);
    c.setTransform(canvas.width/w,0,0,canvas.height/h,0,0);
    panoramaSource=null;
  }

  function light(img,x,y,rx,ry,opacity) {
    c.globalAlpha=min(1,max(0,opacity));
    c.drawImage(img,x-rx,y-ry,2*rx,2*ry);
  }
  function landscape() {
    still.width=canvas.width;
    still.height=canvas.height;
    const ink=still.getContext("2d",{alpha:false});
    ink.setTransform(still.width/w,0,0,still.height/h,0,0);
    const scale=max(w/lake.naturalWidth,h/lake.naturalHeight);
    const wide=lake.naturalWidth>lake.naturalHeight;
    const dw=lake.naturalWidth*scale,dh=lake.naturalHeight*scale;
    const x=(w-dw)*.5,y=(h-dh)*min(wide ? .42:.36,.25+.20*h/dh);
    ink.drawImage(lake,x,y,dw,dh);
    const shade=ink.createRadialGradient(w/2,h*.48,unit*.035,w/2,h*.48,Math.hypot(w,h)*.54);
    shade.addColorStop(0,"#07163854");
    shade.addColorStop(.46,"#0a244113");
    shade.addColorStop(1,"#0409258c");
    ink.fillStyle=shade;
    ink.fillRect(0,0,w,h);
    bank=y+dh*(wide ? .58:.546);
    panoramaSource=lake.currentSrc;
  }
  function panorama(t) {
    // 静态远山与渐变只在底图或尺寸变化时合成，水纹从已经着色的湖面取样。
    if(panoramaSource!==lake.currentSrc) landscape();
    c.globalAlpha=1;
    c.drawImage(still,0,0,w,h);
    const sx=still.width/w,sy=still.height/h;
    // 只对水中的竖向反光取样，远岸不随近处波纹移动。
    for(let i=0;i<43;i++) {
      const u=fract(i*.618+t*.031), ripple=u*u;
      const py=bank+(h-bank)*ripple;
      const width=w*(.037+.049*ripple);
      const height=1+(1.3+1.5*sin(i*12))*ripple;
      const dx=unit*(.004+.014*ripple)*sin(i+2.5*t);
      c.globalAlpha=.45*sin(PI*u);
      c.drawImage(still,(w*.5-width)*sx,py*sy,2*width*sx,height*sy,
        w*.5-width+dx,py,2*width,height);
    }
    c.globalAlpha=1;
  }

  function atmosphere(t,opening) {
    c.save();
    c.globalCompositeOperation="lighter";
    for(let i=0;i<103;i++) {
      const p=dust[i];
      const d=fract(p.y+t*.023);
      const x=w*p.x+unit*.023*sin(p.a+t*.6);
      const y=h*(.96-.84*d);
      const r=unit*(.002+.007*p.z**3);
      const a=sin(d*PI)*(.47+.45*cos(p.a+2*t));
      light(i%4 ? glints.gold:glints.ice,x,y,r,r,a);
      if(p.z>.9) light(glints.gold,x,y,r*1.75,1,a*.7);
    }
    c.globalCompositeOperation="source-over";
    for(let i=103;i<dust.length;i++) {
      const p=dust[i];
      const u=fract(p.y+t*(.018+.057*p.z));
      const x=w*fract(1+p.x-.33*u+.035*sin(9*u+p.a));
      const y=h*(u*1.16-.08);
      const side=x<w/2 ? -1:1;
      const flutter=t*1.68+9*p.x;
      const r=unit*(.0034+.014*p.z**3);
      c.save();
      c.translate(x+side*unit*opening*.24,y-opening*unit*.14*cos(p.a));
      c.rotate(-.3+.62*sin(flutter)+p.a);
      c.scale(r,r*(.22+.8*cos(flutter*.83)));
      c.globalAlpha=(.42+.56*p.z)*sin(PI*u)*(.33+.67*easeRange(Math.abs(x-w/2),0,.18*unit));
      c.fillStyle=i%3 ? "#ffadcb":"#ffe0d5";
      c.beginPath();
      c.moveTo(-1,.13);
      c.bezierCurveTo(-.6,-.61,.42,-.83,.86,-.49);
      c.lineTo(.76,-.22);
      c.quadraticCurveTo(1.4,-.39,.93,.12);
      c.quadraticCurveTo(.61,.87,-1,.13);
      c.fill();
      c.restore();
    }
    c.restore();
  }

  function ripples(t,power) {
    c.save();
    c.translate(w/2,water);
    c.globalCompositeOperation="lighter";
    for(let i=0;i<5;i++) {
      const u=fract(t*.244+i*.2);
      const r=unit*(.025+.32*u+.094*power);
      c.beginPath();
      c.ellipse(0,0,r,r*.132,0,0,tau);
      c.strokeStyle=i%2 ? "#ffdea0":"#92ecff";
      c.lineWidth=1.15+(1-u)*.72;
      c.globalAlpha=.56*sin(PI*u)*(1-u);
      c.stroke();
      for(let j=0;j<5;j++) {
        const a=i*17+j*1.89+.5*t;
        light(i%2 ? glints.gold:glints.ice,r*cos(a),.132*r*sin(a),unit*.016,1.6,sin(PI*u)*.7);
      }
    }
    light(glints.ice,0,0,.18*unit,.022*unit,.69);
    light(glints.gold,0,0,.096*unit,1.5,.96);
    c.restore();
  }

  function diamond(x,y,r) {
    c.beginPath();
    c.moveTo(x,y-r*1.8);
    c.lineTo(x+r,y);
    c.lineTo(x,y+r*1.8);
    c.lineTo(x-r,y);
    c.closePath();
    c.fill();
  }
  // 三圈交错的金线，十二瓣莲纹。指针靠近时加速收拢到剑心。
  function halo(t,cx,cy,pull,hover) {
    const r=unit*(.167+.005*sin(t*1.32)-hover*.008)*(1-.56*pull);
    c.save();
    c.translate(cx,cy);
    c.rotate(t*.079+pull*.95+hover*.13);
    c.globalCompositeOperation="lighter";
    c.fillStyle=c.strokeStyle="#ffdb94";
    c.lineWidth=max(.68,unit*.001);
    const opacity=(1-pull)*(.56+.23*hover+.08*cos(2*t));
    for(let i=0;i<12;i++) {
      c.rotate(tau/12);
      c.beginPath();
      c.arc(0,0,r,-.222,.222);
      c.globalAlpha=opacity;
      c.stroke();
      diamond(r,0,r*.021);
      c.beginPath();
      c.moveTo(r*.58,-r*.15);
      c.bezierCurveTo(r*.91,-r*.16,r*.87,-r*.03,r*.993,0);
      c.bezierCurveTo(r*.87,r*.03,r*.91,r*.16,r*.58,r*.15);
      c.globalAlpha=.48*opacity;
      c.stroke();
    }
    c.rotate(-.22*t-2.66*pull);
    c.globalCompositeOperation="source-over";
    c.fillStyle=c.strokeStyle="#ffe1a2";
    for(let i=0;i<72;i++) {
      c.rotate(tau/72);
      c.globalAlpha=opacity;
      const tick=i%3 ? .014:.041;
      c.fillRect(-r*.003,-r*1.043,r*.006,r*tick);
    }
    for(let i=0;i<6;i++) {
      c.rotate(PI/3);
      c.beginPath();
      c.arc(0,0,r*1.082,-.48,.48);
      c.arc(0,0,r*1.052,.48,-.48,true);
      c.globalAlpha=opacity*.67;
      c.stroke();
      c.globalAlpha=opacity;
      diamond(0,-1.07*r,r*.026);
      light(glints.gold,0,-1.07*r,r*.107,r*.107,.86*opacity);
    }
    c.restore();
  }
  // 光蝶沿倾斜的环绕轨道飞行。按相对剑身的深度分前后两次绘制。
  function butterflies(t,age,front) {
    if(age>.68) return;
    const pull=easeRange(age,0,.68);
    c.save();
    c.globalCompositeOperation="lighter";
    for(let i=0;i<2;i++) {
      const phase=t*(i ? .96:1.18)+i*PI+.72+1.1*pull;
      const depth=cos(phase);
      if((depth>0)!==front) continue;
      const r=unit*(.204+.038*sin(1.6*t+i))*(1-.96*pull);
      const cy=water-.62*length-.12*unit*pull;
      const a=phase,tilt=(i ? .62:-.52);
      const z=1+.21*depth;
      const size=unit*(i ? .013:.016)*z;
      const opacity=(1-pull)*(.81+.18*depth);
      c.save();
      c.translate(w/2,cy);
      c.rotate(tilt);
      const tone=i ? glints.gold:glints.ice;
      for(let j=1;j<18;j++) {
        const b=a-j*.033;
        light(tone,r*sin(b),r*(.29*cos(b)+.12*sin(2*b)),size*.29,size*.29,opacity*(1-j/18));
      }
      c.translate(r*sin(a),r*(.29*depth+.12*sin(2*a)));
      light(tone,0,0,size*3,size*3,opacity*.62);
      c.rotate(Math.atan2(-.29*sin(a)+.24*cos(2*a),depth)+PI/2);
      c.scale(size,size);
      for(const side of [-1,1]) {
        c.save();
        c.scale(side*(.59+.38*sin(t*14+i*3)),1);
        c.fillStyle=i ? "#ffbb60":"#69dbff";
        c.strokeStyle="#fffae7";
        c.lineWidth=.061;
        c.globalAlpha=opacity;
        c.beginPath();
        c.moveTo(0,0);
        c.bezierCurveTo(.17,-.69,.67,-.88,1.1,-1.08);
        c.quadraticCurveTo(1.2,-.11,.49,.02);
        c.quadraticCurveTo(.96,.18,.35,.79);
        c.quadraticCurveTo(.32,.48,0,.25);
        c.closePath();
        c.fill();
        c.stroke();
        c.restore();
      }
      c.restore();
    }
    c.restore();
  }

  // 剑心先升到月下，再循弧退至左侧，沿同一条斜线向右上方掠出。
  function relic(t,age,hover) {
    const pull=easeRange(age,0,.56), turn=easeRange(age,.31,.66);
    const sweep=easeRange(age,.63,.99);
    const drift=(.011*sin(t*1.98)-hover*.012)*unit;
    const y=water-.77*length+drift;
    const center=y-pull*.1*unit;
    const along=-.23*unit*turn+sweep*(distance+unit*.55);
    const cy=center+(h*.5-center)*turn+along*sin(angle);
    const cx=w/2+along*cos(angle);
    const scale=1+.036*hover+.08*pull-.29*sweep;
    const height=length*scale;
    const width=height*sword.naturalWidth/sword.naturalHeight;
    if(age>.99) return;
    if(pull<1) {
      halo(t,w/2,y,pull,hover);
      c.save();
      c.translate(w/2,water);
      c.scale(1,-1);
      // 月光中剑影淡入水面，每条波峰的横移稍有差别。
      for(let i=0;i<20;i++) {
        const u=i/20;
        const band=length*.59/20;
        const offset=sin(t*3.1-i*.81)*unit*(.002+.014*u);
        c.globalAlpha=.28*(1-u)*(1-pull);
        c.drawImage(sword,0,(.97-.59*u)*sword.naturalHeight,sword.naturalWidth,
          .0295*sword.naturalHeight,offset-width/2,-(i+1)*band,width,band+.4);
      }
      c.restore();
    }
    c.save();
    c.translate(cx,cy);
    c.rotate((angle-PI*.5)*turn-.15*sin(PI*pull));
    c.globalCompositeOperation="lighter";
    light(glints.ice,0,height*.32,height*.17,height*.69,.62+.21*hover);
    light(glints.gold,0,0,height*.56,height*.29,.48+.24*pull);
    c.globalCompositeOperation="source-over";
    c.globalAlpha=1;
    c.drawImage(sword,-width/2,-height*.265,width,height);
    c.globalCompositeOperation="lighter";
    const pulse=.27+.23*cos(t*2.85)+.33*hover+.49*pull;
    light(glints.ice,0,0,height*.16,height*.16,pulse);
    light(glints.gold,0,0,height*.34,1.4,pulse);
    light(glints.ice,0,height*.728,height*.045,height*.081,.89);
    const glint=fract(t*.31);
    light(glints.ice,0,(.16+.53*glint)*height,.13*height,2,sin(PI*glint)**4);
    c.restore();
  }

  // 中央切线两侧使用同一条边界计算遮罩和光丝。全程不放大背景，也不叠加白屏。
  function partSky(age) {
    const sweep=easeRange(age,.63,.99);
    const start=unit*.026-(distance+unit*.026)*easeRange(age,.63,.85);
    const part=easeRange(age,.87,1.74);
    const tip=-.23*unit+sweep*(distance+unit*.55)+length*(1.08-.29*sweep)*.728;
    const end=min(distance,tip);
    const cut=reach*1.28*part;
    const fade=1-easeRange(part,.68,.98);
    c.save();
    c.translate(w/2,h/2);
    c.rotate(angle);
    if(part>0) {
      c.globalAlpha=1;
      c.globalCompositeOperation="destination-out";
      c.fillStyle="#000";
      c.beginPath();
      for(const side of [-1,1]) {
        for(let i=0;i<=92;i++) {
          const u=i/92;
          c.lineTo(side*distance*(2*u-1),side*boundary(u));
        }
      }
      c.closePath();
      c.fill();
    }
    c.globalCompositeOperation="lighter";
    for(const side of [-1,1]) {
      for(let strand=0;strand<6;strand++) {
        c.beginPath();
        for(let i=0;i<=92;i++) {
          const x=start+(end-start)*i/92;
          const u=.5+side*x/(distance*2);
          const y=boundary(u)+unit*.009*strand*(1+.75*sin(14*u-11*age+strand*.43));
          c.lineTo(x,side*y);
        }
        c.lineWidth=strand===0 ? max(2,unit*.0038):strand===1 ? 8:.95;
        c.globalAlpha=(strand===0 ? .96:strand===1 ? .22:.5)*fade;
        c.strokeStyle=strand%2 ? "#74eaff":"#ffe1ac";
        c.stroke();
      }
      for(let j=0;j<68;j++) {
        const p=dust[j+(side===1?68:0)];
        const x=(2*p.x-1)*distance;
        if(x>end || x<start) continue;
        const y=side*(boundary(.5+side*(p.x-.5))+unit*p.y*(.05+.18*part));
        const r=unit*(.002+.017*p.z*p.z);
        light(j%3 ? glints.gold:glints.ice,x,y,r,r,fade*.97);
      }
    }
    if(end<distance) {
      light(glints.ice,end,0,unit*.25,unit*.051,.96);
      light(glints.gold,end,0,unit*.064,unit*.064,.72);
    }
    c.restore();

    function boundary(u) {
      return cut*(1-.23*(2*u-1)**2)+unit*(.004*sin(13*u-7*age)+.008*sin(22*u+age*9))*sin(part*PI);
    }
  }
  function draw(t,age,hover) {
    if(!lake.naturalWidth || !sword.naturalWidth) return false;
    panorama(t);
    const pull=easeRange(age,.02,.71);
    ripples(t,pull);
    butterflies(t,age,false);
    relic(t,age,hover);
    butterflies(t,age,true);
    atmosphere(t,pull);
    if(age>.63) partSky(age);
    return true;
  }
  function release() {
    canvas.width=canvas.height=still.width=still.height=0;
    panoramaSource=null;
  }
  return {resize,draw,release};
}
