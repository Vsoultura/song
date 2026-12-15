"use strict";

const petals = (() => {
  const root = document.documentElement;
  const key = $("#petalKey");
  const menu = $("#petalMenu");
  const track = $(".petal-track");
  const title = $(".dial-core b");
  const hint = $(".dial-core span");
  const games = [
    ["random","shuffle","随机一曲","随缘抽一首，轮内不重复"],
    ["roll","music","喊停抽歌","跟着弹幕，按空格喊停"],
    ["wheel","wheel","命运转盘","转动星盘，等指针落定"],
    ["cards","grid","九宫翻牌","翻开一张藏着歌名的牌"],
    ["box","gift","唱法盲盒","一起抽取歌曲和唱法"],
    ["trio","dice","弹幕三选一","让观众选出今晚的歌"],
    ["fortune","moon","姻缘歌签","凭昵称，求一支今日歌签"],
    ["flower","flower","飞花令","以一字入歌"],
    ["chain","chain","江湖接龙","歌名首尾同字或同音"],
    ["guess","help","猜歌名","凭拼音首字母猜歌"],
    ["mood","sun","心情选曲","六种心境，随心选歌"],
    ["hiddenSong","lock","隐藏曲目","本轮抽满三首解锁"]
  ];
  track.insertAdjacentHTML("beforebegin",orbitArt);
  track.innerHTML = games.map(([action,symbol,label],i)=>{
    const theta = Math.PI*2*i/games.length;
    return `<button data-action="${action}" style="left:${50+40*Math.sin(theta)}%;top:${50-40*Math.cos(theta)}%">${icon(symbol)}${label}</button>`;
  }).join("");

  function preview(button) {
    const entry = games.find(([action])=>action===button?.dataset.action);
    title.textContent = entry?.[2] || "十二花令";
    hint.textContent = !entry ? "选一种玩法" :
      entry[0]==="hiddenSong" && state.drawn.length>=3 ? "已解锁，挑战长歌名" : entry[3];
  }
  function open(keyboard = false) {
    if (!root.classList.contains("home") || root.classList.contains("opening") || panel.open) return;
    menu.inert = false;
    key.setAttribute("aria-expanded","true");
    root.classList.add("menu-open");
    $("#broadcast").inert = true;
    if (keyboard) track.firstElementChild.focus({preventScroll:true});
  }
  function close() {
    if (menu.inert) return;
    const fromMenu = menu.contains(document.activeElement) || document.activeElement===key;
    menu.inert = true;
    key.setAttribute("aria-expanded","false");
    root.classList.remove("menu-open");
    $("#broadcast").inert = false;
    if (fromMenu) $("#broadcast").focus({preventScroll:true});
    preview();
  }

  // 鼠标悬停与点击只触发一次，触屏则直接轻触展开。
  let hoverTime = -Infinity;
  key.addEventListener("pointermove",e=>{
    if (e.pointerType!=="mouse" || !menu.inert) return;
    hoverTime = performance.now();
    open();
  });
  key.addEventListener("click",e=>{
    if (menu.inert || (e.detail===0 && hoverTime>0)) open(e.detail===0);
    else if (performance.now()-hoverTime>550) close();
    hoverTime = -Infinity;
  });
  $("#closeDial").addEventListener("click",close);
  $("#veil").addEventListener("click",close);
  for (const type of ["pointerover","focusin"]) {
    track.addEventListener(type,e=>preview(e.target.closest("button")));
  }
  track.addEventListener("pointerleave",()=>preview());
  menu.addEventListener("keydown",e=>{
    if (!["ArrowLeft","ArrowRight","ArrowUp","ArrowDown"].includes(e.key)) return;
    e.preventDefault();
    const direction = ["ArrowRight","ArrowDown"].includes(e.key) ? 1 : -1;
    const i = Array.from(track.children).indexOf(document.activeElement);
    track.children[(i+direction+games.length)%games.length].focus();
  });
  return {open,close};
})();

const searchPane = $("#searchPane");
function refreshSearch() {
  $("#matches").textContent = currentList().length + " 首";
  liveShow.refresh();
}
function resetSearch() {
  search.value = "";
  searchPane.hidden = true;
  $("#searchToggle").setAttribute("aria-expanded","false");
  refreshSearch();
  $("#broadcast").focus({preventScroll:true});
}
function openSearch() {
  petals.close();
  searchPane.hidden = false;
  $("#searchToggle").setAttribute("aria-expanded","true");
  $("#matches").textContent = currentList().length + " 首";
  search.focus();
  search.select();
}
search.addEventListener("input",refreshSearch);
$("#searchToggle").addEventListener("click",()=>searchPane.hidden ? openSearch() : resetSearch());
$("#clearSearch").addEventListener("click",resetSearch);
$("#scroll").addEventListener("click",liveShow.open);
panel.addEventListener("click",e=>{
  if (!e.target.closest('a[href="#live"]') || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
  e.preventDefault();
  liveShow.open();
});
window.addEventListener("keydown",e=>{
  // 直播页已经处理过的 Esc 不能同时关闭首页搜索。
  if (e.defaultPrevented) return;
  const classes = document.documentElement.classList;
  if (!classes.contains("home") || classes.contains("opening") || classes.contains("casting") || panel.open ||
      e.isComposing || e.repeat || e.ctrlKey || e.altKey || e.metaKey) return;
  if (e.key==="Escape") {
    e.preventDefault();
    if (classes.contains("menu-open")) petals.close();
    else if (!searchPane.hidden) resetSearch();
  } else if (e.target===search) {
    if (e.key==="Enter") $("#broadcast").focus({preventScroll:true});
  } else if (e.key==="/") {
    e.preventDefault();
    openSearch();
  } else if (e.key.toLowerCase()==="r") {
    startDraw("random");
  }
});
