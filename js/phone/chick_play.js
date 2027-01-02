// 後院小雞互玩：判定在 動畫規範第 9 節。動作表在 chick_data.js。會移動的動作（walk）靠左邊太近時改朝右爬。
let chickAct = null, chickActNext = 0;

function chickMenuOpen() {
  return mode !== 'home' || !$('panel').hidden || ($('phone') && !$('phone').hidden);
}
function chickInAct(i) {
  return chickAct && chickAct.who.includes(i);
}
function endChickAct(now) {
  chickAct = null;
  chickActNext = now + 8000 + Math.random() * 4000;
}
function nearGroup(ids, n) {
  const pos = i => birds[i];
  if (n === 2) {
    let best = null, dmin = 22;
    for (let a = 0; a < ids.length; a++) for (let b = a + 1; b < ids.length; b++) {
      const pa = pos(ids[a]), pb = pos(ids[b]);
      const d = Math.abs(pa.x - pb.x);
      if (d < 28 && d >= 6 && d < dmin) { dmin = d; best = pa.x <= pb.x ? [ids[a], ids[b]] : [ids[b], ids[a]]; }
    }
    return best;
  }
  if (n !== 3) return null;
  let best = null, dmin = 40;
  for (let a = 0; a < ids.length; a++) for (let b = a + 1; b < ids.length; b++) for (let c = b + 1; c < ids.length; c++) {
    const p = [ids[a], ids[b], ids[c]].sort((i, j) => pos(i).x - pos(j).x);
    const d = pos(p[2]).x - pos(p[0]).x;
    if (d < dmin && d > 10) { dmin = d; best = p; }
  }
  return best;
}
function pickChickAct(now) {
  if (chickAct || now < chickActNext) return;
  if (room() !== 'yard' || chickMenuOpen()) return;
  if (S.asleep && isNight()) return;
  const ready = [];
  farm().chicks.forEach((c, i) => {
    const b = birds[i];
    if (!b || !b.shown || away(c) || !lively(c) || c.trip) return;
    if (b.jump > now || b.target !== null) return;
    if (now - (b.stillFrom || 0) < 1000) return;
    ready.push(i);
  });
  if (!ready.length) return;
  const pool = CHICK_SOLO.map(k => [k, 1]);
  if (ready.length >= 2) CHICK_DUO.forEach(k => pool.push([k, 2]));
  if (ready.length >= 3) CHICK_TRIO.forEach(k => pool.push([k, 3]));
  const [name, n] = pool[Math.random() * pool.length | 0];
  const act = CHICK_ACTS[name];
  if (!act) return;
  const who = n === 1 ? [ready[Math.random() * ready.length | 0]] : nearGroup(ready, n);
  if (!who) return;
  const b0 = birds[who[0]];
  chickAct = { name, who, start: now, x0: b0.x, y0: b0.y, mirror: !!act.walk && b0.x < 14 };
  who.forEach(i => { birds[i].target = null; birds[i].next = now + 4000; });
}
function chickActRows(now) {
  if (!chickAct) return null;
  const act = CHICK_ACTS[chickAct.name];
  let t = now - chickAct.start, k = 0;
  while (k < act.steps.length && t >= act.steps[k][0]) t -= act.steps[k++][0];
  if (k >= act.steps.length) {
    if (act.walk) birds[chickAct.who[0]].x = chickAct.x0 + act.steps[k - 1][1][0][4] * (chickAct.mirror ? -1 : 1);
    endChickAct(now); return null;
  }
  return act.steps[k][1];
}
function drawChickAct(now) {
  const rows = chickActRows(now);
  if (!rows) return;
  const list = rows.slice().sort((a, b) => a[5] - b[5] || a[0] - b[0]);
  for (const [w, fr, face, flip, dx, dy] of list) {
    const i = chickAct.who[w], c = farm().chicks[i];
    if (!c) continue;
    const m = chickAct.mirror;
    drawChick(c.kind, Math.round(chickAct.x0 + (m ? -dx : dx)), chickAct.y0 + dy, fr, m ? !flip : !!flip, face || null);
  }
}
