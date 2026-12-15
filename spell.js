"use strict";

// 离屏绘制一次。近景剑身留出深蓝底色，方便直播缩放后仍能读清歌名。
function swordArt(small) {
  const tile=document.createElement("canvas");
  tile.width=small ? 150:900;
  tile.height=small ? 24:144;
  const c=tile.getContext("2d");
  c.scale(tile.width/600,tile.width/600);
  c.translate(0,48);
  function fill(path,paint,edge,line=1) {
    const p=new Path2D(path);
    c.fillStyle=paint;
    c.fill(p);
    if (!edge) return;
    c.lineWidth=line;
    c.strokeStyle=edge;
    c.stroke(p);
  }
  function metal(r,colors) {
    const g=c.createLinearGradient(0,-r,0,r);
    colors.forEach((col,i)=>g.addColorStop(i/(colors.length-1),col));
    return g;
  }
  const ice=metal(29,["#ffffff","#74edff","#206599","#85edff","#ffffff"]);
  const gold=metal(35,["#ffe6a8","#b18248","#fff1bd","#906138","#fff5c6"]);
  c.shadowBlur=small ? 2:10;
  c.shadowColor="#44dfff";
  fill("M106 -24 L487 -24 Q531 -24 597 0 Q531 24 487 24 H106Z",ice,"#d8fcff",1.5);
  c.shadowBlur=0;
  fill("M107 -20 L497 -20 L578 0 L497 20 H107Z",small ? "#c8f9ff":metal(22,["#37759c","#113968","#102c52","#114562","#478cab"]));
  fill("M14 -5 H97 V5 H14Z",metal(6,["#ffe99d","#234963","#ffe99d"]));
  fill("M3 0 16 -10 26 0 16 10Z",gold,"#ffd98e");
  for (let x=27;x<90;x+=9) fill("M"+x+" -6 l6 12 h2 l-6 -12Z",gold);
  for (const side of [1,-1]) {
    c.save();
    c.scale(1,side);
    fill("M78 0 C83 -11 90 -10 68 -40 Q97 -38 117 -17 Q128 -13 169 -17 Q141 -8 109 -9 L98 0Z",gold,"#ffe5aa");
    fill("M83 -31 Q103 -27 117 -14 Q96 -15 83 -31Z","#135777","#ffffdd");
    fill("M109 -13 Q144 -10 166 -2 L120 -5 101 0Z","#91faff");
    fill("M488 -16 579 0 545 0Z","#92dff4");
    c.restore();
  }
  fill("M69 0 100 -21 141 0 100 21Z",gold,"#fff7da");
  fill("M81 0 100 -14 124 0 100 14Z","#075479","#fff5c0",2);
  fill("M88 0 100 -7 113 0 100 7Z","#99feff");
  fill("M494 0 510 -5 550 0 510 5Z",gold);
  return tile;
}

