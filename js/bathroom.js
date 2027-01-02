// 浴室：跳進浴缸泡澡（下半身藏在浴缸裡）、跳上馬桶坐著
const HOP_MS = 450, HOP_HIGH = 18;
const SPOTS = {
  tub:    { x: () => { const b = furnBox(tubItem()); return b.x + (b.w || b.size) / 2; }, feet: 79, frame: 35, act: 'bath' }, // 35：瞇眼笑，泡澡很開心
  toilet: { x: () => station('bath', 'toilet').center, feet: 84, frame: 7, act: 'shy' },
};
// 蓮蓬頭只有浴缸在旁邊、有人在泡澡時才灑水
function drawShowerWater(tub, now) {
  const head = S.rooms.bath.find(i => i.id === 'shower');
  if (!head) return;
  const h = furnBox(head), t = furnBox(tub), k = (h.w || h.size) / 48;
  if (Math.abs(h.x + (h.w || h.size) / 2 - t.x - (t.w || t.size) / 2) > 48) return;
  [13, 17, 21, 25, 29, 33].forEach((dx, n) => {
    const x = h.x + Math.round((head.f ? 48 - dx : dx) * k), y = h.y + Math.round(22 * k) + (Math.floor(now / 60) + n * 7) % 24;
    ctx.fillStyle = '#ffffff'; ctx.fillRect(x, y - 1, 1, 1);
    ctx.fillStyle = '#7faac6'; ctx.fillRect(x, y, 1, 3);
  });
}
// 坐在馬桶上：直接用精靈圖畫好的坐姿（33、34 格），坐在座墊上
function drawSitting(who, x, seat, now) {
  drawSprite(who, FRAMES.sit[Math.floor(now / 700) % 2], x - 32, seat - FOOT[who], false, null);
}

drawActor.around(floorDrawActor => (who, now) => {
  const a = actor[who];
  if (S.chars[who].room !== 'bath' || a.climb) return floorDrawActor(who, now);
  // 不管是按的還是自己去洗的，只要在泡澡就進浴缸
  if (a.act === 'bath' && (!a.jump || a.jump.kind !== 'tub' || now > a.jump.start + a.jump.ms)) {
    a.jump = { kind: 'tub', from: a.x, start: now, ms: Math.max(HOP_MS * 2, a.until - now) };
    a.x = SPOTS.tub.x();
  }
  const j = a.jump, spot = j && SPOTS[j.kind];
  if (!j || a.act !== spot.act || now > j.start + j.ms) { if (j && now > j.start) a.jump = null; return floorDrawActor(who, now); }
  const t = now - j.start;
  const up = Math.min(1, t / HOP_MS), down = Math.max(0, (t - (j.ms - HOP_MS)) / HOP_MS); // 跳上去、最後跳下來
  const k = up - down, arc = up < 1 ? Math.sin(Math.PI * up) : down > 0 ? Math.sin(Math.PI * down) : 0;
  const to = spot.x(), x = Math.round(j.from + (to - j.from) * Math.min(1, up));
  const tub = tubItem(), tb = furnBox(tub);
  const low = j.kind === 'tub' ? tb.y + (tb.h || tb.size) - 13 : spot.feet; // 泡到缸裡的深度
  const feet = Math.round(FLOOR + (low - FLOOR) * k - arc * HOP_HIGH);
  const bob = k === 1 && j.kind === 'tub' ? Math.floor(now / 420) % 2 : 0;
  if (k === 1 && j.kind === 'toilet') drawSitting(who, x, furnBox(S.rooms.bath.find(i => i.id === 'toilet') || { x: 64, y: 46, s: 1 }).y + 32, now);
  else drawSprite(who, k === 1 ? spot.frame : 0, x - 32, feet - 58 + bob, false, null);
  if (j.kind === 'tub' && k > .6) { // 從缸緣開始把浴缸蓋回去，下半身就在缸裡
    drawFurniture({ ...tub, skin: `${tub.skin || tub.id}_front` }, 0, true); // 遮罩：缸身、水、泡沫擋在角色前面
    spr('vfx_foam', tb.x, tb.y + 14, now / 400, 2); // 缸邊的泡沫
    drawShowerWater(tub, now);
  }
});

