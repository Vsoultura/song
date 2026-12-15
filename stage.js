"use strict";

// 一个弹窗只有一个活动舞台。换页、关闭或跳过都要撤销未结束的帧。
let stage = null;
let audioContext;
function stopStage() {
  if (!stage) return;
  cancelAnimationFrame(stage.frame);
  stage = null;
}

function soundControl() {
  return iconButton("sound", state.sound ? "关闭音效" : "开启音效", state.sound ? "speak" : "mute");
}
function chime(index, ending = false) {
  if (!state.sound || !window.AudioContext) return;
  try {
    audioContext ??= new AudioContext();
    if (audioContext.state === "suspended") audioContext.resume().catch(() => {});
    const scale = [392,440,523.25,587.33,659.25,784,880,1046.5];
    const notes = ending ? [0,2,4,5,7] : [index % scale.length];
    notes.forEach((note, i) => {
      const t = audioContext.currentTime + i * .079;
      const tone = audioContext.createOscillator();
      const volume = audioContext.createGain();
      tone.frequency.value = scale[note];
      volume.gain.setValueAtTime(.0001,t);
      volume.gain.exponentialRampToValueAtTime(ending ? .057 : .029, t+.009);
      volume.gain.exponentialRampToValueAtTime(.0001,t+(ending ? 1.12 : .14));
      tone.connect(volume).connect(audioContext.destination);
      tone.start(t);
      tone.stop(t+(ending ? 1.2 : .16));
    });
  } catch { /* 未授权音频时仍可抽签 */ }
}

function stardust(count, burst = false) {
  return Array.from({length:count}, (_, i) => {
    const a = 2*Math.PI*i/count;
    const distance = 14 + Math.random()*38;
    return burst
      ? `<i style="--dx:${Math.cos(a)*distance}vmin;--dy:${Math.sin(a)*distance}vmin;--turn:${Math.random()*680}deg;--lag:${Math.random()*.21}s"></i>`
      : `<i style="left:${Math.random()*100}%;top:${Math.random()*100}%;--lag:-${Math.random()*4}s"></i>`;
  }).join("");
}

// 刻度、花瓣与双层旋转轨道，缩放时保持同心。
const orbitArt = `<div class="orbit" aria-hidden="true">
  <svg viewBox="-300 -300 600 600" fill="none" stroke="currentColor">
    <g class="orbit-outer">
      <circle r="276" stroke-dasharray="1 6.225" stroke-width="6"/>
      <circle r="266"/><circle r="247" opacity=".42"/>
      ${Array.from({length:12},(_,i)=>`<g transform="rotate(${i*30})">
        <path d="M0-249L-6-266 0-283 6-266Z" fill="#52314f"/><circle cy="-266" r="2.8" fill="#ffe3af"/>
        <path d="M-38-246Q0-250 0-287Q0-250 38-246"/></g>`).join("")}
    </g>
    <g class="orbit-inner">
      <circle r="216" stroke-dasharray="90 23.1" opacity=".62"/>
      ${Array.from({length:8},(_,i)=>`<path d="M-78-193Q-17-213 0-238Q17-213 78-193" transform="rotate(${i*45})"/>`).join("")}
      <circle r="205" opacity=".45"/>
    </g>
  </svg><div class="comet"></div>
</div>`;

function stageView(title, content, footer, kind) {
  show(title, `<div class="starfield" aria-hidden="true">${stardust(52)}</div>
    <section class="arena">${content}</section>
    <div class="stage-controls">${footer}</div>`, true, "stage " + kind);
  panel.querySelector(".dialog-head").insertAdjacentHTML("beforeend",soundControl());
  stage = {};
  return stage;
}

// 共享的动画时钟。用已用时间计算帧，确保低刷新率和后台恢复时落点一致。
function animateStage(duration, renderFrame, done) {
  const active = stage;
  const start = performance.now();
  active.skip = () => {
    if (stage !== active || !active.skip || !panel.open) return;
    cancelAnimationFrame(active.frame);
    active.skip = null;
    done();
  };
  function step(time) {
    if (stage !== active || !panel.open) return;
    const elapsed = Math.max(0,time-start);
    if (elapsed >= duration) return active.skip();
    renderFrame(elapsed, elapsed/duration);
    active.frame = requestAnimationFrame(step);
  }
  if (reducedMotion.matches && duration !== Infinity) active.skip();
  else step(start);
}

