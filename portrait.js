"use strict";

// 在独立近景原图上量取双眼中点与珠饰反光点。避免把光点投到脸颊或嘴角。
const portraitSpecs={
  moon:{eyes:[1082,404],jewels:[[868,591,23],[1170,650,22],[644,638,21],[700,201,21],[1109,329,14],[974,98,25],[1011,394,5],[1152,419,5]]},
  rose:{eyes:[1030,403],jewels:[[862,580,22],[1167,548,24],[563,405,23],[738,329,16],[1024,330,14],[940,63,29],[961,417,5],[1098,388,5]]},
  jade:{eyes:[1105,394],jewels:[[881,547,23],[1156,615,19],[698,550,24],[836,103,22],[765,463,19],[846,201,24],[1035,379,5],[1173,409,5]]},
  iris:{eyes:[1066,393],jewels:[[849,581,25],[1141,613,21],[1087,313,16],[1047,58,22],[636,766,22],[858,172,15],[991,383,5],[1136,404,5]]},
  peach:{eyes:[1054,390],jewels:[[852,572,19],[766,465,22],[1091,319,13],[903,65,20],[733,383,19],[848,179,19],[991,379,5],[1131,407,5]]},
  frost:{eyes:[947,342],jewels:[[577,402,24],[610,499,27],[726,487,18],[997,270,16],[1006,533,15],[636,193,28],[886,327,6],[1008,356,6],[1365,948,19],[1290,625,21],[802,734,19]]}
};

function portraitFrame(w,h,t,shot,eyes) {
  const {tall,pan,heightOffset,magnify}=shot;
  const pull=Math.max(0,magnify-1)*.58;
  const scale=h*((tall ? .69:1.06)+.012*Math.cos(t*.344)+pull)/1024;
  const x=w*(tall ? .51:.603)+(.013*Math.sin(t*.32)+.088*pan)*Math.min(w,h)-eyes[0]*scale;
  const y=-h*(.024+.009*Math.sin(.59*t)+.36*pull+.072*heightOffset);
  return {x,y,scale};
}

function createPortrait(refresh) {
  const layer=$("#portraitLayer"),slot=$("#portraitSlot"),canvas=$("#portraitWind");
  const lens=$("#focusKey"),brush=canvas.getContext("2d");
  const key=storageKey+":lens";
  let mode="auto",selected=false,focus=0,shown=false,last=null;
  let displayWidth=0,displayHeight=0,quality=-1;
  try {
    const saved=localStorage.getItem(key);
    if(saved==="close" || saved==="full") mode=saved;
  } catch {}
  function label() {
    lens.title=selected?"返回御剑全身 · Z":"查看高清近景 · Z";
    lens.setAttribute("aria-label",lens.title);
    lens.querySelector("b").textContent=selected?"全身":"近景";
    lens.setAttribute("aria-pressed",String(selected));
  }
  function choose(value,draw=true) {
    mode=value;
    selected=mode==="close";
    label();
    try {localStorage.setItem(key,mode);} catch {}
    if(draw) refresh();
  }
  function reset() {
    selected=mode==="close";
    focus=0;
    label();
  }
  function release() {
    layer.hidden=true;
    slot.replaceChildren();
    last=null;
    canvas.width=canvas.height=0;
    displayWidth=displayHeight=quality=0;
    shown=false;
    document.documentElement.classList.remove("in-portrait");
  }
  function frame(clock,dt,cast,calm) {
    const phase=clock%64;
    // 初次进入完整展示全身。很短的插入特写不重复入场，手动操作后锁定用户的选择。
    const close=mode==="close" || (mode==="auto" && !calm && phase>=21 && phase<30);
    if(close!==selected) {selected=close;label();}
    const target=Number(selected && !cast && (clock>=0 || calm));
    focus=calm?target:Math.max(0,Math.min(1,focus+Math.sign(target-focus)*dt/(cast ? .79:1.48)));
    return 1-easeRange(focus,.04,.5);
  }
  function present(w,h,t,shot,tier,entry,phase) {
    if(focus<=0) {
      if(shown) release();
      return;
    }
    if(!shown) {
      layer.hidden=false;
      shown=true;
      document.documentElement.classList.add("in-portrait");
    }
    if(last!==entry.portrait) {
      last=entry.portrait;
      slot.replaceChildren(last);
    }
    const spec=portraitSpecs[riders[entry.hero].id];
    const u=easeRange(focus,.35,.96);
    const pose=portraitFrame(w,h,t,shot,spec.eyes);
    const scale=pose.scale*(1+.07*(1-u));
    const x=pose.x-(scale-pose.scale)*spec.eyes[0];
    const y=pose.y-(scale-pose.scale)*spec.eyes[1];
    const opacity=u*easeRange(Math.abs(phase-.5),.035,.32);
    last.style.transform="translate3d("+x+"px,"+y+"px,0) scale("+scale+")";
    last.style.opacity=opacity;
    if(!brush) return;
    if(displayWidth!==w || displayHeight!==h || quality!==tier) {
      displayWidth=w;displayHeight=h;quality=tier;
      const max=[2200000,1750000,1440000,840000][tier];
      const ratio=Math.min(devicePixelRatio||1,Math.sqrt(max/(w*h)));
      canvas.width=Math.max(1,Math.round(w*ratio));
      canvas.height=Math.max(1,Math.round(h*ratio));
      brush.setTransform(canvas.width/w,0,0,canvas.height/h,0,0);
    }
    brush.clearRect(0,0,w,h);
    if(opacity>0) {
      brush.save();
      brush.translate(x,y);
      brush.scale(scale,scale);
      portraitBreeze(brush,t,opacity,tier,spec,riders[entry.hero].hue);
      brush.restore();
    }
    if(focus<1) portraitMist(brush,w,h,focus);
  }
  function zoom(){choose(selected?"full":"close");}
  lens.addEventListener("click",zoom);
  reset();
  return {frame,present,reset,release,zoom,
    full(){choose("full",false);},
    hold(){if(mode==="auto") choose(selected?"close":"full",false);},
    auto(){choose("auto");}};
}

