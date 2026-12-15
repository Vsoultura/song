"use strict";

// 每个场景只记录一小段时间内的计数。升档比降档慢，避免直播负载变化时反复调整画布。
function createCadence() {
  const interval=1000/60;
  let due=0,last=null,elapsed=0,frames=0,stable=0,level=0;
  function reset() {
    due=elapsed=frames=stable=0;
    last=null;
  }
  function tick(now) {
    if(now<due-1) return false;
    // 沿用上次的目标时刻，保留刷新间隔的小数余量。迟到时不补画已错过的帧。
    due=Math.max(due+interval,now+1);
    if(last!==null) {
      // 首次编译、窗口切换等偶发长帧不应该永久降低画质。
      elapsed+=Math.min(64,now-last);
      frames++;
      if(elapsed>=1500) {
        const fps=frames*1000/elapsed;
        stable=fps>=56 ? stable+1:0;
        if(fps<49) level=Math.min(3,level+1);
        else if(stable>=5 && level>0) {
          level--;
          stable=0;
        }
        elapsed=frames=0;
      }
    }
    last=now;
    return true;
  }
  // OBS 的轻量模式先减少环境开销。只有持续掉帧才降低主角分辨率。
  return {tick,reset,
    get tier(){return Math.max(level,state.lightEffects ? 2:0);},
    get actorTier(){return level;}
  };
}
