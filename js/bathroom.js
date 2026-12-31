// 浴室：跳進浴缸泡澡（下半身藏在浴缸裡）、跳上馬桶坐著
const HOP_MS = 450, HOP_HIGH = 18;
const SPOTS = {
  tub:    { x: () => furnBox(tubItem()).x + furnBox(tubItem()).size / 2, feet: 79, frame: 35, act: 'bath' }, // 35：瞇眼笑，泡澡很開心
  toilet: { x: () => station('bath', 'toilet').center, feet: 84, frame: 7, act: 'shy' },
};
// 蓮蓬頭只有浴缸在旁邊、有人在泡澡時才灑水
function drawShowerWater(tub, now) {
  const head = S.rooms.bath.find(i => i.id === 'shower');
  if (!head) return;
  const h = furnBox(head), t = furnBox(tub), k = h.size / 48;
  if (Math.abs(h.x + h.size / 2 - t.x - t.size / 2) > 48) return;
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
const floorDrawActor = drawActor;
drawActor = (who, now) => {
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
  const low = j.kind === 'tub' ? tb.y + tb.size - 13 : spot.feet; // 泡到缸裡的深度
  const feet = Math.round(FLOOR + (low - FLOOR) * k - arc * HOP_HIGH);
  const bob = k === 1 && j.kind === 'tub' ? Math.floor(now / 420) % 2 : 0;
  if (k === 1 && j.kind === 'toilet') drawSitting(who, x, furnBox(S.rooms.bath.find(i => i.id === 'toilet') || { x: 64, y: 46, s: 1 }).y + 32, now);
  else drawSprite(who, k === 1 ? spot.frame : 0, x - 32, feet - 58 + bob, false, null);
  if (j.kind === 'tub' && k > .6) { // 從缸緣開始把浴缸蓋回去，下半身就在缸裡
    drawFurniture({ ...tub, skin: `${tub.skin || tub.id}_front` }, 0, true); // 遮罩：缸身、水、泡沫擋在角色前面
    spr('vfx_foam', tb.x, tb.y + 14, now / 400, 2); // 缸邊的泡沫
    drawShowerWater(tub, now);
  }
};