// 风中发丝、珠坠反光和掠过扇沿的冰蝶单独作画。近景脸部始终采样原图。
function portraitBreeze(c,t,alpha,tier,spec,hue) {
  const {sin,cos,PI}=Math;
  c.globalCompositeOperation="lighter";
  function glint(x,y,size,power,glow) {
    c.globalAlpha=alpha*power;
    c.drawImage(glow,x-size,y-size,2*size,2*size);
    c.drawImage(glints.ice,x-size*1.4,y-1.4,2.8*size,2.8);
    c.drawImage(glints.ice,x-1.1,y-size*.9,2.2,size*1.8);
  }
  for(let i=0;i<spec.jewels.length;i++) {
    const [x,y,r]=spec.jewels[i];
    const power=(.5+.5*cos(t*(1.92+.13*i)+i*1.83))**14;
    glint(x,y,r,.052+.72*power,i%3 ? glints.ice:glints.gold);
  }
  for(let i=0;i<(tier===3 ? 6:13);i++) {
    const phase=t*1.12+i*.91;
    const origin=315+i*21;
    c.beginPath();
    c.moveTo(562,origin);
    for(let j=1;j<=29;j++) {
      const f=j/29,k=phase-7*f;
      const depth=1+.085*f*sin(k*.73);
      const x=562-714*f*depth;
      const y=origin+f*(66*sin(k)+45*cos(phase*.67-f*4))+52*sin(6*f+i*.094);
      c.lineTo(x,y);
    }
    c.globalAlpha=alpha*(.15+.07*cos(t+i));
    c.strokeStyle=i%3?hue:"#ffd5b0";
    c.lineWidth=i%4 ? .92:1.65;
    c.stroke();
  }
  for(let i=0;i<(tier===3?6:14);i++) {
    const life=(i*.618+t*(.073+.017*(i%3)))%1;
    const z=.75+.42*sin(PI*life+i);
    const x=1500-1700*life;
    const y=684+302*cos(i*2.4)+136*sin(3*life+i);
    if(Math.hypot(x-spec.eyes[0],y-spec.eyes[1])<262) continue;
    const radius=z*(5+3*(i%3));
    c.save();
    c.translate(x,y);
    c.rotate(t*.81+i+sin(7*life));
    c.scale(radius,radius*(.23+.77*cos(1.92*t+i)));
    c.globalAlpha=.53*alpha*sin(PI*life);
    c.fillStyle=i%3?"#c4ebff":"#ffc9c2";
    c.beginPath();
    c.moveTo(-1,0);
    c.bezierCurveTo(-.3,-.3,.4,-.97,1,-.43);
    c.quadraticCurveTo(.72,.72,-1,0);
    c.fill();
    c.restore();
  }
  const x=spec.eyes[0]+330+105*cos(t*.62),y=spec.eyes[1]+188+39*sin(1.24*t)+28*cos(t*.88);
  const r=1+.21*sin(t*1.85);
  c.translate(x,y);
  c.rotate(.36*sin(t*2)+.29);
  c.scale(r,r);
  c.globalAlpha=.42*alpha;
  c.drawImage(glints.ice,-53,-53,106,106);
  for(const side of [-1,1]) {
    c.save();
    c.scale(side*(.59+.4*cos(t*14+.5*sin(t))),1);
    c.globalAlpha=.78*alpha;
    c.fillStyle=hue;
    c.strokeStyle="#ffeddb";
    c.beginPath();
    c.moveTo(0,0);
    c.bezierCurveTo(4,-13,18,-17,25,-17);
    c.quadraticCurveTo(26,-5,11,1);
    c.bezierCurveTo(22,4,12,16,7,10);
    c.lineTo(0,0);c.fill();c.stroke();
    c.restore();
  }
}

function portraitMist(c,w,h,f) {
  const k=Math.sin(Math.PI*f)**3;
  c.save();
  c.globalCompositeOperation="lighter";
  c.globalAlpha=k*.88;
  c.translate(w*(.29+.57*f),h*.44);
  c.rotate(-.48);
  c.drawImage(glints.ice,-w*.47,-h,w*.94,2*h);
  c.drawImage(glints.gold,-h*.038,-h*1.7,h*.076,h*3.4);
  c.restore();
}
