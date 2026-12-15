"use strict";

// 首页在左侧滚动显示搜索结果。#live 始终全屏播放完整曲库。
const liveShow = (() => {
  const root = document.documentElement;
  const view = $("#broadcast");
  const score = $(".live-score");
  const track = $("#liveTrack");
  const back = $("#leaveLive");
  const normalTitle = document.title;
  let running = false, paused = false, lastTime = 0;
  let gesture;
  let shownHeight = 0, columns = 0, rowHeight = 0, offset = 0, loopLength = 0;
  let rows = [], glowing = [];
  let lastHighlight;
  const lake = createLake($("#lakeLight"));
  const flight = createFlight($("#lakeLight"));
  if (root.classList.contains("opening")) flight.preload();
  let effects, frame, cleanup, resizing;
  let suspended = false,standby=false;

  function makeRow(batch) {
    return `<div class="live-row">${batch.map(song =>
      `<div class="live-song" style="--chars:${Math.max(4,song.title.length)}" data-id="${song.id}">
        <span class="live-id">${song.number}</span><i aria-hidden="true"></i>
        <span class="live-name">${songName(song)}</span>
      </div>`).join("")}</div>`;
  }

  function layout(reset = false) {
    if (!running) return;
    const list = root.classList.contains("live") ? songs : currentList();
    const nextColumns = parseInt(getComputedStyle(score).getPropertyValue("--columns"),10);
    // 横竖屏切换时，尽量让原画面中央的歌曲留在视野内。
    const focus = !reset && loopLength ? (offset + shownHeight/2) / rowHeight * columns : null;
    columns = nextColumns;
    shownHeight = score.clientHeight;
    const home = root.classList.contains("home");
    const spacing = Math.max(44,score.clientWidth / columns * (home ? .245 : .205));
    const shown = Math.min(home ? 10 : 12,Math.max(5,Math.round(shownHeight/spacing)));
    const height = Math.floor(shownHeight / shown);
    score.style.setProperty("--staff",height+"px");
    const batches = [];
    for (let i=0;i<list.length;i+=columns) batches.push(makeRow(list.slice(i,i+columns)));
    const fits = batches.length <= shown;
    score.classList.toggle("still", fits);
    rows = [];
    glowing = [];
    lastHighlight=null;
    if (fits) {
      offset = loopLength = 0;
      track.style.transform = "none";
      track.innerHTML = batches.join("") || '<p class="no-match">没有找到这首歌</p>';
      return;
    }
    track.innerHTML = `<div class="live-page">${batches.join("")}</div>`;
    const page = track.firstElementChild;
    loopLength = page.offsetHeight;
    if (!loopLength) return;
    rowHeight = loopLength/batches.length;
    // 回绕时只在末尾接一屏缓冲，长歌单无需复制整份 DOM。
    const buffer = document.createElement("div");
    buffer.setAttribute("aria-hidden","true");
    buffer.innerHTML=batches.slice(0,shown+1).join("");
    track.append(buffer);
    rows = [...track.querySelectorAll(".live-row")];
    // 留出一行淡入空间，首屏同时可读的曲目更多。
    offset = focus == null ? -rowHeight*1.03 : (focus/columns-shown/2)*rowHeight;
    if (offset >= loopLength) offset %= loopLength;
    if (offset < -rowHeight*1.65) offset += loopLength;
    paint();
  }

  function paint() {
    if (!loopLength) return;
    track.style.transform = `translate3d(0,${-offset}px,0)`;
    const middle = (offset + shownHeight/2)/rowHeight-.5;
    // 歌名位置始终跟随刷新，只有中心光晕发生可见变化时才重绘文字和阴影。
    const highlight=Math.round(middle*48);
    if(highlight===lastHighlight) return;
    lastHighlight=highlight;
    const next = [];
    for (let idx=Math.floor(middle);idx<=Math.ceil(middle);idx++) {
      const row = rows[idx];
      if (!row) continue;
      const intensity = .5 + .5*Math.cos(Math.PI*(idx-middle));
      row.style.setProperty("--light",intensity.toFixed(3));
      next.push(row);
    }
    for (const row of glowing) if (!next.includes(row)) row.style.removeProperty("--light");
    glowing = next;
  }

  function step(time) {
    frame = null;
    if (!running || suspended || document.hidden) return;
    const elapsed = Math.max(0,Math.min(90,time-lastTime));
    lastTime = time;
    const free=!paused && !gesture && !panel.open && !root.classList.contains("menu-open") && !root.classList.contains("opening");
    if (free && !flight.casting && loopLength) {
      offset = (offset + elapsed*rowHeight*state.pace/2650)%loopLength;
      paint();
    }
    if (panel.open) effects.idle?.();
    else if (!reducedMotion.matches) effects.draw(time);
    frame = requestAnimationFrame(step);
  }

  function play() {
    if(frame!=null || standby || suspended) return;
    lastTime=performance.now();
    frame=requestAnimationFrame(step);
  }

  function start(prepareOnly=false) {
    const pure = location.hash === "#live";
    if (running && root.classList.contains("live") === pure) {
      if(standby && !prepareOnly) {
        standby=false;
        play();
      }
      return;
    }
    standby=prepareOnly && !pure;
    if (panel.open) panel.close();
    if (running) petals.close();
    $("#toast").hidden = true;
    root.classList.toggle("live",pure);
    root.classList.toggle("home",!pure);
    if (pure) root.classList.remove("opening");
    document.title = normalTitle + (pure ? " · 直播滚动" : "");
    gesture = null;
    paused = false;
    effects?.release();
    effects = pure ? lake : flight;
    running = true;
    if (pure) effects.resize();
    else flight.enter(root.classList.contains("opening"));
    if (document.hidden) suspend();
    else play();
    layout(true);
    if (!root.classList.contains("opening")) view.focus({preventScroll:true});
  }

  function syncRoute() {
    if (location.hash === "#live" || running) start();
  }

  function open() {
    history.pushState({liveFromHome:true},"","#live");
    start();
  }

  function leave() {
    if (history.state?.liveFromHome) history.back();
    else {
      history.replaceState(null,"",location.href.split("#")[0]);
      start();
    }
  }

  function scrub(delta) {
    if (!loopLength) return;
    const next = offset + delta;
    offset = offset < 0 && next < 0 && delta >= 0
      ? next : ((next%loopLength)+loopLength)%loopLength;
    paint();
  }

  function toggleEffects() {
    state.lightEffects=!state.lightEffects;
    save();
    if(reducedMotion.matches && running && !suspended) effects.resize();
    if(!root.classList.contains("live")) toast(state.lightEffects ? "已开启轻量特效":"已恢复自动画质");
  }

  back.addEventListener("click",leave);
  view.addEventListener("pointerdown",e=>{
    if (e.target.closest("button") || !e.isPrimary || e.button!==0) return;
    gesture = {id:e.pointerId,x:e.clientX,y:e.clientY,start:e.clientY,moved:false,
      canTurn:!flight.casting && effects===flight && !e.target.closest(".live-score")};
    view.setPointerCapture(e.pointerId);
  });
  view.addEventListener("pointermove",e=>{
    if (gesture?.id!==e.pointerId) return;
    const dx=e.clientX-gesture.x,dy=e.clientY-gesture.start;
    if (!gesture.moved && gesture.canTurn && !flight.casting && Math.hypot(dx,dy)>5) {
      flight.portrait.hold();
      gesture.turning=gesture.moved=true;
    }
    if (gesture.turning && !flight.casting) {
      flight.orbit.rotate(-dx*2.7/Math.max(innerWidth,320),
        (e.clientY-gesture.y)*1.1/Math.max(innerHeight,320));
      gesture.y=e.clientY;
      gesture.x=e.clientX;
      return;
    }
    if (Math.abs(dy)>5) gesture.moved = true;
    if (gesture.moved && !flight.casting) scrub(gesture.y-e.clientY);
    gesture.y = e.clientY;
  });
  view.addEventListener("pointerup",e=>{
    if (gesture?.id!==e.pointerId) return;
    if (flight.casting) {
      const dy=gesture.start-e.clientY;
      if (!gesture.moved) flight.control("pause");
      else if (Math.abs(dy)>32) flight.control("move",Math.sign(dy));
    } else if (!gesture.moved) paused = !paused;
    gesture = null;
  });
  view.addEventListener("lostpointercapture",()=>{gesture=null;});
  view.addEventListener("wheel",e=>{
    if (e.ctrlKey) return;
    e.preventDefault();
    if (flight.casting) {
      if (e.deltaY) flight.control("wheel",Math.sign(e.deltaY));
      return;
    }
    if(effects===flight && !e.target.closest(".live-score,button")) {
      flight.portrait.hold();
      flight.orbit.dolly(Math.max(-.115,Math.min(.115,-e.deltaY*(e.deltaMode ? .035:.0012))));
      return;
    }
    scrub(e.deltaY * (e.deltaMode===1 ? 18 : e.deltaMode===2 ? score.clientHeight : 1));
  },{passive:false});
  window.addEventListener("keydown",e=>{
    if (!running || panel.open || root.classList.contains("opening") || root.classList.contains("menu-open")
        || e.target.matches("input,textarea") || e.isComposing || e.ctrlKey || e.metaKey || e.altKey) return;
    if(e.key.toLowerCase()==="p" && !e.repeat) {
      e.preventDefault();
      toggleEffects();
      return;
    }
    if (flight.casting && e.key.toLowerCase()!=="f") {
      if (e.key===" " && e.target.closest("button")) return;
      const action={"Escape":"close"," ":"pause","ArrowLeft":-1,"ArrowUp":-1,"ArrowRight":1,"ArrowDown":1}[e.key];
      if (!action) return;
      e.preventDefault();
      if (!e.repeat) flight.control(typeof action==="number" ? "move":action,action);
      return;
    }
    if (effects===flight && !flight.casting) {
      const k=e.key.toLowerCase();
      const {orbit,portrait,wardrobe}=flight;
      const action={h:wardrobe.next,x:wardrobe.reverse,o:orbit.automate,z:portrait.zoom}[k];
      if(action) {
        e.preventDefault();
        if(!e.repeat) action();
        return;
      }
      const pan=k==="arrowleft" || k==="arrowright";
      const tilt=e.shiftKey && (k==="arrowup" || k==="arrowdown");
      if(pan || tilt || ["-","=","+"].includes(k)) {
        e.preventDefault();
        portrait.hold();
        if(pan) orbit.rotate(k==="arrowleft" ? -.16:.16);
        else if(tilt) orbit.rotate(0,k==="arrowup" ? .06:-.06);
        else orbit.dolly(k==="-" ? -.07:.07);
        return;
      }
    }
    if (e.key==="Escape" && root.classList.contains("live")) {
      e.preventDefault();
      if (!e.repeat) leave();
    } else if (e.key===" " && !e.target.closest("button")) {
      e.preventDefault();
      if (!e.repeat) paused = !paused;
    } else if (e.key==="ArrowUp" || e.key==="ArrowDown") {
      e.preventDefault();
      state.pace = Math.max(.5,Math.min(2,state.pace*(e.key==="ArrowUp"?2:.5)));
      save();
      if (!root.classList.contains("live")) toast("滚动速度 × " + state.pace);
    } else if (e.key.toLowerCase()==="f" && !e.repeat && document.fullscreenEnabled) {
      fullscreen();
    }
  });
  // 整个直播生命周期最多持有一个绘制循环，长时间在后台时归还画布。
  function suspend() {
    if (!running || suspended) return;
    suspended=true;
    gesture=null;
    cancelAnimationFrame(frame);
    frame=null;
    cleanup=setTimeout(()=>{ if (suspended) effects.release(); },15000);
  }
  function resume() {
    if (!suspended || document.hidden) return;
    clearTimeout(cleanup);
    suspended=false;
    effects.resize();
    layout();
    play();
  }
  document.addEventListener("visibilitychange",()=>document.hidden?suspend():resume());
  window.addEventListener("pagehide",suspend);
  window.addEventListener("pageshow",resume);
  window.addEventListener("resize",()=>{
    clearTimeout(resizing);
    resizing=setTimeout(()=>{
      if (!running || suspended) return;
      effects.resize();
      layout();
    },80);
  });
  window.addEventListener("hashchange",syncRoute);
  window.addEventListener("popstate",syncRoute);
  reducedMotion.addEventListener("change",()=>{if (running && !suspended) effects.resize();});
  syncRoute();
  return {open,start,toggleEffects,refresh:()=>layout(true)};
})();