const drawModes = {
  random:"随机一曲", roll:"喊停抽歌", wheel:"命运转盘", cards:"九宫格翻牌", box:"唱法盲盒"
};
function startDraw(mode, restart = false) {
  const pool = available(currentList(),state);
  if (!pool.length) return noCandidates();
  if (restart) {
    const scope = new Set(pool.map(s => s.title));
    state.drawn = state.drawn.filter(t => !scope.has(t));
    save();
  }
  const choices = pool.filter(s => !state.drawn.includes(s.title));
  if (!choices.length) {
    show("本轮已抽完",`<p>当前可选的歌都抽过了，再开一轮仍会避开待唱和已唱。</p>
      ${action("restart","再开一轮","shuffle","pill primary",mode)}`,true);
    return;
  }
  const settings = {title:drawModes[mode],again:mode,record:true};
  if (mode === "wheel") return wheel(choices,settings);
  if (mode === "cards") return cards(choices,settings);
  if (mode === "box") {
    settings.challenge = sample(["清唱开头四句","只唱一遍副歌","用气声唱第一句","哼唱前奏","邀请观众接尾句","把第一句念成诗","温柔地唱一段","加一句即兴和声"])[0];
  }
  reelDraw(choices, settings);
}

function skipButton(manual = false) {
  return action("freeze", manual ? "停！就这首" : "直接揭晓", manual ? "pause" : "shuffle", "pill primary");
}

function reelDraw(pool, settings, forcedSong) {
  const manual = settings.again === "roll";
  const calm = reducedMotion.matches;
  const track = sample(pool,pool.length);
  const end = 23;
  const winner = forcedSong || track[end % track.length];
  if (forcedSong) {
    const at = end % track.length;
    const old = track.indexOf(forcedSong);
    if (old >= 0) track[old] = track[at];
    track[at] = forcedSong;
  }
  const active = stageView(settings.title, `${orbitArt}<div class="sight" aria-hidden="true"></div>
    <div id="reel" aria-hidden="true">${"<span></span>".repeat(7)}</div>
    <div class="track" aria-hidden="true"></div>`,
    `<p>${manual ? "观众喊停时，按空格定格" : (settings.hint || "正在抽取")} · ${pool.length} 首可选</p>${skipButton(manual)}`, "drawing");
  let selected = winner;
  const labels = [...$("#reel").children];
  const progress = $(".track");
  let previous = -1;
  function renderFrame(elapsed,u) {
    // 先匀加速，随后匀速通过，后半程匀减速到整首。
    const distance = u < .1 ? 5*u*u : u < .45 ? u-.05 : .675-(1-u)**2/1.1;
    const pos = track.length === 1 ? 0 : manual ? elapsed/150 : end*distance/.675;
    const index = Math.round(pos);
    if (manual) selected = track[index%track.length];
    if (index !== previous) {
      if (index && !calm) chime(index);
      previous = index;
    }
    if (calm) {
      labels[0].textContent = "等你喊停";
      return;
    }
    for (let i = 0; i < labels.length; i++) {
      const slot = index+i-3;
      const y = slot-pos;
      const label = labels[(slot+7)%7];
      if (track.length === 1 && slot !== 0) continue;
      const text = track[(slot%track.length + track.length)%track.length].title;
      if (label.textContent !== text) {
        label.textContent = text;
        label.style.setProperty("--length",Math.max(4,text.length));
      }
      const d = Math.abs(y);
      label.style.transform = `translateY(${y*100}%) scale(${Math.max(.48,1-d*.21)}) rotateX(${y*-15}deg)`;
      label.style.opacity = Math.max(0,1-d*.41);
    }
    if (!manual) progress.style.transform = `scaleX(${u})`;
  }
  if (manual) progress.hidden = true;
  if (manual && calm) {
    renderFrame(0,0);
    active.skip = () => celebrate(sample(pool)[0],settings);
  } else {
    animateStage(manual ? Infinity : (pool.length === 1 ? 760 : 3050), renderFrame, () => celebrate(selected,settings));
  }
}

function celebrate(song, opts) {
  if (opts.record && !state.drawn.includes(song.title)) {
    state.drawn.push(song.title);
    save();
  }
  const extra = opts.challenge || opts.note;
  const length = Math.max(4,song.title.length);
  const active = stageView(opts.title, `${orbitArt}
    <div class="bloom" aria-hidden="true">${stardust(56,true)}</div>
    <div class="winner" role="status">
      <div class="serial">第 ${song.number} 曲</div>
      <h3 style="--length:${length}">${songName(song)}</h3>
      ${extra ? `<div class="reward">${escapeHTML(extra)}</div>` : icon("flower")}
    </div>`,
    `<div class="choices">${action(opts.again,opts.againLabel || "再来一曲","shuffle")}
    ${action("add","加入队列","plus","pill primary",song.id)}</div>
    ${action("copy",opts.copy ? "复制歌签" : "复制点歌口令","copy","link",song.id)}`,"revealed");
  if (opts.challenge) panel.querySelector('[data-action="add"]').dataset.challenge = opts.challenge;
  active.copy = opts.copy;
  chime(0,true);
}


