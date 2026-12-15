"use strict";

// 在浏览器里绘制，不向外部服务发送收藏、演唱记录或昵称。
async function poster(source) {
  const labels = {sung:"本场已唱",queue:"待唱歌单",favorites:"我的收藏"};
  const keys = Object.keys(labels).filter(key=>state[key].length);
  if (!keys.length) {
    show("歌单海报",`<p>先收藏或点一首歌，就可以把歌单做成海报。</p>
      ${action("all","去选歌","music","primary pill")}`,true);
    return;
  }
  const selected = source || keys[0];
  const names = state[selected].slice();
  show("歌单海报",`<div class="sources">${keys.map(key=>
    action("posterSource",labels[key],"",key===selected?"active":"",key)).join("")}</div>
    <div id="print" role="status">正在绘制海报…</div>`,true);
  const preview = $("#print");
  const art = new Image();
  art.src = "assets/moon.webp";
  const fonts = [document.fonts.load("60px Brush"), document.fonts.load("40px Verse")];
  await Promise.allSettled([art.decode(),...fonts]);
  if (!preview.isConnected || !panel.open) return;
  const title = labels[selected];
  const day = dayStamp();

  function renderPoster(withImage) {
    const canvas = document.createElement("canvas");
    const width = canvas.width = 1080;
    const columns = names.length > 12 ? 2 : 1;
    const step = columns===1?92:80;
    const rows = Math.ceil(names.length/columns);
    const h = canvas.height = Math.max(1320,760+rows*step);
    const ctx = canvas.getContext("2d");
    const base = ctx.createLinearGradient(0,0,0,h);
    base.addColorStop(0,"#41305d");
    base.addColorStop(.4,"#191b3a");
    base.addColorStop(1,"#0c1023");
    ctx.fillStyle = base;
    ctx.fillRect(0,0,width,h);
    if (withImage) {
      const scaled = art.naturalWidth*600/art.naturalHeight;
      ctx.drawImage(art,width-scaled,0,scaled,600);
      const fade = ctx.createLinearGradient(0,250,0,600);
      fade.addColorStop(0,"rgba(25,27,58,0)");
      fade.addColorStop(1,"#191b3a");
      ctx.fillStyle = fade;
      ctx.fillRect(0,250,width,350);
      ctx.fillStyle = "#191b3a";
      ctx.fillRect(0,600,width,h-600);
    }
    ctx.strokeStyle = "#e4bca583";
    ctx.lineWidth = 2;
    ctx.strokeRect(26,26,width-52,h-52);
    ctx.fillStyle = "#ffcfcd";
    ctx.font = "34px Georgia, serif";
    ctx.fillText(day.replaceAll("-","  ·  "),72,108);
    ctx.fillStyle = "#fff4df";
    ctx.font = "72px Brush, serif";
    ctx.fillText("央央大宝歌单",68,209);
    ctx.textAlign = "center";
    ctx.font = "600 42px Verse, serif";
    ctx.fillStyle = "#ffcad9";
    ctx.fillText(`—　${title} · ${names.length} 首　—`,540,562);
    const colWidth = 924/columns;
    const top = 655+Math.max(0,(h-760-rows*step)*.34);
    names.forEach((name,i)=>{
      const x = 78+(i%columns)*colWidth;
      const y = top+Math.floor(i/columns)*step;
      ctx.textAlign = "left";
      ctx.fillStyle = "#d1aec3";
      ctx.font = "italic 30px Georgia, serif";
      ctx.fillText(String(i+1).padStart(2,"0"),x+10,y);
      ctx.font = columns===1?"600 44px Verse, serif":"600 38px Verse, serif";
      ctx.fillStyle = "#fff3f2";
      ctx.fillText(name,x+91,y,colWidth-112);
      ctx.fillStyle = "#efdef229";
      ctx.fillRect(x+8,y+24,colWidth-32,1);
    });
    ctx.textAlign="center";
    ctx.font = "600 32px Verse, serif";
    ctx.fillStyle = "#f6c2cf";
    ctx.fillText("一曲入梦，邀君共赏",540,h-84);
    return canvas.toDataURL("image/png");
  }

  try {
    let png;
    try {
      png = renderPoster(art.naturalWidth>0);
    } catch {
      // 本地文件模式下浏览器可能限制跨源画布导出。
      png = renderPoster(false);
    }
    const img = new Image();
    img.alt = title+"海报";
    img.src = png;
    const download = document.createElement("a");
    download.href = png;
    download.download = `央央大宝歌单-${title}-${day}.png`;
    download.className = "primary pill";
    download.textContent = "保存海报";
    preview.replaceChildren(img,download);
  } catch {
    preview.textContent="当前浏览器暂时无法绘制海报，可以在点歌队列中复制本场歌单。";
  }
}
