"use strict";

// 使用模拟的显示器时钟，确保刷新率、后台等待和一次性延迟不会误触发长期降档。
const assert=require("node:assert/strict");
const {readFileSync}=require("node:fs");
const state={lightEffects:false};
const createCadence=Function("state",readFileSync(__dirname+"/../cadence.js","utf8")+
  "\nreturn createCadence;")(state);

let now=0;
function play(clock,hz,seconds) {
  let shown=0;
  for(let i=0;i<hz*seconds;i++) {
    now+=1000/hz;
    if(clock.tick(now)) shown++;
  }
  return shown;
}
for(const hz of [60,75,90,120,144,165,240]) {
  const clock=createCadence();
  const shown=play(clock,hz,12);
  assert(Math.abs(shown-720)<=2,`${hz} Hz 实际绘制 ${shown} 帧`);
  assert.equal(clock.tier,0);
}

const clock=createCadence();
play(clock,60,1);
now+=800;
play(clock,60,3);
assert.equal(clock.tier,0);
play(clock,30,7);
assert.equal(clock.tier,3);
clock.reset();
now+=60000;
play(clock,60,4);
assert.equal(clock.tier,3);
play(clock,60,22);
assert.equal(clock.tier,0);
state.lightEffects=true;
assert.equal(clock.tier,2);
assert.equal(clock.actorTier,0);
assert.equal(play(clock,60,4),240);
play(clock,30,7);
assert.equal(clock.actorTier,3);
state.lightEffects=false;
play(clock,60,25);
assert.equal(clock.actorTier,0);
assert.equal(clock.tier,0);
console.log("帧率上限、异常长帧、降档、暂停、恢复与轻量模式通过");
