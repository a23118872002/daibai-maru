// 公園長場景（三個畫面寬）：點哪裡走到哪裡；長椅坐多久都可以、溜滑梯、水池放葉子船；小鳥自己飛來。
// 圖：tools/draw_park_long.py --game。座標用長畫面（0～383），畫面只看 cam 起的 128 點。
// 動作用精靈圖的分層組圖：正面 idle、側走 8～10、背走 41～43（爬梯子）、坐 28～30。
const PARKWALK = (() => {
  const FEET = 58, PATH = 119, SPEED = 42;                 // 腳底在格子裡第幾排、步道高度、每秒走幾點
  const BENCH_X = 68, SIT_Y = 32;                           // 長椅中心、坐下時角色格子的上緣
  const LADDER = { x: 154, y: 103, tx: 168, ty: 58 };      // 梯子腳、梯子頂
  const TOP = { x: 184, y: 56 }, LAND = 224;               // 平台上坐的位置、滑下來落地的位置
  const LOOK_X = 290;                                      // 看水的位置（池塘左邊，面向右）
  const SPOTS = [[62, 68], [111, 37], [135, 117], [178, 32], [281, 37], [366, 101], [226, 117]]; // 小鳥停的地方＝腳底踩到的那一排（長椅背、燈頂、滑梯扶手頂、路面、石頭）
  const p = { state: 'stand', sec: 0, x: 40, x0: 40, cam0: 0, cam: 0, t0: 0, then: null, target: 40, dir: 1, oy: PATH - FEET, boats: [], birds: [], nextBird: 0, last: 0, happy: 0, done: false };

  const set = (state, now = performance.now()) => { p.state = state; p.t0 = now; if (state === 'top') hintOnce(); };
  function hintOnce() { // 每次爬上去提示一次，1.5 秒收掉
    toast('點一下往下滑！', 'slide');
    clearTimeout(toastTimer); toastTimer = setTimeout(() => ($('toast').innerHTML = ''), 1500);
  }
  // 左右箭頭：一次滑一個畫面，角色走過去
  function page(d) {
    const to = p.sec + d;
    if (to < 0 || to > 2 || ['hop', 'down', 'climb', 'slide', 'land', 'move'].includes(p.state)) return;
    sfx.tap();
    if (p.state === 'sit') { p.then = () => page(d); set('down'); return; }
    if (p.state === 'top') return;
    p.sec = to; p.x0 = p.x; p.cam0 = p.cam; p.target = to * 128 + (d > 0 ? 30 : 98); p.dir = d; p.then = null; set('move'); ui();
  }
  const walkTo = (x, then) => { p.target = Math.max(p.sec * 128 + 20, Math.min(p.sec === 2 ? LOOK_X : p.sec * 128 + 108, x));
    p.then = then || null; p.dir = p.target < p.x ? -1 : 1; set('walk'); }; // 上一行：第三段走到水池邊就到底了
  const reward = () => { // 玩到東西就算散過步了（好處和以前的「散步」一樣，一小時一次）
    if (!p.done && Date.now() - (S.strolled || 0) >= 3600000) quietStroll();
    p.done = true;
  };
  const boat = now => { p.boats.push({ t0: now }); if (p.boats.length > 3) p.boats.shift(); sfx.tap(); reward(); };

  function reset() {
    Object.assign(p, { state: 'stand', sec: 0, x: 40, cam: 0, target: 40, then: null, oy: PATH - FEET, boats: [], birds: [], nextBird: performance.now() + 2500, happy: 0, done: false, last: 0 });
  }

  function tap(wx, y) {
    const now = performance.now(), bird = p.birds.find(b => b.state === 'sit' && Math.abs(b.x - wx) < 8 && Math.abs(b.y - 7 - y) < 9);
    if (bird) { bird.state = 'out'; bird.t0 = now; sfx.tap(); return; }
    if (['hop', 'down', 'climb', 'slide', 'land', 'move'].includes(p.state)) return;
    if (p.state === 'top') { set('slide', now); sfx.tap(); return; }
    if (p.state === 'sit') { p.then = () => walkTo(wx); set('down', now); sfx.tap(); return; }
    sfx.tap();
    if (wx >= 38 && wx <= 100 && y >= 44 && y <= 100) return walkTo(BENCH_X, () => set('hop'));
    if (wx >= 138 && wx <= 242 && y >= 28 && y <= 108) return walkTo(LADDER.x, () => set('climb'));
    if (wx >= 304 && y >= 92) {
      if (p.state === 'look') return boat(now);
      return walkTo(LOOK_X, () => { set('look'); boat(performance.now()); });
    }
    if (p.state === 'stand' && Math.abs(wx - p.x) < 14 && y > 70) { p.happy = now; return; }
    walkTo(wx);
  }

  // ---------- 畫 ----------
  const px = (x, y, w, h, c) => { ctx.fillStyle = c; ctx.fillRect(Math.round(x), Math.round(y), w, h); };
  function leafBoat(x, y) {
    const night = isNight(), line = night ? '#533539' : '#7a4a38', fill = night ? '#4c7c6c' : '#74b468';
    px(x + 1, y, 7, 1, line); px(x, y + 1, 9, 1, line); px(x + 1, y + 1, 7, 1, fill); px(x + 2, y + 2, 5, 1, line);
    px(x + 4, y - 4, 1, 4, line); px(x + 5, y - 4, 2, 1, line); px(x + 5, y - 3, 3, 1, night ? '#a06c90' : '#f892a4'); px(x + 5, y - 2, 2, 1, line);
  }
  // 滑梯遮罩：平台高度、滑道弧線以下的身體不畫；平台上面的尾巴照常露出來
  function behindSlide(cam, fn) {
    ctx.save(); ctx.beginPath();
    ctx.moveTo(-64, -64); ctx.lineTo(192, -64); ctx.lineTo(192, 97);
    ctx.lineTo(238 - cam, 97); ctx.quadraticCurveTo(204 - cam, 99, 190 - cam, 59); ctx.lineTo(-64, 59);
    ctx.closePath(); ctx.clip(); fn(); ctx.restore();
  }
  // 上半身往下壓 d 點（呼吸、落地、彎腰），腳不動
  function pressed(who, frame, ox, oy, flip, d, neck = 47) {
    if (!d) return drawSprite(who, frame, ox, oy, flip);
    const part = (top, h, shift) => { ctx.save(); ctx.beginPath(); ctx.rect(0, oy + top, 128, h); ctx.clip(); drawSprite(who, frame, ox, oy + shift, flip); ctx.restore(); };
    part(neck, 64, 0); part(-40, neck + 40, d);
  }

  // 晚上路燈的暖光：燈頭一圈圈暈開、地上一塊光，邊緣是一階一階的像素圓
  const LAMPS = [[36, 47], [109, 47], [222, 47], [281, 47]]; // 燈頭中心（和 tools/draw_park_long.py 一起改）
  function disc(cx, cy, rx, ry, c) {
    for (let y = -ry; y <= ry; y++) {
      const half = Math.round(rx * Math.sqrt(1 - (y / (ry + .5)) ** 2));
      px(cx - half, cy + y, half * 2 + 1, 1, c);
    }
  }
  function lampGlow(cam, now) {
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    LAMPS.forEach(([x, y], i) => {
      const sx = x - cam; if (sx < -30 || sx > 158) return;
      const a = 1 + Math.sin(now / 700 + i * 2) * .08; // 很慢地一明一暗
      for (const [r, o] of [[19, .06], [13, .08], [8, .12]]) disc(sx, y, r, r, `rgba(255,170,70,${o * a})`);
      for (const [rx, o] of [[24, .07], [17, .09], [10, .10]]) disc(sx - 2, 112, rx, Math.round(rx / 3), `rgba(255,180,80,${o * a})`);
    });
    ctx.restore();
  }

  function birds(now) {
    if (now >= p.nextBird && p.birds.length < 2) {
      const free = SPOTS.filter(([x]) => Math.abs(x - p.x) > 26 && x > p.cam + 6 && x < p.cam + 122 && !p.birds.some(b => b.sx === x));
      if (free.length) {
        const [sx, sy] = free[Math.floor(Math.random() * free.length)];
        p.birds.push({ sx, sy, x: sx, y: sy, state: 'in', t0: now, from: Math.random() < .5 ? -1 : 1, stay: 4000 + Math.random() * 6000 });
      }
      p.nextBird = now + 3000 + Math.random() * 5000;
    }
    p.birds = p.birds.filter(b => {
      let k = (now - b.t0) / 1100, fly = true, left = b.from > 0;
      if (b.state === 'in') {
        const r = 1 - Math.min(1, k); b.x = b.sx + b.from * 60 * r; b.y = b.sy - 45 * r;
        if (k >= 1) { b.state = 'sit'; b.t0 = now; }
      } else if (b.state === 'sit') {
        fly = false; b.y = b.sy - (Math.floor(now / 320) % 5 === 0 ? 1 : 0); // 停著只輕輕點一下
        if (now - b.t0 > b.stay || Math.abs(b.sx - p.x) < 14) { b.state = 'out'; b.t0 = now; }
      } else {
        left = b.from > 0; b.x = b.sx - b.from * 70 * k; b.y = b.sy - 60 * k;
        if (k >= 1) return false;
      }
      const x = Math.round(b.x - p.cam);
      ctx.save(); if (!left) { ctx.translate(x, 0); ctx.scale(-1, 1); ctx.translate(-x, 0); }
      spr('prop_bird', x - 8, b.y - 15, fly ? 1 + Math.floor(now / 100) % 2 : 0, 3);
      ctx.restore();
      return true;
    });
  }

  function draw(now) {
    const dt = p.last ? Math.min(.05, (now - p.last) / 1000) : 0; p.last = now;
    const who = S.active, t = (now - p.t0) / 1000;
    // 先更新位置
    if (p.state === 'walk') {
      const step = SPEED * dt, gap = p.target - p.x;
      if (Math.abs(gap) <= step + .5) { p.x = p.target; const then = p.then; p.then = null; set('stand', now); if (then) then(); }
      else p.x += Math.sign(gap) * step;
    }
    if (p.state === 'move') {
      const r = Math.min(1, (now - p.t0) / 900), e = r * r * (3 - 2 * r);
      p.x = p.x0 + (p.target - p.x0) * r; p.cam = p.cam0 + (p.sec * 128 - p.cam0) * e;
      if (r === 1) set('stand', now);
    } else p.cam = p.sec * 128;
    const cam = Math.round(p.cam);

    drawLayer('sky');
    drawLayer('park_long', -cam);
    if (isNight()) lampGlow(cam, now);
    for (const b of p.boats) { // 葉子船在水池裡慢慢漂
      const k = Math.min(1, (now - b.t0) / 6000);
      leafBoat(318 + 32 * k - cam, 111 + Math.round(Math.sin(now / 400 + b.t0) * .6) - (k > .5 ? 1 : 0));
    }
    if (typeof drawPal === 'function') drawPal(now);

    let ox = Math.round(p.x - 32) - cam, oy = PATH - FEET;
    const state = p.state, k = now - p.t0;
    if (state === 'walk' || state === 'move') {
      const i = Math.floor(now / 160), bob = i % 2;
      standShadow(who, ox, oy - bob, oy);
      drawSprite(who, FRAMES.walk[i % FRAMES.walk.length], ox, oy - bob, p.dir > 0); // 側走圖面向左
    } else if (state === 'hop' || state === 'down') {
      const r = Math.min(1, k / 380), u = state === 'hop' ? r : 1 - r;
      oy = Math.round(PATH - FEET + (SIT_Y - (PATH - FEET)) * u - Math.sin(Math.PI * r) * 9);
      standShadow(who, ox, oy, PATH - FEET);
      drawSprite(who, 28, ox, oy);
      if (r === 1) { if (state === 'hop') set('sit', now); else { const then = p.then; p.then = null; set('stand', now); if (then) then(); } }
    } else if (state === 'sit') {
      oy = SIT_Y;
      px(BENCH_X - cam - 12, SIT_Y + 54, 24, 2, 'rgba(110,60,30,.3)');
      pressed(who, 28, ox, oy, false, t < .15 ? 2 : Math.floor(now / 900) % 2);
      if (t > 4) reward();
    } else if (state === 'climb') {
      const r = Math.min(1, k / 1500);
      ox = Math.round(LADDER.x + (LADDER.tx - LADDER.x) * r - 32) - cam;
      oy = Math.round(LADDER.y + (LADDER.ty - LADDER.y) * r) - FEET;
      drawSprite(who, FRAMES.back[Math.floor(now / 180) % FRAMES.back.length], ox, oy);
      if (r === 1) set('top', now);
    } else if (state === 'top') {
      p.x = TOP.x; ox = TOP.x - 32 - cam; oy = TOP.y - FEET;
      behindSlide(cam, () => pressed(who, 29, ox, oy, true, t < .15 ? 2 : Math.floor(now / 900) % 2));
    } else if (state === 'slide') {
      const r = Math.min(1, k / 800), e = r * r, q = 1 - e;     // 越滑越快
      const x = q * q * 188 + 2 * q * e * 204 + e * e * 232, y = q * q * 58 + 2 * q * e * 100 + e * e * 98;
      p.x = x; ox = Math.round(x - 32) - cam; oy = Math.round(y) - FEET - 4; // 坐在滑道裡，下半身被前緣擋住
      behindSlide(cam, () => drawSprite(who, 30, ox, oy, true));
      if (r === 1) { set('land', now); sfx.coin(); }
    } else if (state === 'land') {
      const r = Math.min(1, k / 420);
      p.x = 232 + (LAND - 232) * r; ox = Math.round(p.x - 32) - cam;
      oy = Math.round(98 + (PATH - 98) * r - Math.sin(Math.PI * r) * 7) - FEET;
      pressed(who, FRAMES.happy[1], ox, oy, false, r > .8 ? 2 : 0);
      if (r === 1) { p.x = LAND; set('stand', now); p.happy = now; reward(); }
    } else if (state === 'look') {
      standShadow(who, ox, oy);
      pressed(who, FRAMES.walk[1], ox, oy, true, k < 700 ? 2 : Math.floor(now / 900) % 2);
    } else {
      const glad = p.happy && now - p.happy < 1400;
      standShadow(who, ox, oy);
      drawStanding(who, ox, oy, now, glad ? 'happy' : null, p.happy);
    }
    p.oy = oy;
    if (state === 'top' || state === 'slide') drawLayer('park_front', -cam);
    // 帶出門的小雞跟在後面（爬梯子、坐著時在地上等）
    const onGround = ['walk', 'move', 'stand', 'look'].includes(state), moving = state === 'walk' || state === 'move';
    const base = state === 'sit' || state === 'hop' || state === 'down' ? BENCH_X : ['climb', 'top', 'slide'].includes(state) ? LADDER.x : p.x;
    const right = moving ? p.dir > 0 : true;
    drawFollowers(now, Math.round(base - cam) + (right ? -44 : 14), 90, !moving, right);
    drawToy(now);
    birds(now);
  }

  // 停在原地站好（要在公園玩玩具）；爬梯子、滑梯上、換畫面中回傳 false
  function halt() {
    if (['climb', 'top', 'slide', 'land', 'move'].includes(p.state)) return false;
    p.then = null; p.target = p.x; set('stand'); return true;
  }

  return Object.assign(p, { tap, draw, reset, page, halt, screenX: () => p.x - p.cam });
})();


