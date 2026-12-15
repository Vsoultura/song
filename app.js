"use strict";

const $ = selector => document.querySelector(selector);
const songs = parseSongs(SONGBOOK);
const panel = $("#panel");
const search = $("#search");
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
const storageKey = "yangyang:" + location.pathname.replace(/index\.html$/, "") + ":scene";
let stored;
try {
  stored = JSON.parse(localStorage.getItem(storageKey));
} catch { /* 隐私浏览模式下仍可在当前页面使用。 */ }
const state = restoreSession(stored, songs);
// 桌面版和直播直达链接首次使用时给推流留出余量，之后沿用用户的选择。
if(typeof stored?.lightEffects!=="boolean" && new URLSearchParams(location.search).get("obs")==="1") {
  state.lightEffects=true;
}
let toastTimer;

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
  return searchSongs(songs, search.value);
}

function show(title, html, back = false, mode = "") {
  stopStage();
  panel.className = mode;
  petals.close();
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
    stopStage();
    if (document.documentElement.matches(".home:not(.menu-open)")) $("#broadcast").focus({preventScroll:true});
  }
  if (panel.contains($("#toast"))) document.body.append($("#toast"));
});
panel.addEventListener("click", event => {
  if (event.target !== panel) return;
  const rect = panel.getBoundingClientRect();
  if (event.clientX < rect.left || event.clientX > rect.right ||
      event.clientY < rect.top || event.clientY > rect.bottom) panel.close();
});

async function copyText(content) {
  try {
    await navigator.clipboard.writeText(content);
    toast("已复制，可粘贴到弹幕或聊天框");
  } catch {
    show("手动复制", `<p>长按或选中下方内容复制</p><textarea readonly>${escapeHTML(content)}</textarea>`);
    panel.querySelector("textarea").select();
  }
}

function noCandidates() {
  show("暂无可抽曲目", `<p>当前搜索没有匹配的歌。</p>${action("all","清空搜索","search","primary pill")}`,true);
}

function trio() {
  const choices = sample(currentList(), 3);
  if (choices.length < 3) {
    show("弹幕三选一", "<p>请扩大搜索范围，至少需要三首歌。</p>", true);
    return;
  }
  show("弹幕三选一", `<p>请观众在弹幕发 1、2 或 3，点击歌曲揭晓结果。</p>
    <div class="trio">${choices.map((song, i) =>
      action("choose", `<b>${i+1}</b>${songName(song)}`, "", "candidate", song.id)).join("")}</div>
    ${action("trio", "换一组", "shuffle")}`, true);
}

let flowerChar = "";
function flower() {
  const pool = currentList();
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
  const matches = currentList().filter(s => s.title.includes(char));
  if (!char || !matches.length) {
    $("#wordError").textContent = "当前没有匹配的歌，换个字试试";
    return;
  }
  flowerChar = char;
  reelDraw(matches, { title:"飞花令 · " + escapeHTML(char), again:"anotherWord" });
}
panel.addEventListener("submit", event => {
  event.preventDefault();
  if (event.target.id === "wordForm") drawFlower(event.target.querySelector("input").value.trim());
});

function guess() {
  const options = currentList().filter(song => song.initials && song.title.length >= 2);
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
    <h3>月下歌单</h3><p>点击画面或按空格暂停、继续。滚轮和拖动可浏览，↑ 加速，↓ 减速。按 F 切换全屏。</p>
    <h3>画面流畅度</h3><p>默认自动调节画质。直播时按 P 切换轻量特效，减少云雾和光粒，保留人物动作与剑阵。</p>
    ${action("effects",state.lightEffects ? "恢复自动画质":"开启轻量特效")}
    <h3>搜索</h3><p>按 / 搜歌名、拼音、首字母或编号。搜索会限制抽歌范围，关闭搜索恢复完整歌单。</p>
    <h3>霜华 · 2.5D</h3><p>开场飞近后停留在近景。按 Z 或点扇子切换御剑全身与近景。按 H 切换霜华和经典原画。按 V 切换三维模式。</p>
    <h3>三维御剑飞行</h3><p>拖动人物区可左右环绕、上下俯仰。键盘用 ← → 和 Shift + ↑ ↓。在歌名上拖动可滚动歌单。O 切换定镜与环绕，Z 查看近景。按 V 或右下角 2D / 3D 切换原画与雪霁。</p>
    <h3>原画仙子</h3><p>点头像换仙子，点剑换动作。也可以沿圆环旋转、滚动鼠标滚轮，或聚焦后按方向键。人物和剑式分别记住，选「月华 · 御风」回到原版。</p>
    <h3>十二花令</h3><p>悬停或点开右上角玩法。随机一曲、喊停抽歌、命运转盘、九宫翻牌和唱法盲盒共享去重记录。本轮抽过三首即可解锁隐藏曲目。</p>
    <h3>直播</h3><p>按 R 随机一曲，抽取时按空格定格或跳过。弹幕投票由主播手动选出结果。点击右边的「万剑齐发」展开剑阵，点画面暂停或继续换曲，滚轮或左右键翻页，点「收剑」或按 Esc 返回。用右上角的展开图标或<a href="#live">直播直达链接</a>进入纯净全屏歌单。</p>
    <h3>模型署名</h3><p>雪霁的头部改自 bladesero 的《Base Female Head》（Sketchfab，CC BY 4.0），重新塑形、上色并绑定。完整来源见 assets/xueji-CREDITS.txt。</p>
    </div>`,true);
}

async function fullscreen() {
  if (!document.fullscreenEnabled) return;
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else await document.documentElement.requestFullscreen();
  } catch {
    toast("当前浏览器未允许全屏");
  }
}

document.addEventListener("click", event => {
  const button = event.target.closest("button[data-action]");
  if (!button) return;
  const {action: key, id, value} = button.dataset;
  const song = songs[Number(id) - 1];
  if (gameAction(key, button)) return;
  switch (key) {
    case "close": panel.close(); break;
    case "help": help(); break;
    case "effects":
      liveShow.toggleEffects();
      button.textContent=state.lightEffects ? "恢复自动画质":"开启轻量特效";
      break;
    case "all": panel.close(); resetSearch(); break;
    case "choose": celebrate(song, {title:"弹幕三选一",again:"trio",againLabel:"下一组"}); break;
    case "copy": copyText(song.title); break;
    case "finish": panel.close(); break;
    case "trio": trio(); break;
    case "flower": flower(); break;
    case "word": drawFlower(value); break;
    case "anotherWord": drawFlower(flowerChar); break;
    case "guess": guess(); break;
    case "hint":
      $("#hint").textContent = "第一个字是「" + song.title[0] + "」";
      button.disabled = true;
      break;
    case "reveal": celebrate(song, {title:"谜底揭晓", again:"guess"}); break;
  }
});
