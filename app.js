"use strict";

const $ = selector => document.querySelector(selector);
const songs = parseSongs(SONGBOOK);
const byName = new Map(songs.map(song => [song.title, song]));
const panel = $("#panel");
const search = $("#search");
const grid = $("#songs");
const toolbar = $(".toolbar");
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
const storageKey = "tingyue:" + location.pathname.replace(/index\.html$/, "") + ":v1";
let stored;
try {
  stored = JSON.parse(localStorage.getItem(storageKey));
} catch { /* 隐私浏览模式下仍可在当前页面使用。 */ }
const state = restoreSession(stored, songs);
let favoritesOnly = false;
let toastTimer;
let rollTimer;
let rollingSong;
let storageWarning = false;

function escapeHTML(text) {
  const chars = { "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;" };
  return text.replace(/[&<>"']/g, char => chars[char]);
}
const icon = name => `<svg class="ico" aria-hidden="true"><use href="#i-${name}"/></svg>`;
const songName = song => escapeHTML(song.title);
const action = (key, label, symbol, style = "glass pill", id = "") =>
  `<button class="${style}" data-action="${key}" data-id="${id}">${symbol ? icon(symbol) : ""}${label}</button>`;
const iconButton = (key, label, symbol, id = "", style = "") =>
  `<button data-action="${key}" data-id="${id}" class="icon-button ${style}" aria-label="${label}" title="${label}">${icon(symbol)}</button>`;

function toast(message) {
  clearTimeout(toastTimer);
  const el = $("#toast");
  (panel.open ? panel : document.body).append(el);
  el.textContent = message;
  el.hidden = false;
  toastTimer = setTimeout(() => { el.hidden = true; }, 2300);
}

function save() {
  try {
    localStorage.setItem(storageKey, JSON.stringify(state));
  } catch {
    if (!storageWarning) {
      storageWarning = true;
      toast("浏览器未能保存，记录仅在本页有效");
    }
  }
}

function currentList() {
  const base = favoritesOnly ? songs.filter(s => state.favorites.includes(s.title)) : songs;
  return searchSongs(base, search.value);
}

function favoriteButton(song) {
  const on = state.favorites.includes(song.title);
  return iconButton("favorite", (on ? "取消收藏" : "收藏") + songName(song), "heart", song.id, on ? "active" : "");
}

function songCard(song) {
  const name = songName(song);
  const pending = state.queue.includes(song.title);
  const done = state.sung.includes(song.title);
  const queueButton = pending || done
    ? iconButton("queue", (pending ? "待唱" : "已唱") + name + "，查看队列", "check", song.id, done ? "sung" : "active")
    : iconButton("add", "加入点歌队列 " + name, "plus", song.id);
  return `<div class="song" id="song-${song.id}">
    <button class="title" data-action="detail" data-id="${song.id}">
      <span class="num">${song.number}</span><span class="name ${song.title.length > 5 ? "long" : ""}">${name}</span>
    </button>${favoriteButton(song)}${queueButton}
  </div>`;
}

function render() {
  const list = currentList();
  $("#all").setAttribute("aria-pressed", !favoritesOnly);
  $("#likes").setAttribute("aria-pressed", favoritesOnly);
  $("#total").textContent = songs.length;
  $("#queueCount").textContent = state.queue.length;
  $('[data-action="clear"]').hidden = !search.value;
  $("#results").textContent = `共 ${list.length} 首${favoritesOnly ? "收藏" : "歌曲"}`;
  grid.innerHTML = list.map(songCard).join("") || `<div class="empty">${icon(search.value ? "search" : "heart")}
      ${search.value ? "没有找到匹配的歌曲" : "轻点歌名旁的爱心，把喜欢的歌收在这里。"}<br>
      ${search.value ? action("clear", "清空搜索", "", "") : action("all", "浏览全部歌曲", "", "")}
    </div>`;
  updatePosition();
}

function refreshSong(song) {
  const old = $("#song-" + song.id);
  const focused = old?.contains(document.activeElement) && document.activeElement.dataset.action;
  if (favoritesOnly && !state.favorites.includes(song.title)) render();
  else if (old) old.outerHTML = songCard(song);
  if (focused) {
    const card = $("#song-" + song.id);
    (card?.querySelector(`[data-action="${focused}"]`) || card?.querySelector(".title") || $("#likes")).focus({preventScroll:true});
  }
  $("#queueCount").textContent = state.queue.length;
  save();
}

function removeFrom(key, title) {
  state[key] = state[key].filter(item => item !== title);
}

function add(song) {
  if (state.queue.includes(song.title)) return;
  removeFrom("sung", song.title);
  state.queue.push(song.title);
  refreshSong(song);
}

function filterChanged() {
  stopScroll();
  const pinned = toolbar.getBoundingClientRect().top <= 0;
  render();
  if (pinned) window.scrollTo(0, listTop());
}
search.addEventListener("input", filterChanged);
search.addEventListener("focus", stopScroll);

function show(title, html, back = false) {
  clearInterval(rollTimer);
  rollingSong = null;
  stopScroll();
  hideSpeeds();
  const message = $("#toast");
  message.hidden = true;
  document.body.append(message);
  panel.innerHTML = `<div class="dialog-head">
    ${back ? iconButton("games", "返回玩法", "back") : ""}
    <h2 id="dialogTitle">${title}</h2>${iconButton("close", "关闭", "close")}
  </div><div class="content">${html}</div>`;
  if (!panel.open) panel.showModal();
  panel.scrollTop = 0;
  panel.querySelector('[data-action="close"]').focus({preventScroll:true});
}

panel.addEventListener("close", () => {
  if (!panel.open) {
    clearInterval(rollTimer);
    rollingSong = null;
  }
  if (panel.contains($("#toast"))) document.body.append($("#toast"));
});
panel.addEventListener("click", event => {
  if (event.target !== panel) return;
  const rect = panel.getBoundingClientRect();
  if (event.clientX < rect.left || event.clientX > rect.right ||
      event.clientY < rect.top || event.clientY > rect.bottom) panel.close();
});

function spotlight(song, label, again = "", back = false) {
  const queued = state.queue.includes(song.title);
  const done = state.sung.includes(song.title);
  show(label, `<div class="spotlight">
      <span class="num">—　${song.number}　—</span>
      <h3>${songName(song)}</h3>
    </div>
    <div class="choices">
      ${again ? action(again, "再来一曲", "shuffle") : action("copy", "复制点歌口令", "copy", "glass pill", song.id)}
      ${queued ? action("queue", "查看队列", "queue", "primary pill") :
        action("add", done ? "再唱一次" : "加入队列", "plus", "primary pill", song.id)}
    </div>
    ${again ? action("copy", "复制点歌口令", "copy", "link", song.id) : ""}`, back);
}

async function copyText(content) {
  try {
    await navigator.clipboard.writeText(content);
    toast("已复制，可粘贴到弹幕或聊天框");
  } catch {
    show("手动复制", `<p>长按或选中下方内容复制</p><textarea readonly>${escapeHTML(content)}</textarea>`);
    panel.querySelector("textarea").select();
  }
}

function queueView() {
  const rows = (names, done) => names.map((title, i) => {
    const song = byName.get(title);
    return `<div class="row"><span class="num">${i + 1}</span><span class="row-name">${songName(song)}</span>
      <div class="row-actions">${done ? action("restore", "回到待唱", "", "small", song.id) :
        (i ? iconButton("promote", "置顶", "up", song.id) : "") +
        action("sung", "唱完", "check", "small", song.id) + iconButton("remove", "移出队列", "close", song.id)}
      </div></div>`;
  }).join("");
  show("点歌队列", `<p>仅保存在本机浏览器，可复制歌单分享。</p>
    <h3 class="sub">待唱 · ${state.queue.length}</h3>
    ${rows(state.queue, false) || '<p class="no-queue">轻点歌曲右侧的 ＋ 加入队列</p>'}
    ${state.sung.length ? `<h3 class="sub">本场已唱 · ${state.sung.length}</h3>${rows(state.sung, true)}` : ""}
    <div class="choices">
      ${state.queue.length || state.sung.length ? action("copyList", "复制本场", "copy") : ""}
      ${state.sung.length || state.drawn.length || state.queue.length ? action("reset", "开始新场", "", "glass pill") : ""}
    </div>`);
}


function noCandidates() {
  if (!currentList().length) {
    show("暂无可抽曲目", `<p>当前列表为空，切换到全部歌曲再试。</p>${action("all", "浏览全部歌曲", "music", "primary pill")}`);
  } else {
    show("暂无可抽曲目", `<p>当前列表中的歌都在待唱或已唱里了。可以换个筛选条件，或在队列里开始新场。</p>${action("queue", "查看队列", "queue", "primary pill")}`);
  }
}

// 同一场内跨搜索和收藏共享抽签记录。重开一轮只放回当前范围的签。
function draw(restart = false, rolling = false) {
  const pool = available(currentList(), state);
  if (!pool.length) return noCandidates();
  if (restart) {
    const scope = new Set(pool.map(song => song.title));
    state.drawn = state.drawn.filter(name => !scope.has(name));
  }
  const choices = pool.filter(s => !state.drawn.includes(s.title));
  if (!choices.length) {
    show("本轮已抽完", `<p>当前列表的可选曲目都抽过了。再开一轮会继续避开待唱和已唱。</p>${action(rolling ? "reroll" : "redraw", "再开一轮", "shuffle", "primary pill")}`);
    return;
  }
  if (!rolling || choices.length === 1) return finishDraw(sample(choices)[0], rolling);
  show("喊停抽歌", `<p>观众喊停，按空格或点下方按钮定格。</p>
    <div id="reel" aria-hidden="true"></div>
    ${action("freeze", "停！就这首", "pause", "pill primary")}`, true);
  panel.querySelector('[data-action="freeze"]').focus({preventScroll:true});
  const reel = $("#reel");
  function tick() {
    const next = sample(choices.filter(item => item !== rollingSong))[0];
    rollingSong = next;
    reel.textContent = reducedMotion.matches ? "抽签中…" : next.title;
  }
  tick();
  rollTimer = setInterval(tick, 155);
}

function finishDraw(song, rolling) {
  state.drawn.push(song.title);
  save();
  spotlight(song, rolling ? "喊停抽歌" : "随机一曲", rolling ? "roll" : "random", rolling);
}

function games() {
  const size = available(currentList(), state).length;
  const item = (key, symbol, label, detail) =>
    `<button class="game" data-action="${key}">${icon(symbol)}
      <span><b>${label}</b><small>${detail}</small></span>${icon("down")}</button>`;
  show("更多玩法", `<p>当前可选 ${size} 首，已排除待唱和已唱。</p>
    ${item("roll", "shuffle", "喊停抽歌", "让歌名滚起来，观众喊停就定格")}
    ${item("trio", "dice", "弹幕三选一", "抽三个候选，按观众投票选一首")}
    ${item("flower", "flower", "飞花令", "指定一个字，抽一首含它的歌")}
    ${item("guess", "help", "猜歌名", "看拼音首字母抢答，逐步揭晓")}
    <button class="link" data-action="help">查看玩法与快捷键</button>`);
}

function trio() {
  const choices = sample(available(currentList(), state), 3);
  if (choices.length < 3) {
    show("弹幕三选一", "<p>需要至少 3 首未排队、未唱的歌，请扩大搜索范围或调整队列。</p>", true);
    return;
  }
  show("弹幕三选一", `<p>请观众在弹幕发 1、2 或 3，点击获胜歌曲加入队列。</p>
    <div class="trio">${choices.map((song, i) =>
      action("add", `<b>${i+1}</b>${songName(song)}`, "", "candidate", song.id)).join("")}</div>
    ${action("trio", "换一组", "shuffle")}`, true);
}

let flowerChar = "";
function flower() {
  const pool = available(currentList(), state);
  if (!pool.length) return noCandidates();
  const counts = new Map();
  for (const song of pool) {
    for (const char of new Set(song.title)) counts.set(char, (counts.get(char) || 0) + 1);
  }
  const words = [...counts.keys()].sort((a,b) => counts.get(b) - counts.get(a)).slice(0, 8);
  show("飞花令", `<p>选一个字或输入弹幕给出的字，抽取歌名含这个字的曲目。</p>
    <div class="words">${words.map(char =>
      `<button class="glass" data-action="word" data-value="${escapeHTML(char)}">${escapeHTML(char)}<small>${counts.get(char)} 首</small></button>`).join("")}
    </div>
    <form id="wordForm"><input aria-label="指定一个字" placeholder="输入一个字" maxlength="1" required>
      <button class="pill primary" type="submit">抽一曲</button></form>
    <p id="wordError" role="status"></p>`, true);
}
function drawFlower(char) {
  const matches = available(currentList(), state).filter(s => s.title.includes(char));
  if (!char || !matches.length) {
    $("#wordError").textContent = "当前没有匹配的歌，换个字试试";
    return;
  }
  flowerChar = char;
  spotlight(sample(matches)[0], "飞花令 · " + escapeHTML(char), "anotherWord", true);
}
panel.addEventListener("submit", event => {
  event.preventDefault();
  if (event.target.id === "wordForm") drawFlower(event.target.querySelector("input").value.trim());
});

function guess() {
  const options = available(currentList(), state).filter(song => song.initials && song.title.length >= 2);
  if (!options.length) {
    show("猜歌名", "<p>需要至少一首标注拼音且歌名不少于两个字的可选曲目。</p>", true);
    return;
  }
  const [song] = sample(options);
  show("猜歌名", `<p>共 ${song.title.length} 个字，看首字母猜出这首歌。</p>
    <div class="clue">${escapeHTML(song.initials.toUpperCase())}</div>
    <p id="hint" role="status"></p>
    <div class="choices">${action("hint", "提示首字", "", "glass pill", song.id)}
    ${action("reveal", "揭晓答案", "", "primary pill", song.id)}</div>`, true);
}

function help() {
  show("使用说明", `<div class="help">
    <h3>观众点歌</h3><p>搜歌名、全拼、首字母或编号，如“大鱼”、“dayu”、“dy”或“011”。点歌名复制口令，发到直播间。爱心用于本机收藏。</p>
    <h3>唱见排歌</h3><p>按 ＋ 加入本机队列，可以置顶、移出、标记唱完或复制本场歌单。观众的操作不会自动同步过来。</p>
    <h3>随机与互动</h3><p>只从当前搜索或收藏范围选歌，跳过待唱和已唱。随机一曲每轮不重复。弹幕投票由唱见手动确认结果。</p>
    <h3>自动滚动</h3><p>点右侧箭头调速。鼠标移到曲目上暂时停住，移开继续。手动滑动、搜索或打开弹窗会停止。滚到底后自动回到首行。</p>
    <h3>快捷键</h3><p>空格 滚动或暂停　/ 搜索　R 随机　Q 队列　Esc 关闭</p>
  </div>`);
}

const paceMenu = $("#speedList");
const scrollButton = $("#scroll");
let playing = false;
let hovering = false;
let frame = 0;
function listTop() {
  return Math.round($(".hero").getBoundingClientRect().bottom + window.scrollY);
}

function updatePosition() {
  const pinned = window.scrollY >= listTop() - 1;
  toolbar.classList.toggle("stuck", pinned);
  $(".floating").hidden = !pinned;
}
window.addEventListener("scroll", updatePosition, {passive:true});

function hideSpeeds() {
  paceMenu.hidden = true;
  $("#speed").setAttribute("aria-expanded", "false");
}

function showPlayback() {
  scrollButton.setAttribute("aria-pressed", playing);
  scrollButton.innerHTML = playing ? icon("pause") + (hovering ? "悬停中" : "暂停滚动") : icon("play") + "自动滚动";
}
function stopScroll() {
  if (!playing) return;
  playing = hovering = false;
  cancelAnimationFrame(frame);
  showPlayback();
}

function toggleScroll() {
  if (playing) return stopScroll();
  const bottom = document.documentElement.scrollHeight - innerHeight;
  if (bottom <= listTop() && scrollY >= bottom - 1) {
    toast("当前曲目一屏就能看完");
    return;
  }
  playing = true;
  showPlayback();
  let y = scrollY;
  let lastTime = performance.now();
  let bottomTime = 0;
  function step(now) {
    const elapsed = Math.min(now - lastTime, 80);
    lastTime = now;
    if (!hovering && !document.hidden && paceMenu.hidden) {
      const bottom = document.documentElement.scrollHeight - innerHeight;
      if (y >= bottom) {
        if (bottom <= listTop()) return stopScroll();
        bottomTime += elapsed;
        if (bottomTime >= 1500) {
          y = listTop();
          bottomTime = 0;
        }
      } else {
        y = Math.min(bottom, y + elapsed * .035 * state.pace);
      }
      window.scrollTo(0, Math.round(y));
    }
    frame = requestAnimationFrame(step);
  }
  frame = requestAnimationFrame(step);
}

// 仅在鼠标主动移入时停住，避免页面自行滚到静止的鼠标下方就意外暂停。
grid.addEventListener("pointermove", event => {
  if (playing && !hovering && event.pointerType === "mouse") {
    hovering = true;
    showPlayback();
  }
});
grid.addEventListener("pointerleave", () => {
  if (hovering) {
    hovering = false;
    showPlayback();
  }
});
window.addEventListener("wheel", stopScroll, {passive:true});
window.addEventListener("touchmove", stopScroll, {passive:true});
let lastWidth = innerWidth;
window.addEventListener("resize", () => {
  // 移动浏览器收起地址栏时只有视口高度变化。
  if (lastWidth !== innerWidth) stopScroll();
  lastWidth = innerWidth;
  updatePosition();
});


const full = $('[data-action="fullscreen"]');
full.hidden = !document.fullscreenEnabled;
document.addEventListener("fullscreenchange", () => {
  const active = !!document.fullscreenElement;
  full.innerHTML = icon(active ? "exit" : "full");
  full.title = active ? "退出全屏" : "全屏";
  full.setAttribute("aria-label", full.title);
});
async function fullscreen() {
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else await document.documentElement.requestFullscreen();
  } catch {
    toast("当前浏览器未允许全屏");
  }
}

function updatePace() {
  for (const option of paceMenu.children) {
    option.setAttribute("aria-pressed", Number(option.dataset.value) === state.pace);
  }
  $("#speed").title = `滚动速度 ${state.pace}×`;
}

function editQueue(key, song) {
  const title = song.title;
  removeFrom("queue", title);
  if (key === "promote") state.queue.unshift(title);
  if (key === "sung") state.sung.push(title);
  if (key === "restore") {
    removeFrom("sung", title);
    state.queue.push(title);
  }
  refreshSong(song);
  const position = panel.scrollTop;
  queueView();
  panel.scrollTop = position;
}

document.addEventListener("click", event => {
  const button = event.target.closest("button[data-action]");
  if (!event.target.closest(".scroll")) hideSpeeds();
  if (!button) return;
  const {action: key, id, value} = button.dataset;
  const song = songs[Number(id) - 1];
  switch (key) {
    case "close": panel.close(); break;
    case "help": help(); break;
    case "fullscreen": fullscreen(); break;
    case "top":
      stopScroll();
      window.scrollTo({top:0, behavior:reducedMotion.matches ? "instant" : "smooth"});
      break;
    case "all":
    case "likes":
      if (panel.open) panel.close();
      favoritesOnly = key === "likes";
      search.value = "";
      filterChanged();
      break;
    case "clear":
      search.value = "";
      filterChanged();
      search.focus({preventScroll:true});
      break;
    case "favorite":
      if (state.favorites.includes(song.title)) removeFrom("favorites", song.title);
      else state.favorites.push(song.title);
      refreshSong(song);
      break;
    case "detail": spotlight(song, "点歌"); break;
    case "copy": copyText("点歌《" + song.title + "》"); break;
    case "add":
      add(song);
      if (panel.open) panel.close();
      toast(`《${song.title}》已加入队列 · 第 ${state.queue.length} 首`);
      break;
    case "queue": queueView(); break;
    case "promote":
    case "remove":
    case "restore":
    case "sung": editQueue(key, song); break;
    case "copyList":
      copyText([["待唱", state.queue], ["已唱", state.sung]]
        .filter(([, list]) => list.length)
        .map(([name, list]) => name + "\n" + list.map((t,i) => `${i+1}. ${t}`).join("\n")).join("\n\n"));
      break;
    case "reset":
      show("开始新场", `<p>将清空待唱、已唱和随机抽签记录，保留收藏。</p>
        <div class="choices">${action("queue", "取消") + action("confirmReset", "确认清空", "", "pill primary")}</div>`);
      break;
    case "confirmReset":
      state.queue = [];
      state.sung = [];
      state.drawn = [];
      save();
      render();
      panel.close();
      toast("已开始新场");
      break;
    case "games": games(); break;
    case "random": draw(); break;
    case "redraw": draw(true); break;
    case "roll": draw(false, true); break;
    case "reroll": draw(true, true); break;
    case "freeze": if (rollingSong) finishDraw(rollingSong, true); break;
    case "trio": trio(); break;
    case "flower": flower(); break;
    case "word": drawFlower(value); break;
    case "anotherWord": drawFlower(flowerChar); break;
    case "guess": guess(); break;
    case "hint":
      $("#hint").textContent = "第一个字是「" + song.title[0] + "」";
      button.disabled = true;
      break;
    case "reveal": spotlight(song, "谜底揭晓", "guess", true); break;
    case "scroll":
      hideSpeeds();
      toggleScroll();
      button.blur();
      break;
    case "speed":
      paceMenu.hidden = !paceMenu.hidden;
      button.setAttribute("aria-expanded", !paceMenu.hidden);
      break;
    case "pace":
      state.pace = Number(value);
      updatePace();
      hideSpeeds();
      save();
      break;
  }
});

document.addEventListener("keydown", event => {
  if (rollingSong && panel.open && event.key === " " && !event.repeat) {
    event.preventDefault();
    finishDraw(rollingSong, true);
    return;
  }
  if (panel.open || event.isComposing || event.metaKey || event.ctrlKey || event.altKey) return;
  if (event.key === "Escape") {
    hideSpeeds();
    if (event.target === search) search.blur();
    stopScroll();
    return;
  }
  if (event.target === search) {
    if (event.key === "Enter") {
      search.blur();
      const list = currentList();
      if (list.length === 1) spotlight(list[0], "点歌");
    }
    return;
  }
  if (event.key === "/") {
    event.preventDefault();
    search.focus({preventScroll:true});
    search.select();
  }
  if (event.key === " " && !event.target.closest("button")) {
    event.preventDefault();
    if (!event.repeat) toggleScroll();
  }
  if (["ArrowUp", "ArrowDown", "PageUp", "PageDown", "Home", "End"].includes(event.key)) stopScroll();
  if (!event.repeat && event.key.toLowerCase() === "r") draw();
  if (!event.repeat && event.key.toLowerCase() === "q") queueView();
});

if (!reducedMotion.matches) {
  for (let i = 0; i < 17; i++) {
    const petal = document.createElement("i");
    petal.style.cssText = `--x:${Math.random()*112}%;--w:${4+Math.random()*10}px;--time:${11+Math.random()*10}s;--start:-${Math.random()*21}s`;
    $("#petals").append(petal);
  }
}
updatePace();
render();
