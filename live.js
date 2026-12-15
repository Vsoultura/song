"use strict";

// 直播页独立于主页的筛选、点歌和抽签状态，#live 也可作为直播软件的浏览器源。
const liveShow = (() => {
  const root = document.documentElement;
  const view = $("#broadcast");
  const score = $(".live-score");
  const track = $("#liveTrack");
  const back = $("#leaveLive");
  const normalTitle = document.title;
  let running = false, paused = false, scrollFrame = 0, lastTime = 0;
  let savedY = 0, previousFocus, gesture;
  let shownHeight = 0, columns = 0, rowHeight = 0, offset = 0, loopLength = 0;
  let rows = [], glowing = [];
  const effects = createLake($("#lakeLight"));

  function makeRow(batch) {
    return `<div class="live-row">${batch.map(song =>
      `<div class="live-song" style="--chars:${Math.max(4,song.title.length)}" data-id="${song.id}">
        <span class="live-id">${song.number}</span><i aria-hidden="true"></i>
        <span class="live-name">${songName(song)}</span>
      </div>`).join("")}</div>`;
  }

  function layout() {
    if (!running) return;
    const nextColumns = parseInt(getComputedStyle(score).getPropertyValue("--columns"),10);
    // 横竖屏切换时，尽量让原画面中央的歌曲留在视野内。
    const focus = rowHeight ? (offset + shownHeight/2) / rowHeight * columns : null;
    columns = nextColumns;
    shownHeight = score.clientHeight;
    const shown = Math.min(12,Math.max(5,Math.round(score.clientHeight / Math.max(51,score.clientWidth/columns*.24))));
    const height = Math.round(score.clientHeight / shown);
    score.style.setProperty("--staff",height+"px");
    const batches = [];
    for (let i=0;i<songs.length;i+=columns) batches.push(makeRow(songs.slice(i,i+columns)));
    track.innerHTML = `<div class="live-page">${batches.join("")}</div>`;
    const page = track.firstElementChild;
    loopLength = page.offsetHeight;
    if (!loopLength) return;
    rowHeight = loopLength/batches.length;
    // 多铺一屏尾部缓冲，回绕时两份内容在完全相同的像素位置交接。
    const copies = Math.ceil(score.clientHeight/loopLength);
    for (let i=0; i<copies; i++) {
      const copy = page.cloneNode(true);
      copy.setAttribute("aria-hidden","true");
      track.append(copy);
    }
    rows = [...track.querySelectorAll(".live-row")];
    glowing = [];
    // 首次进入时让第一排在淡出区下方停留足够的阅读时间。
    offset = focus == null ? -rowHeight*1.65 : (focus/columns-shown/2)*rowHeight;
    if (offset >= loopLength) offset %= loopLength;
    if (offset < -rowHeight*1.65) offset += loopLength;
    effects.resize();
    paint();
  }

  function paint() {
    if (!loopLength) return;
    track.style.transform = `translate3d(0,${-offset}px,0)`;
    const middle = (offset + shownHeight/2)/rowHeight-.5;
    const next = [];
    for (const idx of [Math.floor(middle),Math.ceil(middle)]) {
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
    if (!running) return;
    const elapsed = Math.max(0,Math.min(90,time-lastTime));
    lastTime = time;
    if (!document.hidden && !paused && !gesture && loopLength) {
      offset = (offset + elapsed*rowHeight*state.pace/2650)%loopLength;
      paint();
    }
    if (!reducedMotion.matches && !document.hidden) effects.draw(time);
    scrollFrame = requestAnimationFrame(step);
  }

  function enter() {
    if (running) return;
    if (panel.open) panel.close();
    previousFocus = document.activeElement;
    savedY = window.scrollY;
    hideSpeeds();
    $("#toast").hidden = true;
    running = true;
    paused = false;
    rowHeight = 0;
    root.classList.add("live");
    document.title = normalTitle+" · 直播滚动";
    view.focus({preventScroll:true});
    layout();
    lastTime = performance.now();
    scrollFrame = requestAnimationFrame(step);
  }

  function exit() {
    if (!running) return;
    running = false;
    cancelAnimationFrame(scrollFrame);
    gesture = null;
    rows = [];
    glowing = [];
    track.replaceChildren();
    effects.release();
    root.classList.remove("live");
    document.title = normalTitle;
    window.scrollTo(0,savedY);
    if (previousFocus?.isConnected) previousFocus.focus({preventScroll:true});
    updatePosition();
  }

  function syncRoute() {
    if (location.hash === "#live") enter();
    else exit();
  }

  function open() {
    if (running) return;
    history.pushState({liveFromHome:true},"","#live");
    enter();
  }

  function leave() {
    if (history.state?.liveFromHome) history.back();
    else {
      history.replaceState(null,"",location.href.split("#")[0]);
      exit();
    }
  }

  function scrub(delta) {
    if (!loopLength) return;
    const next = offset + delta;
    offset = offset < 0 && next < 0 && delta >= 0
      ? next : ((next%loopLength)+loopLength)%loopLength;
    paint();
  }

  back.addEventListener("click",leave);
  view.addEventListener("pointerdown",e=>{
    if (e.target.closest("button") || !e.isPrimary || e.button!==0) return;
    gesture = {id:e.pointerId,y:e.clientY,start:e.clientY,moved:false};
    view.setPointerCapture(e.pointerId);
  });
  view.addEventListener("pointermove",e=>{
    if (gesture?.id!==e.pointerId) return;
    if (Math.abs(e.clientY-gesture.start)>5) gesture.moved = true;
    if (gesture.moved) scrub(gesture.y-e.clientY);
    gesture.y = e.clientY;
  });
  view.addEventListener("pointerup",e=>{
    if (gesture?.id!==e.pointerId) return;
    if (!gesture.moved) paused = !paused;
    gesture = null;
  });
  view.addEventListener("lostpointercapture",()=>{gesture=null;});
  view.addEventListener("wheel",e=>{
    if (e.ctrlKey) return;
    e.preventDefault();
    scrub(e.deltaY * (e.deltaMode===1 ? 18 : e.deltaMode===2 ? score.clientHeight : 1));
  },{passive:false});
  window.addEventListener("keydown",e=>{
    if (!running || e.isComposing || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key==="Escape") {
      e.preventDefault();
      if (!e.repeat) leave();
    } else if (e.key===" ") {
      e.preventDefault();
      if (!e.repeat) paused = !paused;
    } else if (e.key==="ArrowUp" || e.key==="ArrowDown") {
      e.preventDefault();
      state.pace = Math.max(.5,Math.min(2,state.pace*(e.key==="ArrowUp"?2:.5)));
      updatePace();
      save();
      $("#toast").hidden = true;
    } else if (e.key.toLowerCase()==="f" && !e.repeat && document.fullscreenEnabled) {
      fullscreen();
    }
  });
  window.addEventListener("resize",layout);
  window.addEventListener("hashchange",syncRoute);
  window.addEventListener("popstate",syncRoute);
  reducedMotion.addEventListener("change",()=>{if (running) effects.resize();});
  syncRoute();
  return {open};
})();
