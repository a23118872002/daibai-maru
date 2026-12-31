// LOGO（tools/draw_logo.py 畫的）：把「大白丸丸」和副標拼成一張，每一格都放大成整數個螢幕像素，才不會糊
(() => {
  const root = document.documentElement;
  const big = document.getElementById('titleLogo'), small = document.getElementById('logoArt');
  const art = {};
  for (const n of ['title', 'title_tall', 'mid', 'low', 'sub_title', 'sub_tall', 'sub_wide']) {
    const i = art[n] = new Image();
    let tries = 3;
    i.onload = () => fitLogo();
    i.onerror = () => { if (tries-- > 0) setTimeout(() => { i.src = `assets/logo_${n}.png?r=${tries}`; }, 800); };
    i.src = assetUrl(`logo_${n}.png`);
  }
  const ready = (...list) => list.every(i => i.complete && i.naturalWidth);

  // 瀏覽器排版會取整數，畫布補到整數的網頁像素，格子才不會被擠歪
  const whole = (v, dpr) => {
    for (let n = 1; n <= 8; n++) if (Math.abs(n * dpr - Math.round(n * dpr)) < 1e-6) { const q = Math.round(n * dpr); return Math.ceil(v / q) * q; }
    return v;
  };
  // parts: [圖, 倍率, x, y]，單位都是螢幕實際像素
  function paint(c, w, h, parts, dpr) {
    const W = whole(w, dpr), H = whole(h, dpr), ox = (W - w) >> 1, oy = (H - h) >> 1;
    const key = [W, H, dpr, ...parts.map(([i, s, x, y]) => `${i.src}*${s},${x},${y}`)].join('|');
    if (c.dataset.key === key) return;
    c.dataset.key = key;
    c.width = W; c.height = H;
    c.style.width = `${W / dpr}px`; c.style.height = `${H / dpr}px`;
    c.parts = parts.map(([i, s, x, y]) => [i, s, ox + x, oy + y]);
    draw(c, c === big && held ? [0, 0] : null);
  }
  // size＝每一塊目前放大到幾成（null 是照原樣）
  function draw(c, size) {
    const g = c.getContext('2d');
    g.imageSmoothingEnabled = false;
    g.clearRect(0, 0, c.width, c.height);
    c.parts.forEach(([i, s, x, y], n) => {
      const k = size ? size[n] : 1, w = i.naturalWidth * s, h = i.naturalHeight * s;
      if (k) g.drawImage(i, Math.round(x + w * (1 - k) / 2), Math.round(y + h * (1 - k) / 2), Math.round(w * k), Math.round(h * k));
    });
  }
  // 劇情結束時的登場：先藏起來，再讓名字、緞帶依序彈出來
  let held = false;
  const POP = [.3, .55, .8, 1, .92, 1];
  window.holdTitle = on => { held = on; if (big.parts) draw(big, on ? [0, 0] : null); };
  window.popTitle = (onPart, done) => {
    const from = performance.now();
    const step = now => {
      if (!held) return;
      const at = [250, 1300].map(d => Math.floor((now - from - d) / 150));
      if (big.parts) draw(big, at.map(n => n < 0 ? 0 : POP[Math.min(n, POP.length - 1)]));
      at.forEach((n, i) => { if (n >= 0 && !step.told[i]) { step.told[i] = true; onPart(i); } });
      if (at[1] < POP.length) return requestAnimationFrame(step);
      holdTitle(false); done();
    };
    step.told = [];
    requestAnimationFrame(step);
  };
  function stack(c, a, s, b, t, gap, dpr) {
    const aw = a.naturalWidth * s, ah = a.naturalHeight * s, bw = b.naturalWidth * t, bh = b.naturalHeight * t;
    const w = Math.max(aw, bw);
    paint(c, w, ah + gap + bh, [[a, s, (w - aw) >> 1, 0], [b, t, (w - bw) >> 1, ah + gap]], dpr);
  }
  function row(c, a, s, b, t, gap, dpr) {
    const aw = a.naturalWidth * s, ah = a.naturalHeight * s, bw = b.naturalWidth * t, bh = b.naturalHeight * t;
    const h = Math.max(ah, bh);
    paint(c, aw + gap + bw, h, [[a, s, 0, (h - ah) >> 1], [b, t, aw + gap, (h - bh) >> 1]], dpr);
  }
  // 位置也對齊整數像素
  function align(c) {
    c.style.left = c.style.top = '0px';
    const r = c.getBoundingClientRect();
    if (!r.width) return;
    c.style.left = `${Math.round(r.left) - r.left}px`;
    c.style.top = `${Math.round(r.top) - r.top}px`;
  }

  function fitLogo() {
    const dpr = devicePixelRatio || 1, W = innerWidth, H = innerHeight;
    const k = Math.max(1, Math.round((parseFloat(root.style.getPropertyValue('--u')) || 3) * dpr));
    const ui = Math.max(1, Math.round((parseFloat(root.style.getPropertyValue('--f')) || 12) * dpr / 12));

    // 標題畫面：約佔手機寬度的八成；緞帶約佔大字寬度的六成
    const narrow = H / W > 1.7; // 狹長螢幕：名字分兩行
    const title = narrow ? art.title_tall : art.title, sub = art.sub_title;
    if (ready(title, sub)) {
      const tw = title.naturalWidth, th = title.naturalHeight, sw = sub.naturalWidth, sh = sub.naturalHeight;
      let s = Math.round(Math.min(W * (narrow ? .84 : .86), H * .5, 500) * dpr / tw);
      s = Math.max(1, Math.min(s, Math.floor(Math.min(W * .92 * dpr / tw, H * (narrow ? .3 : .18) * dpr / th))));
      let t = Math.max(Math.min(ui, s), Math.floor(tw * s * (narrow ? .62 : .48) / sw + .45));
      // 螢幕太矮才把緞帶再縮小一階
      while (t > 1 && t >= s && th * s + sh * t > H * (narrow ? .38 : .23) * dpr) t--;
      t = Math.max(1, Math.min(t, Math.floor(W * .92 * dpr / sw)));
      stack(big, title, s, sub, t, 3 * s, dpr);
      // 高手機上方空很多時，只往下挪一點點（太多的話星球會被擠到底部）
      const spare = Math.max(0, H - W * 1.75);
      big.parentElement.style.marginTop = `${Math.round(4 * k / dpr + Math.min(spare * .06, 12))}px`;
      align(big);
    }

    // 遊戲上方：字高約 12 格，從兩張圖裡挑最接近的
    const wide = root.classList.contains('logo-wide');
    const tag = wide ? art.sub_wide : art.sub_tall;
    if (!ready(art.mid, art.low, tag)) return;
    const want = (wide ? 12 : 12.5) * k;
    // 副標一格約半格遊戲畫面，不超過一般介面的字
    let t = Math.max(1, Math.min(ui, Math.round(k * (wide ? 5.8 : 6.2) / 12)));
    let best = null;
    [art.mid, art.low].forEach((i, n) => {
      for (let m = 1; m === 1 || i.naturalHeight * m <= want * 1.5; m++) {
        const r = i.naturalHeight * m / want;
        const cost = Math.abs(Math.log(r)) * (r > 1 ? 1.3 : 1) + n * .05 + (m === t ? -.04 : 0);
        if (!best || cost < best.cost) best = { i, m, cost };
      }
    });
    const { i, m } = best;
    if (wide) {
      const gap = 3 * k;
      while (t > 1 && i.naturalWidth * m + gap + tag.naturalWidth * t > 120 * k) t--;
      row(small, i, m, tag, t, gap, dpr);
    } else {
      while (t > 1 && tag.naturalWidth * t > i.naturalWidth * m * 1.15) t--;
      stack(small, i, m, tag, t, 2 * k, dpr);
    }
    align(small);
  }
  addEventListener('resize', fitLogo);
  if (window.visualViewport) visualViewport.addEventListener('resize', fitLogo);
  // 從藏起來變成看得到、或版面高度變了，再對齊一次
  if (window.ResizeObserver) {
    const watch = new ResizeObserver(() => requestAnimationFrame(() => { align(big); align(small); }));
    [big, small, document.getElementById('app'), document.getElementById('sceneSpot')].forEach(e => e && watch.observe(e));
  }
  fitLogo();
})();
