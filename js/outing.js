// 外出活動的動畫：散步、坐長椅、買到東西。點畫面可以跳過
let outing = null; // { kind, start, ms, done }

function playOuting(kind, ms, done) {
  outing = { kind, start: performance.now(), ms, done };
  $('toast').innerHTML = '';
  $('shop').classList.add('playing'); // 演的時候先收起櫃台選單
}
function endOuting() {
  if (!outing) return;
  const { done } = outing; outing = null;
  $('shop').classList.remove('playing');
  if (done) done();
}
// 小圖都用 game.js 的 spr()，照原尺寸畫（圖由 tools/draw_vfx.py 產生）
const note = (x, y) => spr('vfx_note', x - 2, y - 8);
const heart = (x, y) => spr('vfx_heart', x - 2, y - 2);

// 坐長椅用第 28 格（正面坐、手放腿上、平常的臉）。FRAMES.sit 那兩格配的是害羞臉，這裡不用
// seat：格子裡屁股那一排；neck：呼吸時這一排以上往下 1 點；dx：身體對準椅子中間
const BENCH = { frame: 28, x: 32, seat: 78, ground: 54, maru: { dx: 1, seat: 56, neck: 47 }, daibai: { dx: 1, seat: 56, neck: 47 } }; // 椅面在 tools/draw_park.py
function drawOnBench(who, t, now) {
  const b = BENCH[who], x = BENCH.x + b.dx, y = BENCH.seat - b.seat;
  ctx.fillStyle = 'rgba(110,60,30,.3)';
  ctx.fillRect(BENCH.x + 20, BENCH.seat - 2, 24, 3); ctx.fillRect(BENCH.x + 18, BENCH.seat - 1, 28, 2);
  const d = t < .15 ? 2 : Math.floor(now / 900) % 2; // 剛坐下壓一下，之後慢慢呼吸
  if (!d) return drawSprite(who, BENCH.frame, x, y);
  const part = (top, h, shift) => {
    ctx.save(); ctx.beginPath(); ctx.rect(0, y + top, 128, h); ctx.clip();
    drawSprite(who, BENCH.frame, x, y + shift); ctx.restore();
  };
  part(b.neck, 60, 0); part(-40, b.neck + 40, d);
}

const SHOW = {
  // 公園散步：角色側身走，風景往後退（遠的慢、近的快；圖是 256 寬頭尾相接），蝴蝶跟著飛
  stroll(t, now) {
    const scroll = (name, v) => { const x = Math.floor(t * v) % 256; drawLayer(name, x); drawLayer(name, x - 256); };
    drawLayer('sky');
    scroll('walk_far', 22);
    scroll('walk_near', 46);
    const list = FRAMES.walk, step = Math.floor(now / 160);
    const friend = friendAt('park'); // 剛好遇到就一起走
    if (friend) { standShadow(friend, 64, 56 - (step + 1) % 2, 56); drawSprite(friend, list[(step + 2) % list.length], 64, 56 - (step + 1) % 2); }
    standShadow(S.active, 28, 58 - step % 2, 58);
    drawSprite(S.active, list[step % list.length], 28, 58 - step % 2);
    drawFollowers(now, 88, 84);
    scroll('walk_front', 46); // 腳邊的草蓋住一點腳，像走在草叢裡
    spr('prop_butterfly', 16 + Math.sin(t * 2.2) * 14, 36 + Math.sin(t * 5) * 7, now / 120, 2);
    if (t > 2.4) note(70 + Math.sin(t * 4) * 3, 52 - ((t - 2.4) * 8) % 18);
  },
  // 坐長椅：走過去、坐下、看落葉和小鳥
  bench(t, now) {
    drawLayer('sky'); drawLayer('bg_in_park');
    const walk = Math.min(1, t / 1.1), x = Math.round(4 + (BENCH.x - 4) * walk), hop = (t - 1.1) / .35;
    const sitting = walk === 1, who = S.active;
    drawFriend(66, 58, now, 'park'); // 朋友站在長椅右邊
    if (!sitting) standShadow(who, x, BENCH.ground);
    if (!sitting) drawSprite(who, FRAMES.walk[Math.floor(now / 160) % 4], x, BENCH.ground, true); // 走過去時面向右邊
    else if (hop < 1) { // 輕輕跳上椅子
      const up = (BENCH.seat - BENCH[who].seat - BENCH.ground) * hop - Math.sin(Math.PI * hop) * 8;
      standShadow(who, x + BENCH[who].dx, Math.round(BENCH.ground + up), BENCH.ground);
      drawSprite(who, BENCH.frame, x + BENCH[who].dx, Math.round(BENCH.ground + up));
    } else drawOnBench(who, t - 1.45, now);
    drawFollowers(now, x - 22, 92, sitting, true); // 跟在後面走，坐下後停在左邊
    for (let i = 0; i < 4; i++) { // 落葉
      const y = (t * (14 + i * 3) + i * 29) % 100;
      spr('prop_leaf', 12 + i * 31 + Math.sin(t * 2 + i) * 6, y - 2, (i % 2 ? 0 : 3) + [0, 1, 2, 1][Math.floor(now / 260 + i) % 4], 6);
    }
    if (t > 1.8) { // 小鳥飛來停在椅子旁
      const k = Math.min(1, (t - 1.8) / .9), bx = 128 - 28 * k, by = 40 + 32 * k + (k === 1 && Math.floor(now / 300) % 3 === 0 ? -2 : 0);
      spr('prop_bird', bx - 4, by - 5, k < 1 ? 1 + Math.floor(now / 100) % 2 : 0, 3);
    }
    if (t > 3) { note(78, 46 - ((t - 3) * 7) % 16); heart(30, 36 - ((t - 3) * 6) % 14); }
  },
};

