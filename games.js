"use strict";

function games() {
  const size = available(currentList(), state).length;
  const menu = [
    ["roll","shuffle","喊停抽歌","听口令，按空格定格"],
    ["wheel","wheel","命运转盘","转一圈，等指针落定"],
    ["cards","grid","九宫格翻牌","观众选数字揭晓"],
    ["box","gift","唱法盲盒","歌曲和唱法一起抽"],
    ["trio","dice","弹幕三选一","观众投票，主播选定"],
    ["fortune","moon","姻缘歌签","抽一支今日专属签"],
    ["flower","flower","飞花令","指定一字，抽曲应令"],
    ["chain","queue","江湖接龙","用尾字接下一首"],
    ["guess","help","猜歌名","看首字母抢答"],
    ["mood","heart","心情点歌","按此刻心情选歌"],
    ["hiddenSong","music","隐藏曲目","集齐三颗爱心解锁"],
    ["poster","art","歌单海报","保存本场或收藏歌单"]
  ];
  show("更多玩法", `<p>当前可选 ${size} 首，已排除待唱和已唱。</p>
    <div class="game-list">${menu.map(([key,symbol,label,detail])=>
      `<button class="game" data-action="${key}">${icon(symbol)}<span><b>${label}</b><small>${detail}</small></span></button>`).join("")}</div>
    ${action("help","玩法与快捷键","help","link")}`,false,"library");
}

function gameAction(key, button) {
  if (Object.hasOwn(drawModes,key)) {
    startDraw(key);
    return true;
  }
  switch (key) {
    case "restart": startDraw(button.dataset.id,true); break;
    case "games": games(); break;
    case "sound":
      state.sound = !state.sound;
      button.outerHTML = soundControl();
      panel.querySelector('[data-action="sound"]').focus({preventScroll:true});
      if (state.sound) chime(3);
      save();
      break;
    case "spin": stage?.spin?.(); break;
    case "freeze": stage?.skip?.(); break;
    case "flip": stage?.flip?.(Number(button.dataset.id)); break;
    case "copy":
      if (!stage?.copy) return false;
      copyText(stage.copy);
      break;
    case "fortune": fortune(); break;
    case "hiddenSong": hiddenSong(); break;
    case "mood": moods(); break;
    case "moodDraw": drawMood(Number(button.dataset.id)); break;
    case "chain": startChain(); break;
    case "join": linkChain(songs[Number(button.dataset.id)-1]); break;
    case "undoLink": chain.pop(); linkChain(); break;
    case "addChain":
      state.queue.push(...chain.map(s=>s.title));
      render();
      panel.close();
      toast(`接龙的 ${chain.length} 首歌已加入队列`);
      save();
      break;
    case "poster": poster(); break;
    case "posterSource": poster(button.dataset.id); break;
    default: return false;
  }
  return true;
}

const moodSets = [
  ["甜蜜","桃花笑 月老牵红线 上春山 春三月 桃花诺 笑纳 同簪 折枝花满衣 芊芊"],
  ["江湖","不谓侠 一笑江湖 踏山河 三国恋 孙尚香 宿敌 天下 伯虎说 游山恋 谪仙 乱世书"],
  ["思念","长相思 长相思忆 相思遥 月满西楼 予君书 琴师 清明雨上 外婆桥 月光 千年"],
  ["遗憾","此生不换 三拜红尘凉 不甘 一爱难求 烟花易冷 我的一个道姑朋友 免我蹉跎苦 难生恨 别回头"],
  ["自在","游京 画中游 烟雨行舟 春不晚 人间惊鸿客 桃花笑 游山恋 浪人琵琶"],
  ["静谧","大鱼 半壶纱 山外小楼夜听雨 不染 棠梨煎雪 云与海 月光 霜雪千年 壁上观"]
];
function moodChoices(i) {
  const list = moodSets[i][1].split(" ");
  return available(currentList(),state).filter(s=>list.includes(s.title));
}
function moods() {
  if (!available(currentList(),state).length) return noCandidates();
  show("心情点歌", `<p>按意境精选，想听哪一种？</p>
    <div class="moods">${moodSets.map(([title],i)=>{
      const n = moodChoices(i).length;
      return `<button class="glass" data-action="moodDraw" data-id="${i}" ${n ? "" : "disabled"}>
        ${title}<small>${n} 首</small></button>`;
    }).join("")}</div>${action("all","回到全部歌曲","music","link")}`,true);
}
function drawMood(i) {
  const choices = moodChoices(i);
  if (choices.length) reelDraw(choices,{title:"心情点歌 · "+moodSets[i][0],again:"mood",againLabel:"换个心情"});
}