// 法阵、远处飞剑及带字的前景剑都由直播页的时钟驱动。
function createSpell() {
  const tau=Math.PI*2;
  const names=$("#spellTitles");
  const cycle=8.4;
  let small,blade,page=0,advance=false,age=0,perPage=12,paused=false;
  let sheet,sheetPage,sheetLength,sheetSpace,sheetRows;
  const count=()=>Math.ceil(songs.length/perPage);
  function titles() {
    names.textContent=songs.slice(page*perPage,(page+1)*perPage).map(s=>s.title).join("、");
  }
  function open(tall) {
    const start=(page+Number(advance))%count()*perPage;
    advance=false;
    perPage=tall ? 8:12;
    page=Math.floor(start/perPage)%count();
    age=0;
    paused=false;
    names.hidden=false;
    titles();
    small ||= swordArt(true);
    blade ||= swordArt(false);
  }
  function move(d) {
    page=(page+d+count())%count();
    age=0;
    titles();
  }
  function close() {
    names.hidden=true;
    advance=true;
  }
  function release() {
    if(sheet) sheet.width=sheet.height=0;
    sheet=null;
  }
  function update(dt,tall) {
    const n=tall ? 8:12;
    if (perPage!==n) {
      page=Math.floor(page*perPage/n);
      perPage=n;
      titles();
    }
    if (!paused) {
      age+=dt;
      if (age>=cycle) move(1);
    }
  }
  function backdrop(ctx,w,h,t,k,tall,origin,tier) {
    const size=Math.min(h*(tall ? .245:.436),w*.423);
    ctx.save();
    ctx.globalCompositeOperation="source-over";
    ctx.globalAlpha=.74*k;
    ctx.fillStyle="#030b26";
    ctx.fillRect(0,0,w,h);
    ctx.translate(w*.5,h*(tall ? .264:.459));
    ctx.globalCompositeOperation="lighter";
    ctx.globalAlpha=.74*k;
    ctx.drawImage(glints.ice,-size*1.62,-size*1.62,size*3.24,size*3.24);
    ctx.scale(size*k,size*k);
    ctx.rotate(-.098*t);
    for (const r of [1,.979,.844,.65]) {
      ctx.globalAlpha=.63*k;
      ctx.beginPath();
      ctx.arc(0,0,r,0,tau);
      ctx.lineWidth=.003;
      ctx.strokeStyle=r>.9 ? "#efb968":"#7ddbff";
      ctx.stroke();
    }
    ctx.beginPath();
    for (let i=0;i<96;i++) {
      ctx.moveTo(.955,0);
      ctx.lineTo(i%4 ? .94:.885,0);
      if (i%8===0) {
        ctx.moveTo(.38,0);
        ctx.bezierCurveTo(.62,-.13,.72,-.092,.943,0);
        ctx.bezierCurveTo(.72,.092,.62,.13,.38,0);
        ctx.moveTo(.85,0);ctx.lineTo(.865,.022);ctx.lineTo(.91,0);ctx.lineTo(.865,-.022);ctx.closePath();
      }
      ctx.rotate(tau/96);
    }
    ctx.globalAlpha=.66*k;
    ctx.strokeStyle="#e7bc83";
    ctx.stroke();
    ctx.rotate(.24*t);
    ctx.globalAlpha=.58*k;
    for (let i=0;i<24;i++) {
      ctx.rotate(tau/24);
      ctx.drawImage(small,.511,-.024,.306,.048);
    }
    ctx.restore();

    // 由掌心朝视野外飞出。近镜头的飞剑更快，带出细长冰蓝尾迹。
    ctx.save();
    ctx.translate(origin.x,origin.y);
    ctx.globalCompositeOperation="lighter";
    for (let i=0;i<96-16*tier;i++) {
      const f=(i*.617+t*(.166+i%5*.024))%1;
      const d=(.026+f/(1.35-f))*k;
      const a=i*2.401+.078*t, r=Math.min(w,h)*d;
      const len=Math.min(w,h)*(.041+d*.145);
      ctx.save();
      ctx.rotate(a);
      ctx.globalAlpha=k*Math.sin(f*Math.PI)*.45;
      ctx.drawImage(glints.ice,r-len*1.9,-len*.033,len*3,len*.066);
      ctx.drawImage(small,r,-len*.08,len,len*.16);
      ctx.restore();
    }
    ctx.restore();
  }

  // 先在同一张图上排好本页剑身和歌名。每帧只变换位置和角度，辉光仍独立闪动。
  function typeset(length,space,tall,depth) {
    if(sheet && sheetPage===page && sheetLength===length && sheetSpace===space && sheetRows===perPage) return;
    sheet ||= document.createElement("canvas");
    const width=Math.min(900,Math.ceil(length*Math.max(1.25,devicePixelRatio||1)));
    const height=Math.ceil(width*depth);
    if(sheet.width!==width) sheet.width=width;
    if(sheet.height!==height*perPage) sheet.height=height*perPage;
    const ink=sheet.getContext("2d");
    ink.clearRect(0,0,sheet.width,sheet.height);
    ink.textAlign="center";
    ink.textBaseline="middle";
    ink.fillStyle="#fff5d9";
    for(let i=0;i<perPage;i++) {
      const song=songs[page*perPage+i];
      if(!song) break;
      const side=i%2 ? 1:-1;
      ink.save();
      ink.translate(width/2,height*(i+.5));
      ink.scale(side,1);
      ink.drawImage(blade,-width/2,-height/2,width,height);
      ink.scale(side,1);
      const fs=Math.min(width*(tall ? .098:.068),width*.52/song.title.length,space*.51*width/length);
      ink.font='600 '+fs+'px Verse,"Songti SC",serif';
      ink.shadowBlur=4;
      ink.shadowColor="#091638";
      ink.fillText(song.title,side*width*.041,fs*.037,width*.55);
      ink.restore();
    }
    sheetPage=page;
    sheetLength=length;
    sheetSpace=space;
    sheetRows=perPage;
  }
  function foreground(ctx,w,h,t,k,tall,origin) {
    if (k<=0) return;
    const rows=perPage/2;
    const inset=tall ? w*.012:Math.max(41,w*.035);
    const length=tall ? w*.478:Math.min(w*.315,h*.702);
    const space=h*(tall ? .403:.80)/rows;
    const top=h*(tall ? .545:.085);
    const calm=reducedMotion.matches;
    const depth=tall ? .224:.17;
    typeset(length,space,tall,depth);
    const rowPixels=sheet.height/perPage;
    ctx.save();
    ctx.globalCompositeOperation="source-over";
    for (let i=0;i<perPage;i++) {
      const song=songs[page*perPage+i];
      if (!song) break;
      const side=i%2 ? 1:-1, row=Math.floor(i/2);
      const flight=calm || paused ? 1:easeRange(age,.035*row,.035*row+.48)*(1-easeRange(age,cycle-.46,cycle));
      const reveal=flight*easeRange(k,.12+.047*row,.72+.047*row);
      if (!reveal) continue;
      const bend=(row+.5)/rows-.5;
      const bob=calm ? 0:Math.sin(1.62*t+i*.8);
      const target=w*.5-inset-length*.5-(tall?0:.042*w*bend*bend*4);
      const x=origin.x*(1-reveal)+(w*.5+side*target)*reveal;
      const y=origin.y*(1-reveal)+(top+space*(row+.5+.035*bob))*reveal;
      const size=length*(.17+.83*reveal);
      const angle=side*(tall ? 0:.26*bend+.012*bob);
      ctx.save();
      ctx.globalAlpha=reveal;
      ctx.translate(x,y);
      ctx.rotate(angle);
      ctx.drawImage(sheet,0,i*rowPixels,sheet.width,rowPixels,-size/2,-size*depth*.5,size,size*depth);
      const twinkle=.24+.28*Math.cos(i*2.68+t*2.05);
      if (twinkle>0) {
        ctx.scale(side,1);
        ctx.globalAlpha=twinkle*reveal;
        ctx.globalCompositeOperation="lighter";
        ctx.drawImage(glints.ice,-size*.424,-size*.09,size*.18,size*.18);
        ctx.drawImage(glints.ice,-size*.453,-size*.005,size*.24,size*.01);
        ctx.drawImage(glints.ice,-size*.338,-size*.088,size*.009,size*.176);
        ctx.globalAlpha=reveal;
        ctx.globalCompositeOperation="source-over";
      }
      ctx.restore();
    }
    ctx.globalAlpha=k;
    ctx.translate(w*.5,h*.962);
    const gap=Math.min(17,w*.044,w*.7/count());
    for (let i=0;i<count();i++) {
      ctx.save();
      ctx.translate((i-(count()-1)*.5)*gap,0);
      ctx.rotate(Math.PI/4);
      ctx.fillStyle=i===page ? "#ffe3a3":"#b5e7ff70";
      const r=i===page ? 3.5:1.65;
      ctx.fillRect(-r,-r,r*2,r*2);
      ctx.restore();
    }
    if (paused) {
      ctx.fillStyle="#ffe3a3";
      ctx.fillRect(count()*gap*.5+9,-4,2,8);
      ctx.fillRect(count()*gap*.5+14,-4,2,8);
    }
    ctx.restore();
  }
  return {open,close,update,move,backdrop,foreground,release,pause(){paused=!paused;}};
}