// 買到東西：袋子跳出來、金幣飛走（疊在店裡的畫面上）
function drawBought(t, now) {
  // 店裡從角色頭上跳出來；百貨的商品卡在正中間，就蓋在卡片上
  const mall = mode === 'store', cx = mall ? 64 : 38, top = mall ? 42 : 36; // 百貨上面有提示字，袋子放低一點
  const up = Math.min(1, t / .35), hop = t > .35 ? Math.abs(Math.sin((t - .35) * 7)) * 3 * Math.max(0, 1 - (t - .35)) : 0;
  const y = top + 24 * (1 - up) ** 2 - hop;
  spr('prop_shop_bag', cx - 17, y);
  for (let i = 0; i < 2; i++) { // 兩枚金幣轉著飛走
    const k = (t - i * .15) / .8;
    if (k < 0 || k > 1) continue;
    const dir = mall && i ? -1 : 1, x = cx + dir * (14 + k * (mall ? 40 : 56 - i * 10)), cy = top + 22 - (Math.sin(k * Math.PI * .8) * 24 + k * 6) * (mall ? .5 : 1);
    spr('vfx_coin', x - 7, cy - 7, t * 14 + i * 2, 4);
  }
  (mall ? [[-24, 6], [24, 4], [-22, 28], [22, 26]] : [[-22, 4], [20, 0], [-20, 30], [22, 28]]).forEach(([dx, dy], i) => {
    const k = t - .3 - i * .12;
    if (k > 0) spr('vfx_spark', cx + dx - 6, top + dy - 6, k * 9, 4);
  });
}

let lastGold = S.gold, boughtAt = 0;
function withOuting(plain) {
  return now => {
    if (S.gold < lastGold && !outing) boughtAt = now; // 錢變少＝買到東西了
    lastGold = S.gold;
    if (outing) {
      const t = (now - outing.start) / 1000;
      if (t * 1000 >= outing.ms) endOuting(); else return SHOW[outing.kind](t, now);
    }
    plain(now);
    if (boughtAt && now - boughtAt < 1500) drawBought((now - boughtAt) / 1000, now);
  };
}
drawShop = withOuting(drawShop);
drawStore = withOuting(drawStore);

// 散步：好處照舊，先演完再把結果寫出來
const quietStroll = stroll;
stroll = () => {
  const before = S.strolled;
  quietStroll();
  if (S.strolled === before) return;
  const result = $('toast').textContent;
  playOuting('stroll', 5500, () => toast(result));
};
SCENES.park.menu = () => [['散步', () => stroll()]];
const sitBench = () => playOuting('bench', 6000, () => toast('坐著發呆，好悠閒'));

// 在超市、培育屋買東西時，選單晚一點再跳回來，才看得到提袋動畫
const shownAfterBuy = open => () => {
  if (mode !== 'shop' || S.gold >= lastGold) return open();
  setTimeout(() => { if (mode === 'shop' && $('panel').hidden) open(); }, 1400);
};
market = shownAfterBuy(market);
buyFeed = shownAfterBuy(buyFeed);

// 演到一半離開這個畫面就直接收掉；點畫面跳過
const stayMode = setMode;
setMode = m => { outing = null; boughtAt = 0; lastGold = S.gold; $('shop').classList.remove('playing'); stayMode(m); };
$('screen').addEventListener('pointerdown', e => {
  if (outing) { if (performance.now() - outing.start > 400) endOuting(); return; }
  if (mode !== 'shop' || inside !== 'park') return; // 在公園點長椅（或站在旁邊的自己），就走去坐下
  const r = $('screen').getBoundingClientRect(), x = (e.clientX - r.left) / r.width * 128, y = (e.clientY - r.top) / r.height * 128;
  if (x >= 14 && x <= 96 && y >= 46 && y <= 126) { sfx.tap(); sitBench(); }
});
