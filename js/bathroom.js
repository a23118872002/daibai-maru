// 浴室：跳進浴缸泡澡（下半身藏在浴缸裡）、跳上馬桶坐著
const HOP_MS = 450, HOP_HIGH = 18;
const SPOTS = {
  tub:    { x: () => TUB.x, feet: 70, frame: 2, act: 'bath' },
  toilet: { x: () => station('bath', 'toilet').center, feet: 82, frame: 7, act: 'shy' },
};
const floorDrawActor = drawActor;
drawActor = (who, now) => {
  const a = actor[who];
  if (S.chars[who].room !== 'bath' || a.climb) return floorDrawActor(who, now);
  // 不管是按的還是自己去洗的，只要在泡澡就進浴缸
  if (a.act === 'bath' && (!a.jump || a.jump.kind !== 'tub' || now > a.jump.start + a.jump.ms)) {
    a.jump = { kind: 'tub', from: a.x, start: now, ms: Math.max(HOP_MS * 2, a.until - now) };
    a.x = TUB.x;
  }
  const j = a.jump, spot = j && SPOTS[j.kind];
  if (!j || a.act !== spot.act || now > j.start + j.ms) { if (j && now > j.start) a.jump = null; return floorDrawActor(who, now); }
  const t = now - j.start;
  const up = Math.min(1, t / HOP_MS), down = Math.max(0, (t - (j.ms - HOP_MS)) / HOP_MS); // 跳上去、最後跳下來
  const k = up - down, arc = up < 1 ? Math.sin(Math.PI * up) : down > 0 ? Math.sin(Math.PI * down) : 0;
  const to = spot.x(), x = Math.round(j.from + (to - j.from) * Math.min(1, up));
  const feet = Math.round(FLOOR + (spot.feet - FLOOR) * k - arc * HOP_HIGH);
  const bob = k === 1 && j.kind === 'tub' ? Math.floor(now / 420) % 2 : 0;
  drawSprite(who, k === 1 ? spot.frame : 0, x - 32, feet - 58 + bob, false, null);
  if (j.kind === 'tub' && k > .6) { // 從缸緣開始把浴缸蓋回去，下半身就在缸裡
    const bg = img('bg_bath.png');
    ctx.drawImage(bg, 0, 62, 48, 34, 0, 62, 48, 34);
    ctx.fillStyle = '#fff'; // 缸邊的泡沫
    for (let i = 0; i < 7; i++) { ctx.beginPath(); ctx.arc(6 + i * 6, 62 + (i + Math.floor(now / 300)) % 2, 3 + i % 2, 0, 7); ctx.fill(); }
  }
};