function hiddenSong() {
  if (state.favorites.length < 3) {
    const missing = 3-state.favorites.length;
    show("隐藏曲目",`<div class="hearts">${[0,1,2].map(i=>`<span class="${i<state.favorites.length?"lit":""}">${icon("heart")}</span>`).join("")}</div>
      <p>再收藏 ${missing} 首歌，解锁长歌名挑战。</p>${action("all","去收集爱心","heart","pill primary")}`,true);
    return;
  }
  const pool = available(currentList(),state).filter(s=>s.title.length>=5);
  if (!pool.length) {
    show("隐藏曲目",`<p>需要一首五个字或更长的可选曲目，请换个筛选条件试试。</p>${action("all","查看全部歌曲","music","pill primary")}`,true);
    return;
  }
  reelDraw(pool,{title:"隐藏曲目",again:"hiddenSong",challenge:"长歌挑战 · 唱前用歌名造句"});
}

function dayStamp() {
  const d = new Date();
  return [d.getFullYear(),d.getMonth()+1,d.getDate()].map(v=>String(v).padStart(2,"0")).join("-");
}
function fortune() {
  if (!available(currentList(),state).length) return noCandidates();
  show("姻缘歌签",`<p>写下昵称，抽一首今天与你有缘的歌。昵称仅用于本次本机计算。</p>
    <form id="fortuneForm"><input aria-label="昵称" placeholder="输入昵称" required maxlength="16" autocomplete="off" pattern=".*\\S.*">
    <button class="primary pill">求一签</button></form>`,true);
}
panel.addEventListener("submit",event=>{
  if (event.target.id!=="fortuneForm") return;
  event.preventDefault();
  const name = event.target.querySelector("input").value.trim();
  if (!name) return;
  const today = dayStamp();
  let hash = 2166136261;
  for (const c of today+name) hash = Math.imul(hash ^ c.codePointAt(0),16777619) >>> 0;
  const poems = ["春风知你意，花开恰逢时","明月照归路，山水有重逢","听风来赴约，借月寄相思","愿你心上人，也在听此曲","一曲越山海，今夜共清辉","今朝同听曲，来日共看花"];
  const pool = available(currentList(),state);
  const song = pool[hash % pool.length];
  const note = poems[(hash>>>12)%poems.length];
  reelDraw(pool,{title:"姻缘歌签",hint:"正在求签",again:"fortune",againLabel:"换个昵称",
    note: name+" · "+note,copy:`央央大宝歌单 · ${today}\n${name} 的姻缘歌签《${song.title}》\n${note}`},song);
});

let chain = [];
function nextLinks(last, pool) {
  const exact = pool.filter(s=>s.title[0] === last.title.at(-1));
  if (exact.length) return {label:"同字接龙", options:exact};
  const sound = last.syllables.at(-1);
  return {label:"同音接龙",options:pool.filter(s=>sound && s.syllables[0] === sound)};
}
function startChain() {
  const pool = available(currentList(),state);
  const starts = pool.filter(song=>nextLinks(song,pool.filter(s=>s!==song)).options.length);
  if (!starts.length) {
    show("江湖接龙",`<p>当前范围没有可接的歌，试试扩大搜索范围。</p>${action("all","浏览全部歌曲","music","primary pill")}`,true);
    return;
  }
  chain = [];
  linkChain(sample(starts)[0]);
}
function linkChain(next) {
  if (next) chain.push(next);
  const last = chain.at(-1);
  const remaining = available(currentList(),state).filter(song=>!chain.includes(song));
  const {label,options} = nextLinks(last,remaining);
  show("江湖接龙",`<div class="chain">${chain.map(songName).join(" <em>→</em> ")}</div>
    <p>${options.length ? label+" · 接「"+escapeHTML(last.title.at(-1))+"」" : "接龙完成，共 "+chain.length+" 首"}</p>
    <div class="links">${options.map(s=> action("join",songName(s),"","glass pill",s.id)).join("")}</div>
    <div class="choices">${action("chain","重新开始","shuffle")}${action("addChain","整组入队","plus","primary pill")}</div>
    ${chain.length>1 ? action("undoLink","退一步","back","link") : ""}`,true);
}
