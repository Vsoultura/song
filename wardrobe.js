"use strict";

const riders=[
  {id:"moon",name:"月华",hue:"#b6e9ff"},
  {id:"rose",name:"绯凰",hue:"#ffc797"},
  {id:"jade",name:"青筠",hue:"#8affdd"},
  {id:"iris",name:"星阑",hue:"#d6b9ff"},
  {id:"peach",name:"桃夭",hue:"#ffbfaa"},
  {id:"frost",name:"霜华",hue:"#9ccaff"}
];
const swordForms=[
  {name:"御风",view:"R",hint:"右向巡航"},
  {name:"回澜",view:"L",hint:"左向侧飞"},
  {name:"倚剑",view:"S",hint:"侧坐赏月"},
  {name:"凌霄",view:"R",hint:"仰拍攀升"},
  {name:"逐电",view:"L",hint:"俯身疾掠"},
  {name:"破云",view:"R",hint:"迎面穿云"},
  {name:"飞花",view:"L",hint:"拂袖唤花"}
];

// 点击一次前进一步；鼠标滚轮、触摸旋转和方向键都能正反向选择。
// 控件放在直播画布内，自己处理的输入不传给歌单滚动。
function flightDial(button,items,change) {
  const marks=button.querySelector(".dial-marks");
  const pitch=360/items.length;
  for(let i=0;i<items.length;i++) {
    const dot=document.createElement("i");
    dot.style.setProperty("--bearing",pitch*i+"deg");
    marks.append(dot);
  }
  let drag=null,blockClick=false,lastWheel=-Infinity,angle=0;
  function angleAt(e) {
    const b=button.getBoundingClientRect();
    const x=e.clientX-b.left-b.width/2,y=e.clientY-b.top-b.height/2;
    return Math.hypot(x,y)<b.width*.16 ? null:Math.atan2(y,x)*180/Math.PI;
  }
  function step(amount) {
    angle+=amount;
    change(amount);
  }
  button.addEventListener("click",e=>{
    if(!blockClick || !e.detail) step(1);
    blockClick=false;
  });
  button.addEventListener("pointerdown",e=>{
    if(!e.isPrimary || e.button!==0) return;
    blockClick=false;
    drag={id:e.pointerId,x:e.clientX,y:e.clientY,last:angleAt(e),delta:0};
    button.setPointerCapture(e.pointerId);
  });
  button.addEventListener("pointermove",e=>{
    if(!drag || e.pointerId!==drag.id) return;
    const a=angleAt(e);
    if(a!==null && drag.last!==null) drag.delta+=(a-drag.last+540)%360-180;
    drag.last=a;
    if(!blockClick && Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<6) return;
    const steps=Math.round(drag.delta/pitch);
    if(steps) {
      blockClick=true;
      drag.delta-=steps*pitch;
      step(steps);
    }
  });
  button.addEventListener("lostpointercapture",()=>{drag=null;});
  button.addEventListener("wheel",e=>{
    if(e.ctrlKey) return;
    e.preventDefault();
    e.stopPropagation();
    const d=Math.abs(e.deltaY)>=Math.abs(e.deltaX) ? e.deltaY:e.deltaX;
    if(d && performance.now()-lastWheel>=185) {
      lastWheel=performance.now();
      step(Math.sign(d));
    }
  },{passive:false});
  button.addEventListener("keydown",e=>{
    if(!["ArrowRight","ArrowDown","ArrowLeft","ArrowUp"," "].includes(e.key)) return;
    e.preventDefault();e.stopPropagation();
    if(!e.repeat) step(["ArrowLeft","ArrowUp"].includes(e.key) ? -1:1);
  });
  const label=button.getAttribute("aria-label");
  return i=>{
    // 存档恢复和下载失败回退也要让高亮刻度对准正上方。
    angle=i+items.length*Math.round((angle-i)/items.length);
    marks.style.setProperty("--angle",angle*pitch+"deg");
    const {name,hint}=items[i];
    const value=name+(hint ? " · "+hint:"");
    button.setAttribute("aria-label",label+"，当前"+value+"，"+(i+1)+"/"+items.length);
    button.querySelector("b").textContent=name;
    for(let j=0;j<items.length;j++) marks.children[j].classList.toggle("selected",(j+i)%items.length===0);
  };
}

