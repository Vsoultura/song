"use strict";

// 两个景别分别绘制。全身用脚底坐标跟随飞剑，近景按人眼位置构图。
const frostArt={focus:[658,181],pin:[555,123],palm:[900,420],base:[646,1503]};

function buildFrost(T,map) {
  const group=new T.Group();
  const art=new T.Mesh(new T.PlaneGeometry(1024,1536),
    new T.MeshBasicMaterial({map,transparent:true,depthWrite:false,side:T.FrontSide}));
  const [cx,foot]=frostArt.base;
  const anchor=([x,y])=>new T.Vector3(x-cx,foot-y,0);
  const anchors={head:anchor(frostArt.focus),pin:anchor(frostArt.pin),palm:anchor(frostArt.palm)};
  art.position.set(512-cx,foot-768,0);
  art.renderOrder=4;
  group.add(art);
  function update(t,shot) {
    group.rotation.set(0,shot.orbit,.015*Math.sin(t*.77)-.028*shot.boost,"YXZ");
  }
  return {group,anchors,update};
}

function frostFrame(w,h,t,tall) {
  // 两眼中点在原图 (947,342)。上、下边界留在视窗外，竖屏下缘淡入云层。
  const drift=Math.sin(t*.32);
  const height=h*(tall ? .685:1.055)+h*.012*Math.cos(t*.344);
  const scale=height/1024;
  return {x:w*(tall ? .51:.604)+drift*.013*Math.min(w,h)-947*scale,
    y:-h*(.024+.009*Math.sin(.59*t)),scale};
}

function createFrost(refresh) {
  const layer=$("#frostLayer"),portrait=$("#frostPortrait"),dial=$("#frostKey");
  const lens=$("#frostLens"),controls=$("#flightControls"),canvas=$("#frostWind");
  const brush=canvas.getContext("2d");
  const entry={image:new Image(),asset:"frost",hero:0,form:0};
  const key=storageKey+":frost-v1";
  let enabled=true,near=true,loaded=false,requested=false,failed=false;
  let focus=0,manual=false,shown=false,ready=false,active=false;
  let displayWidth=0,displayHeight=0,quality=-1;
  try {
    const pref=localStorage.getItem(key);
    if(pref) {
      enabled=pref!=="classic";
      near=pref!=="flight";
    }
  } catch {}
  function label() {
    controls.classList.toggle("frost",enabled && !failed);
    dial.hidden=failed;
    dial.querySelector("b").textContent=enabled?"原画":"霜华";
    dial.title=enabled?"切换至经典原画 · H":"切换至霜华 · H";
    dial.setAttribute("aria-label",dial.title);
    lens.title=near?"切换至御剑全身 · Z":"切换至高清近景 · Z";
    lens.setAttribute("aria-label",lens.title);
    lens.querySelector("b").textContent=near?"御剑":"近景";
    lens.setAttribute("aria-pressed",String(near));
  }
  function save() {
    try {localStorage.setItem(key,enabled ? (near?"portrait":"flight"):"classic");} catch {}
    label();
  }
  function preload() {
    if(!enabled || requested || failed) return;
    requested=true;
    entry.image.src="assets/frost/flight.png";
    portrait.src="assets/frost/portrait.png";
    entry.image.decode().then(()=>{
      loaded=true;
      refresh();
    },()=>{
      failed=true;
      label();
      refresh();
      toast("霜华载入失败，已切换至经典原画");
    });
    portrait.decode().then(()=>{
      ready=true;
      refresh();
    },()=>{
      lens.hidden=true;
      near=false;
      label();
      toast("近景载入失败，保留御剑画面");
    });
  }
  function toggle() {
    if(failed) return;
    enabled=!enabled;
    manual=true;
    preload();
    save();
    refresh();
  }
  function zoom() {
    if(lens.hidden) return;
    near=!near;
    manual=true;
    save();
    refresh();
  }
  function reset(animated) {
    manual=!animated;
    focus=near && !animated ? 1:0;
  }
  function release() {
    layer.hidden=true;
    canvas.width=canvas.height=0;
    displayWidth=displayHeight=quality=0;
    active=shown=false;
    document.documentElement.classList.remove("in-portrait");
  }
  function frame(clock,dt,cast,three,calm) {
    active=enabled && loaded && !three && !failed;
    if(!active) {
      if(shown) release();
      return null;
    }
    // 入场一次，选定景别保持不变。施法退出后自动回到之前的景别。
    const target=Number(ready && near && (manual || calm || clock>7.25) && !cast);
    focus=calm ? target:Math.max(0,Math.min(1,focus+Math.sign(target-focus)*dt/(cast ? .78:1.48)));
    return entry;
  }
  function present(w,h,t,shot,tier) {
    const show=active && focus>0 && ready;
    if(!show) {
      if(shown) release();
      return;
    }
    if(!shown) {
      layer.hidden=false;
      shown=true;
      document.documentElement.classList.add("in-portrait");
    }
    const u=easeRange(focus,.36,.96);
    const pose=frostFrame(w,h,t,shot.tall);
    const scale=pose.scale*(1+.07*(1-u));
    const x=pose.x-(scale-pose.scale)*947, y=pose.y-(scale-pose.scale)*342;
    portrait.style.transform="translate3d("+x+"px,"+y+"px,0) scale("+scale+")";
    portrait.style.opacity=u;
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
    if(u>0) {
      brush.save();
      brush.translate(x,y);
      brush.scale(scale,scale);
      frostBreeze(brush,t,u,tier);
      brush.restore();
    }
    if(focus<1) frostMist(brush,w,h,focus);
  }
  dial.addEventListener("click",toggle);
  lens.addEventListener("click",zoom);
  label();
  return {preload,frame,present,toggle,zoom,reset,release,
    get enabled(){return enabled && !failed;},
    get visibility(){return active ? 1-easeRange(focus,.04,.5):1;}};
}

// 风中发丝、珠坠反光和掠过扇沿的冰蝶单独作画。近景脸部始终采样原图。
function frostBreeze(c,t,alpha,tier) {
  const {sin,cos,PI}=Math;
  c.globalCompositeOperation="lighter";
  function glint(x,y,size,power,glow) {
    c.globalAlpha=alpha*power;
    c.drawImage(glow,x-size,y-size,2*size,2*size);
    c.drawImage(glints.ice,x-size*1.4,y-1.4,2.8*size,2.8);
    c.drawImage(glints.ice,x-1.1,y-size*.9,2.2,size*1.8);
  }
  for(let i=0;i<frostJewels.length;i++) {
    const [x,y,r]=frostJewels[i];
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
    c.strokeStyle=i%3?"#bccfff":"#ffd5b0";
    c.lineWidth=i%4 ? .92:1.65;
    c.stroke();
  }
  for(let i=0;i<(tier===3?6:14);i++) {
    const life=(i*.618+t*(.073+.017*(i%3)))%1;
    const z=.75+.42*sin(PI*life+i);
    const x=1500-1700*life;
    const y=684+302*cos(i*2.4)+136*sin(3*life+i);
    if(Math.hypot(x-947,y-355)<262) continue;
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
  const x=1297+127*cos(t*.62),y=518+39*sin(1.24*t)+28*cos(t*.88);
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
    c.fillStyle="#7bbdff";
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

const frostJewels=[[577,402,24],[610,499,27],[726,487,18],[997,270,16],[1006,533,15],
  [636,193,28],[886,327,6],[1008,356,6],[1365,948,19],[1290,625,21],[802,734,19]];

function frostMist(c,w,h,f) {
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