drawShop.around(drawBeforeParkWalk => now => (inside === 'park' ? PARKWALK.draw(now) : drawBeforeParkWalk(now)));


enterPlace.around(enterBeforeParkWalk => id => {
  if (id === 'park') { PARKWALK.reset(); if (typeof palReset === 'function') palReset('park', 110, 61); }
  enterBeforeParkWalk(id);
  if (id === 'park') ui();
  if (id === 'park' && !S.parkTip) { S.parkTip = true; toast('點地上走走，按箭頭換地方'); }
});

// 左右箭頭和屋子裡同一組

ui.after(() => {
  if (mode !== 'shop' || inside !== 'park') {
    if ($('toast').dataset.notice === 'slide') $('toast').innerHTML = ''; // 離開公園就收掉
    return;
  }
  $('navL').hidden = PARKWALK.sec === 0; $('navR').hidden = PARKWALK.sec === 2;
  navLabel($('navL'), '', '往左'); navLabel($('navR'), '', '往右');
});
for (const [id, d] of [['navL', -1], ['navR', 1]]) $(id).addEventListener('click', e => {
  if (mode !== 'shop' || inside !== 'park') return;
  e.stopImmediatePropagation(); PARKWALK.page(d);
}, true);

$('screen').addEventListener('click', e => {
  if (mode !== 'shop' || inside !== 'park') return;
  e.stopImmediatePropagation();
  const r = $('screen').getBoundingClientRect();
  PARKWALK.tap((e.clientX - r.left) / r.width * 128 + Math.round(PARKWALK.cam), (e.clientY - r.top) / r.height * 128);
}, true);