// 每次提交的是成对的全身与近景，选角未完成前保持上一位。
// 常驻仅当前角色；另缓存最多三个最近使用的文件。换装中以最新请求为准。
function createWardrobe(refresh,prepare,onPose) {
  const controls=$("#flightControls"),status=$("#flightStatus");
  const headshot=$("#riderKey canvas").getContext("2d");
  const key=storageKey+":cast-v2";
  const cache=new Map();
  let initial=[5,0];
  try {
    const [hero,form]=JSON.parse(localStorage.getItem(key)||"[]");
    if(Number.isInteger(hero) && riders[hero] && Number.isInteger(form) && swordForms[form]) initial=[hero,form];
  } catch {}
  let current=null,wanted={hero:initial[0],form:initial[1]},ready=null;
  let version=0,progress=1,active=false,settle=0,loading=false;
  const updateHero=flightDial($("#riderKey"),riders,n=>choose(n,0));
  const updateForm=flightDial($("#stanceKey"),swordForms,n=>choose(0,n));

  function load(url) {
    const hit=cache.get(url);
    if(hit) {
      cache.delete(url);
      cache.set(url,hit);
      return hit;
    }
    const img=new Image();
    img.alt="";
    img.decoding="async";
    img.src=url;
    const task=img.decode().then(()=>{
      if(!img.naturalWidth) throw new Error(url);
      return img;
    });
    cache.set(url,task);
    if(cache.size>5) cache.delete(cache.keys().next().value);
    task.catch(()=>{if(cache.get(url)===task) cache.delete(url);});
    return task;
  }
  function label({hero,form}) {
    updateHero(hero);
    updateForm(form);
    controls.style.setProperty("--jade",riders[hero].hue);
    status.textContent=riders[hero].name+" · "+swordForms[form].name;
  }
  function commit() {
    current=wanted=ready;
    ready=null;
    const {hero,form,portrait}=current;
    const [x,y]=portraitSpecs[riders[hero].id].eyes;
    if(headshot) {
      headshot.clearRect(0,0,144,144);
      headshot.drawImage(portrait,x-290,y-285,580,580,0,0,144,144);
    }
    try {localStorage.setItem(key,JSON.stringify([hero,form]));} catch {}
    controls.removeAttribute("aria-busy");
  }
  function select(hero,form,instant=false) {
    const ticket=++version;
    const name=riders[hero].id,asset=name+swordForms[form].view;
    loading=true;
    wanted={hero,form};
    ready=null;
    prepare(null);
    label(wanted);
    controls.setAttribute("aria-busy","true");
    clearTimeout(settle);
    if(instant) request(); else settle=setTimeout(request,90);
    async function request() {
      try {
        const [image,portrait]=await Promise.all([
          load("assets/flight/"+asset+".png"),load("assets/portraits/"+name+".png")
        ]);
        if(ticket!==version) return;
        ready={hero,form,asset,image,portrait};
        loading=false;
        if(!current || instant || reducedMotion.matches || !active) {
          progress=1;
          commit();
        } else {
          if(current.asset!==asset) prepare(ready);
          if(progress===1) progress=0;
        }
        refresh();
      } catch (error) {
        if(ticket!==version) return;
        loading=false;
        ready=null;
        controls.removeAttribute("aria-busy");
        if(current) label(wanted=current);
        else if(hero!==0 || form!==0) return select(0,0,true);
        toast("原画读取失败，请重新选择");
        console.warn(error);
      }
    }
  }
  function choose(dh,df) {
    const hero=(wanted.hero+dh+riders.length)%riders.length;
    const form=(wanted.form+df+swordForms.length)%swordForms.length;
    if(df) onPose();
    select(hero,form);
  }
  function reverse() {
    const next=[1,0,1,4,3,6,5][wanted.form];
    onPose();
    select(wanted.hero,next);
  }
  function preload() {
    if(!current && !loading) select(wanted.hero,wanted.form,true);
  }
  function frame(dt) {
    if(reducedMotion.matches) {
      progress=1;
      if(ready) commit();
    } else if(progress<1) {
      const before=progress;
      progress=Math.min(1,progress+dt/.91);
      if(before<.5 && progress>=.5 && ready) commit();
      if(progress===1 && ready) progress=0;
    }
    return current;
  }
  function stop() {
    active=false;
    clearTimeout(settle);
    version++;
    loading=false;
    progress=1;
    if(ready) commit();
    cache.clear();
    if(current) wanted=current;
    controls.removeAttribute("aria-busy");
  }
  return {preload,start(){active=true;preload();},stop,frame,reverse,next(){choose(1,0);},
    get phase(){return progress;}};
}
