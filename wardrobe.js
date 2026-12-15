"use strict";

const riders=[
  {id:"moon",name:"月华",hue:"#b6e9ff"},
  {id:"rose",name:"绯凰",hue:"#ffc797"},
  {id:"jade",name:"青筠",hue:"#8affdd"},
  {id:"iris",name:"星阑",hue:"#d6b9ff"},
  {id:"peach",name:"桃夭",hue:"#ffbfaa"}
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
  const label=button.querySelector("small").textContent;
  return i=>{
    // 存档恢复和下载失败回退也要让高亮刻度对准正上方。
    angle=i+items.length*Math.round((angle-i)/items.length);
    marks.style.setProperty("--angle",angle*pitch+"deg");
    const {name,hint}=items[i];
    const value=name+(hint ? " · "+hint:"");
    button.title=value+"｜点击"+label+"，旋转或滚轮前后选择";
    button.setAttribute("aria-label",label+"，当前"+value+"，"+(i+1)+"/"+items.length);
    button.querySelector("b").textContent=name;
    for(let j=0;j<items.length;j++) marks.children[j].classList.toggle("selected",(j+i)%items.length===0);
  };
}

function createWardrobe(refresh) {
  const controls=$("#flightControls"),status=$("#flightStatus");
  const headshot=$("#riderKey canvas").getContext("2d");
  const cache=new Map();
  const key=storageKey+":flight";
  const original=new Image();
  const initial={hero:0,form:0,asset:"moonR",image:original};
  let current=initial,wanted=initial,ready=null,progress=1,active=false;
  let version=0,booted=false,preheat=0,settle=0;
  const updateHero=flightDial($("#riderKey"),riders,n=>choose(n,0));
  const updateForm=flightDial($("#stanceKey"),swordForms,n=>choose(0,n));
  function nameOf(hero,form) {return riders[hero].id+swordForms[form].view;}
  // 通过脚本按需载入 WebP，file:// 离线打开也能供 WebGL 采样。
  function load(asset) {
    if(asset==="moonR") return Promise.resolve(original);
    if(asset===current.asset) return Promise.resolve(current.image);
    if(cache.has(asset)) return cache.get(asset);
    const task=new Promise((resolve,reject)=>{
      const script=document.createElement("script");
      script.src="assets/robes/"+asset+".js?v=15";
      const timeout=setTimeout(fail,14000);
      function fail() {
        clearTimeout(timeout);
        script.remove();
        reject(new Error(asset));
      }
      script.onerror=fail;
      script.onload=()=>{
        if(!script.portrait) return fail();
        const img=new Image();
        img.onload=()=>{clearTimeout(timeout);resolve(img);};
        img.onerror=fail;
        img.src=script.portrait;
        script.remove();
        delete script.portrait;
      };
      document.head.append(script);
    });
    cache.set(asset,task);
    task.catch(()=>{if(cache.get(asset)===task) cache.delete(asset);});
    if(cache.size>3) cache.delete(cache.keys().next().value);
    return task;
  }
  function warm() {
    clearTimeout(preheat);
    if(!active) return;
    preheat=setTimeout(()=>{
      if(!active || document.hidden || navigator.connection?.saveData || wanted!==current) return;
      load(nameOf((current.hero+1)%riders.length,current.form));
      load(nameOf(current.hero,(current.form+1)%swordForms.length));
    },850);
  }
  function label({hero,form}) {
    updateHero(hero);
    updateForm(form);
    controls.style.setProperty("--jade",riders[hero].hue);
    status.textContent=riders[hero].name+" · "+swordForms[form].name;
  }
  function portrait() {
    if(!current.image.naturalWidth || !headshot) return;
    const {focus}=riderArt(current.asset);
    const [x,y]=focus, r=151;
    headshot.clearRect(0,0,144,144);
    headshot.drawImage(current.image,x-r,y-r,r*2,r*2,0,0,144,144);
  }
  function select(hero,form,instant=false) {
    const ticket=++version,asset=nameOf(hero,form);
    wanted={hero,form,asset};
    ready=null;
    label(wanted);
    controls.setAttribute("aria-busy","true");
    clearTimeout(settle);
    if(instant) request();
    else settle=setTimeout(request,85);
    // 快速拨过多个刻度时合并请求，旧请求晚到也不能覆盖最后一次选择。
    function request() {
      load(asset).then(image=>{
        if(ticket!==version) return;
        ready={hero,form,asset,image};
        controls.removeAttribute("aria-busy");
        if(instant || reducedMotion.matches || !active || (hero===current.hero && form===current.form)) {
          progress=1;
          commit();
          refresh();
        } else if(progress===1) progress=0;
      },()=>{
        if(ticket!==version) return;
        controls.removeAttribute("aria-busy");
        wanted=current;
        label(current);
        toast("人物载入失败，请再试一次");
      });
    }
  }
  function choose(dh,df) {
    const hero=(wanted.hero+dh+riders.length)%riders.length;
    const form=(wanted.form+df+swordForms.length)%swordForms.length;
    select(hero,form);
  }
  function commit() {
    current=wanted=ready;
    ready=null;
    portrait();
    try {localStorage.setItem(key,JSON.stringify([current.hero,current.form]));} catch {}
    warm();
  }
  function preload() {
    if(booted) return;
    booted=true;
    original.onload=()=>{if(current===initial) portrait();refresh();};
    original.src=moonSilk;
    label(initial);
    try {
      const [hero,form]=JSON.parse(localStorage.getItem(key)||"[0,0]");
      if(Number.isInteger(hero) && riders[hero] && Number.isInteger(form) && swordForms[form] && (hero||form)) {
        select(hero,form,true);
      }
    } catch {}
  }
  function frame(dt) {
    if(reducedMotion.matches) {
      progress=1;
      if(ready) commit();
    } else if(progress<1) {
      const before=progress;
      progress=Math.min(1,progress+dt/.82);
      if(before<.5 && progress>=.5 && ready) commit();
      if(progress===1 && ready) progress=0;
    }
    return current;
  }
  function start() {active=true;warm();}
  function stop() {
    active=false;
    clearTimeout(preheat);
    progress=1;
    if(ready) commit();
    cache.clear();
  }
  return {preload,start,stop,frame,get phase(){return progress;}};
}
