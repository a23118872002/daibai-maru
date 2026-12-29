// 兩隻在同一個房間時保持距離，不要疊在一起
const GAP = 32;                       // 身體剛好不疊住的中心距離
const goalX = k => actor[k].target ?? actor[k].x;
const fits = x => x >= 24 && x <= 104;
// 在對方旁邊挪一小步：留在自己原本那一側，那邊沒位置才換邊
const spotNear = (stay, from) => { const side = from >= stay ? 1 : -1; return fits(stay + side * GAP) ? stay + side * GAP : stay - side * GAP; };
const together = () => Object.keys(CHARS).every(k => S.chars[k].room === room());
const busy = k => actor[k].until || actor[k].asleep || actor[k].climb;

// 走進有人的房間：快撞到就停在對方前面；前面沒位置，對方才挪一步
const crowdedComeIn = comeIn;
comeIn = (who, side) => {
  crowdedComeIn(who, side);
  const mate = who === 'daibai' ? 'maru' : 'daibai', a = actor[who];
  if (S.chars[mate].room !== S.chars[who].room) return;
  const m = goalX(mate);
  let stop = a.climb ? 64 : a.target;
  if (side === 'right' && stop < m + GAP && fits(m + GAP)) stop = m + GAP;
  if (side === 'left' && stop > m - GAP && fits(m - GAP)) stop = m - GAP;
  if (!a.climb) a.target = stop;
  if (!busy(mate) && Math.abs(m - stop) < GAP - 2) Object.assign(actor[mate], { target: spotNear(stop, m), run: true });
};

let seenRoom = null;
function keepApart() {
  const here = room(), entering = here !== seenRoom;
  seenRoom = here;
  if (mode !== 'home' || !together() || (duo && performance.now() < duo.until)) return;
  const me = S.active, mate = other();
  if (actor.daibai.climb || actor.maru.climb || actor.daibai.leaving || actor.maru.leaving || Math.abs(goalX(me) - goalX(mate)) >= GAP - 2) return;
  // 正在做事的不動，讓另一隻走開；兩隻都閒著就讓沒在操控的那隻讓
  const mover = !busy(mate) ? mate : !busy(me) ? me : null;
  if (!mover) return;
  const stay = mover === me ? mate : me, to = spotNear(goalX(stay), actor[mover].x);
  if (entering && actor[mover].target === null) actor[mover].x = to; // 剛切到這個畫面：直接站好
  else Object.assign(actor[mover], { target: to, run: true });
}
setInterval(keepApart, 100);