// ---------- 洗澡要自己刷：拿沐浴球在頭上來回擦，擦了才起泡泡（使用者 2027-01-01） ----------
const SCRUB_WAIT = 45000, SCRUB_NEED = 320; // 最久泡多久、要擦多長的距離（遊戲格）
let scrub = null; // { who, x, y：沐浴球位置, done：擦了多少, drag, foam：頭上的泡泡 }
function headSpot(who) { // 泡在缸裡時頭的中心
  const tb = furnBox(tubItem());
  return { x: Math.round(tb.x + (tb.w || tb.size) / 2), y: tb.y + (tb.h || tb.size) - 13 - 40 };
}
function startScrub(who) {
  const h = headSpot(who);
  scrub = { who, x: Math.min(110, h.x + 34), y: h.y - 6, done: 0, drag: false, foam: [], over: 0 };
  toast('拿沐浴球幫他搓搓頭！');
}
function finishScrub(now) {
  const who = scrub.who, a = actor[who];
  scrub.over = now; scrub.drag = false;
  add(who, 'clean', 100); add(who, 'mood', 15); wishDone(who, 'bath');
  if (a.jump) a.jump.ms = now - a.jump.start + 1400; // 泡一下就跳出來
  a.until = now + 1400;
  toast('洗得香噴噴！清潔滿滿'); sfx.coin(); save(); ui();
}
function drawScrub(now) {
  if (!scrub) return;
  const s = scrub, a = actor[s.who];
  if (mode !== 'home' || room() !== 'bath' || S.chars[s.who].room !== 'bath' || a.act !== 'bath' || now > a.until) { scrub = null; return; }
  if (a.jump && now - a.jump.start < HOP_MS) return; // 還在跳進去
  s.foam.forEach(([x, y, f]) => spr('vfx_bubble', x - 5, y - 5 + (Math.floor(now / 300 + f) % 2), f % 4, 4));
  if (s.over) return;
  if (s.done && selfSay.who === s.who) { selfSay.who = null; $('talk').hidden = true; } // 開始刷了：泡泡框不要擋住臉
  const bob = s.drag ? 0 : Math.floor(now / 350) % 2;
  spr('prop_sponge', s.x - 13, s.y - 16 - bob);
  // 進度條（畫面下方）：空的那格畫底，再照進度蓋上滿的那一段（長條在圖的 x59～98）
  spr('prop_scrubbar', 12, 112, 0, 2);
  const full = img('prop_scrubbar.png'), w = Math.round(40 * Math.min(1, s.done / SCRUB_NEED));
  if (w && full.complete) ctx.drawImage(full, 104 + 59, 5, w, 5, 12 + 59, 112 + 5, w, 5);
}

drawLife.after(now => { drawScrub(now); });
const scrubPoint = e => { const r = $('screen').getBoundingClientRect(); return [(e.clientX - r.left) / r.width * 128, (e.clientY - r.top) / r.height * 128]; };
function scrubTo(x, y) {
  const s = scrub, h = headSpot(s.who), step = Math.min(8, Math.hypot(x - s.x, y - s.y));
  s.x = Math.round(x); s.y = Math.round(y);
  if (Math.abs(x - h.x) > 24 || Math.abs(y - h.y) > 22) return; // 沒擦到頭
  const before = Math.floor(s.done / 18);
  s.done += step;
  if (Math.floor(s.done / 18) > before) {
    s.foam.push([Math.round(h.x + Math.random() * 36 - 18), Math.round(h.y - 16 + Math.random() * 18), s.foam.length]);
    tone(700 + Math.random() * 500, .05, 0, 'sine', .04);
  }
  if (s.done >= SCRUB_NEED) finishScrub(performance.now());
}
$('screen').addEventListener('pointerdown', e => {
  if (!scrub || scrub.over || mode !== 'home') return;
  scrub.drag = true; $('screen').setPointerCapture(e.pointerId); e.preventDefault();
  const [x, y] = scrubPoint(e); scrub.x = Math.round(x); scrub.y = Math.round(y);
});
$('screen').addEventListener('pointermove', e => { if (scrub && scrub.drag && !scrub.over) scrubTo(...scrubPoint(e)); });
for (const type of ['pointerup', 'pointercancel']) $('screen').addEventListener(type, () => { if (scrub) scrub.drag = false; });
// 刷的時候點畫面不會點到角色和家具
$('screen').addEventListener('click', e => { if (scrub) e.stopImmediatePropagation(); }, true);
$('screen').style.touchAction = 'none';

addEventListener('DOMContentLoaded', () => { // 刷澡時他不自己碎念
  pickLine.around(talkPick => who => (scrub && scrub.who === who ? null : talkPick(who)));
});
