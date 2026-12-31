// 兩隻在同一個房間時保持距離，不要疊在一起
const GAP = 44;                       // 中心距離：身體寬 40，臉之間留一點空，看起來才不像在親（使用者 2026-12-31）
const goalX = k => actor[k].target ?? actor[k].x;
const LEFT = 22, RIGHT = 106;        // 站得到的最左和最右
const fits = x => x >= LEFT && x <= RIGHT;
// 在對方旁邊挪一小步：留在自己原本那一側，那邊沒位置才換邊；對方站正中間、兩邊都差一點時就走到底
const spotNear = (stay, from) => {
  const side = from >= stay ? 1 : -1, here = stay + side * GAP, there = stay - side * GAP;
  return fits(here) ? here : fits(there) ? there : Math.max(LEFT, Math.min(RIGHT, here));
};
const together = () => inRoom().length === Object.keys(CHARS).length;
const busy = k => actor[k].until || actor[k].asleep || actor[k].climb;

// 走進有人的房間：快撞到就停在對方前面；前面沒位置，對方才挪一步
const crowdedComeIn = comeIn;
comeIn = (who, side) => {
  crowdedComeIn(who, side);
  const mate = who === 'daibai' ? 'maru' : 'daibai', a = actor[who];
  if (S.chars[mate].room !== S.chars[who].room || isAway(mate)) return;
  const m = goalX(mate);
  let stop = a.climb ? 64 : a.target;
  if (side === 'right' && stop < m + GAP && fits(m + GAP)) stop = m + GAP;
  if (side === 'left' && stop > m - GAP && fits(m - GAP)) stop = m - GAP;
  if (!a.climb) a.target = stop;
  if (!busy(mate) && Math.abs(m - stop) < GAP - 2) Object.assign(actor[mate], { target: spotNear(stop, m), run: true });
};

// 同一間房散步：只在自己那一側、離對方夠遠的地方挑落腳點，才不會走過去又被推回來
const strollAlone = strollSpot;
strollSpot = who => {
  if (!together()) return strollAlone(who);
  const m = goalX(who === 'daibai' ? 'maru' : 'daibai'), onLeft = actor[who].x < m;
  const lo = onLeft ? LEFT : m + GAP, hi = onLeft ? m - GAP : RIGHT;
  return hi > lo ? lo + Math.random() * (hi - lo) : null;
};

let seenRoom = null;
// 雙人互動：兩隻先走到位置再開始，不要瞬間跳過去（畫面才不會閃一下）
let gathering = null;
const duoNow = startDuo;
startDuo = (id, manual) => {
  if (gathering) return;
  if (manual && duoBlocked(id)) return duoNow(id, manual); // 讓原本的提示照常出現
  if (manual) wake();
  const gap = DUOS[id].gap, spots = { daibai: 64 - gap, maru: 64 + gap };
  for (const [k, x] of Object.entries(spots)) Object.assign(actor[k], { asleep: false, act: 'idle', until: 0, run: false, target: x, next: performance.now() + 5000 });
  nextMeet = Date.now() + 30000;
  const from = performance.now(), here = room();
  gathering = setInterval(() => {
    const there = Object.entries(spots).every(([k, x]) => Math.abs(actor[k].x - x) < 1);
    if (!there && performance.now() - from < 5000 && room() === here && mode === 'home') return;
    clearInterval(gathering); gathering = null;
    if (room() === here && mode === 'home' && together()) { for (const [k, x] of Object.entries(spots)) { actor[k].x = x; actor[k].target = null; } duoNow(id, manual); }
  }, 100);
};

function keepApart() {
  const here = room(), entering = here !== seenRoom;
  seenRoom = here;
  if (mode !== 'home' || gathering || !together() || (duo && performance.now() < duo.until)) return;
  const me = S.active, mate = other();
  if (actor.daibai.climb || actor.maru.climb || actor.daibai.leaving || actor.maru.leaving || Math.abs(goalX(me) - goalX(mate)) >= GAP - 2) return;
  // 正在做事的不動，讓另一隻走開；兩隻都閒著就讓沒在操控的那隻讓
  const mover = !busy(mate) ? mate : !busy(me) ? me : null;
  if (!mover) return;
  const stay = mover === me ? mate : me, want = spotNear(goalX(stay), actor[mover].x);
  // 讓開的地方也要站得下，不然走過去又被家具擠回來、一直來回
  const ok = x => Math.abs(x - goalX(stay)) >= GAP - 2 && [0, 10, 20].some(d => clearLane(here, d, x, x)) && canReach(here, actor[mover].x, actor[mover].depth || 0, x);
  const to = ok(want) ? want : Array.from({ length: 29 }, (_, i) => LEFT + i * 3).filter(ok).sort((p, q) => Math.abs(p - actor[mover].x) - Math.abs(q - actor[mover].x))[0];
  if (to === undefined) return; // 走不開就先站著
  if (entering && actor[mover].target === null) actor[mover].x = to; // 剛切到這個畫面（還沒看到他原本站哪）：直接站好
  else Object.assign(actor[mover], { target: to, run: true });
}
setInterval(keepApart, 100);