function wheel(pool, opts) {
  const choices = sample(pool,8);
  if (choices.length === 1) return reelDraw(choices,opts);
  const angle = 360/choices.length;
  const dx = 276*Math.sin(Math.PI/choices.length);
  const dy = -276*Math.cos(Math.PI/choices.length);
  const wedges = choices.map((song,i) => {
    const size = Math.min(34,170/song.title.length);
    const letters = [...song.title].map((c,j)=>
      `<text y="${-177 + (j-(song.title.length-1)/2)*size}" x="0" dy=".36em">${escapeHTML(c)}</text>`).join("");
    return `<g transform="rotate(${i*angle})">
      <path d="M0 0 L${-dx} ${dy} A276 276 0 0 1 ${dx} ${dy} Z" fill="${["#432955","#253363","#633456","#254361"][i%4]}" stroke="#eec995" stroke-width="1.25"/>
      <g font-size="${size}" fill="#fff1d9" text-anchor="middle">${letters}</g>
      <path d="M0-272l5 8-5 8-5-8Z" fill="#f8d294"/></g>`;
  }).join("");
  const active = stageView(opts.title,`<div class="wheel-box"><svg class="wheel" viewBox="-300 -300 600 600">
    <circle r="291" fill="#221328" stroke="#f8d294" stroke-width="3"/>
    <circle r="284" fill="none" stroke="#ffe3af" stroke-width="5" stroke-dasharray="2 8"/>
    ${wedges}<circle r="82" fill="#291b3c" stroke="#f0c68e" stroke-width="3"/>
    </svg><div class="pointer"></div>${action("spin","转","", "hub")}</div>`,
    `<p>${choices.length} 首候选 · 指针停在哪首就唱哪首</p>
      <div class="choices">${action("wheel","换一组","shuffle")}${action("spin","开始旋转","wheel","pill primary")}</div>`,"spinning");
  active.spin = () => {
    if (!active.spin) return;
    active.spin = null;
    const target = Math.floor(Math.random()*choices.length);
    const degrees = 6*360-target*angle;
    const dial = $(".wheel");
    $(".hub").disabled = true;
    $(".stage-controls").innerHTML = `<p>转盘抽取中</p>${skipButton()}`;
    let last = 0;
    animateStage(4300,(_,u)=>{
      const rotation = degrees*(1-(1-Math.min(1,u/.92))**3);
      dial.style.transform = `rotate(${rotation}deg)`;
      const notch = Math.round(rotation/angle);
      if (notch !== last) chime(notch);
      last = notch;
    },()=>celebrate(choices[target],opts));
  };
}

function cards(pool, opts) {
  const choices = sample(pool,9);
  const deck = choices.map((song,i) =>
    `<button class="face" style="--i:${i}" data-action="flip" data-id="${i}" aria-label="翻开第 ${i+1} 张">
       <span class="sides"><span class="front"><b>${i+1}</b>${icon("flower")}</span>
       <span class="reverse" aria-hidden="true">${songName(song)}</span></span></button>`).join("");
  const active = stageView(opts.title, `<div class="deck">${deck}</div>`,
    `<p>观众选数字，点击翻牌或按数字键</p>${action("cards","重新洗牌","shuffle")}`, "picking");
  active.flip = i => {
    if (!choices[i] || !active.flip) return;
    active.flip = null;
    const chosen = $(".deck").children[i];
    chosen.classList.add("chosen");
    $(".deck").classList.add("picked");
    $(".stage-controls").innerHTML = skipButton();
    chime(3);
    animateStage(1250,()=>{},()=>celebrate(choices[i],opts));
  };
}

document.addEventListener("keydown", event => {
  if (!panel.open || !stage || event.repeat || event.isComposing ||
      event.metaKey || event.ctrlKey || event.altKey) return;
  if (event.key === " " && (stage.skip || stage.spin)) {
    event.preventDefault();
    (stage.skip || stage.spin)();
  }
  if (/^[1-9]$/.test(event.key)) stage.flip?.(Number(event.key)-1);
});
