// ---------- 倉庫：換裝飾、布置房間、食物櫃、玩具箱 ----------

// 家具在畫面上的範圍。以底部中心為基準縮放
// 家具圖是正方形，一般 48 點；大件在 CATALOG 寫 cell（例如 64），圖就畫那麼大
const cellOf = id => CATALOG[id]?.cell || 48;
function furnBox(it) {
  const size = cellOf(it.id) * it.s;
  return { x: Math.round(it.x + 24 - size / 2), y: Math.round(it.y + 48 - size), size }; // 一定落在整數格上
}
// 1、2 倍以外的大小（50%、75%、150%），全部家具自動處理，不用另外畫圖。
// 做法：線和色塊分開。先只照面積縮放「色塊」，再沿著色塊的交界把深色線整圈描回去，
// 所以外框和裡面用線圍起來的細節都一定是完整的一圈；太小放不下的細節會整個省略，不會斷一半。
const resized = {};
function resizedArt(i, id, frameNo, size) {
  const key = `${id}_${frameNo}_${size}`;
  if (resized[key]) return resized[key];
  const C = cellOf(id);
  if (size > C) return enlargedArt(i, id, frameNo, size);
  const read = document.createElement('canvas'); read.width = read.height = C;
  const r = read.getContext('2d', { willReadFrequently: true }); r.drawImage(i, frameNo * C, 0, C, C, 0, 0, C, C);
  const src = new Uint32Array(r.getImageData(0, 0, C, C).data.buffer).map(v => (v >>> 24 > 100 ? v : 0));
  const dark = v => (v & 255) * .3 + (v >>> 8 & 255) * .59 + (v >>> 16 & 255) * .11 < 110;
  const around = (k, w, far) => { // 上下左右（far 時含斜角）的格子，超出畫面回傳 -1
    const x = k % w, y = k / w | 0;
    return [[1, 0], [-1, 0], [0, 1], [0, -1], ...(far ? [[1, 1], [1, -1], [-1, 1], [-1, -1]] : [])]
      .map(([dx, dy]) => (x + dx < 0 || y + dy < 0 || x + dx >= w || y + dy >= w ? -1 : (y + dy) * w + x + dx));
  };
  const top = list => { const n = new Map(); for (const v of list) n.set(v, (n.get(v) || 0) + 1); return [...n].sort((a, b) => b[1] - a[1])[0]?.[0]; };
  // 線的顏色：圖案邊緣最常見的深色
  const main = top([...src.keys()].filter(k => src[k] && around(k, C).some(n => n < 0 || !src[n])).map(k => src[k]));
  const line = main !== undefined && dark(main) ? main : -1;
  // 1. 把相連的同色格子編成色塊，外面（透明）是 1 號
  const label = new Uint32Array(C * C), color = [0, 0], area = [0, 0];
  for (let start = 0; start < C * C; start++) {
    if (label[start] || src[start] === line) continue;
    const c = src[start], id2 = c ? color.length : 1, todo = [start];
    if (c) { color.push(c); area.push(0); }
    label[start] = id2;
    while (todo.length) {
      const k = todo.pop(); area[id2]++;
      for (const n of around(k, C)) if (n >= 0 && !label[n] && src[n] === c) { label[n] = id2; todo.push(n); }
    }
  }
  area[1] = Infinity;
  // 2. 色塊往線的底下長滿，兩個色塊隔著線碰頭，就記下「這兩塊中間要畫線」
  const fenced = new Set(), pair = (a, b) => (a < b ? a * 4096 + b : b * 4096 + a);
  const grown = label.slice();
  let front = [...grown.keys()].filter(k => grown[k]);
  while (front.length) {
    const next = [];
    for (const k of front) for (const n of around(k, C)) {
      if (n < 0) continue;
      if (!grown[n]) { grown[n] = grown[k]; next.push(n); } else if (grown[n] !== grown[k] && (src[k] === line || src[n] === line)) fenced.add(pair(grown[k], grown[n]));
    }
    front = next;
  }
  // 3. 只縮放色塊（Scale3x 讓斜邊順），小色塊投票加重，才不會整個消失
  // 方方正正的圖（書架、衣櫃）直接照格子取，角才是直角；圓圓的圖才修斜邊
  let steps = 0, total = 0;
  src.forEach((v, k) => {
    if (v !== line) return;
    const x = k % C, y = k / C | 0, on = (dx, dy) => x + dx >= 0 && x + dx < C && y + dy < C && src[(y + dy) * C + x + dx] === line;
    total++;
    for (const dx of [-1, 1]) if (on(dx, 1) && !on(dx, 0) && !on(0, 1)) steps++;
  });
  const boxy = steps < total * .08;
  // 3. 只縮放色塊：每一格看它蓋到原圖哪些色塊、各多少面積，給最多的那塊。
  //    線本身的面積平分給兩邊，交界就落在線的正中間，圓的還是圓的
  const share = Array.from(src, (v, k) => {
    const near = v === line ? [...new Set(around(k, C, true).filter(n => n >= 0 && src[n] !== line).map(n => label[n]))] : [];
    return near.length ? near : [grown[k]];
  });
  const step = C / size, map = new Uint32Array(size * size);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const n = new Map();
    for (let v = Math.floor(y * step); v < (y + 1) * step; v++) for (let u = Math.floor(x * step); u < (x + 1) * step; u++) {
      const part = (Math.min(u + 1, (x + 1) * step) - Math.max(u, x * step)) * (Math.min(v + 1, (y + 1) * step) - Math.max(v, y * step));
      const list = share[v * C + u];
      for (const c of list) n.set(c, (n.get(c) || 0) + part / list.length * (area[c] < 40 ? 1.3 : 1));
    }
    map[y * size + x] = [...n].sort((a, b) => b[1] - a[1])[0][0];
  }
  const out = document.createElement('canvas'); out.width = out.height = size;
  const o = out.getContext('2d'), data = o.createImageData(size, size), dst = new Uint32Array(data.data.buffer);
  // 4. 上色，再沿交界描線（畫在比較大的那一塊上，小細節才不會被吃掉）
  map.forEach((c, k) => {
    const edge = c !== 1 && around(k, size, boxy).some(n => {
      const other = n < 0 ? 1 : map[n];
      return other !== c && fenced.has(pair(c, other)) && (area[c] > area[other] || other === 1 || (area[c] === area[other] && c > other));
    });
    dst[k] = edge && line !== -1 ? line : color[c];
  });
  // 5. 不是圍色塊用的線（時針、把手、腳）照位置補上
  const q = size / C;
  src.forEach((v, k) => {
    if (v !== line) return;
    const x = k % C, y = k / C | 0;
    const block = [[0, 0], [-1, 0], [0, -1], [-1, -1]].some(([dx, dy]) => [0, 1, C, C + 1].every(d => x + dx >= 0 && y + dy >= 0 && x + dx < C - 1 && y + dy < C - 1 && src[(y + dy) * C + x + dx + d] === line)); // 腳這種實心的深色塊
    if (!block && new Set(around(k, C, true).filter(n => n >= 0).map(n => grown[n])).size > 1) return;
    for (let v2 = Math.round(y * q); v2 < Math.max(Math.round(y * q) + 1, Math.round((y + 1) * q)); v2++)
      for (let u = Math.round(x * q); u < Math.max(Math.round(x * q) + 1, Math.round((x + 1) * q)); u++) dst[v2 * size + u] = line;
  });
  o.putImageData(data, 0, 0);
  return (resized[key] = out);
}
// 整行整列取捨：不混色、不重畫，只決定哪幾行/列留下（放大時哪幾行/列多抄一次）
function pickLines(get, n, width, m) { // 回傳長度 m 的原圖行號
  const row = Array.from({ length: n }, (_, i) => Array.from({ length: width }, (_, x) => get(i, x)));
  const diff = (a, b) => { let d = 0; for (let x = 0; x < width; x++) if (row[a][x] !== row[b][x]) d++; return d; };
  if (m === n) return row.map((_, i) => i);
  const step = n / m;
  if (m > n) { // 放大：挑「多抄一次也不會讓線變粗」的行
    const extra = m - n, thin = i => { let d = 0; for (let x = 0; x < width; x++) if (row[i][x] && (i === 0 || row[i - 1][x] !== row[i][x]) && (i === n - 1 || row[i + 1][x] !== row[i][x])) d++; return d; };
    const chosen = [];
    for (let k = 0; k < extra; k++) { // 每一段裡挑最平的那一行，間隔才平均
      const from = Math.floor(k * n / extra), to = Math.floor((k + 1) * n / extra);
      let best = from;
      for (let i = from; i < to; i++) if (thin(i) < thin(best) || (thin(i) === thin(best) && Math.abs(i - (from + to - 1) / 2) < Math.abs(best - (from + to - 1) / 2))) best = i;
      chosen.push(best);
    }
    return row.flatMap((_, i) => (chosen.includes(i) ? [i, i] : [i]));
  }
  // 縮小：動態規劃挑 m 行，讓被拿掉的行和留下的鄰居差最少，而且間隔平均
  const gap = (i, j) => { let c = 0; for (let r = i + 1; r < j; r++) c += Math.min(i < 0 ? Infinity : diff(r, i), j >= n ? Infinity : diff(r, j)); return c + (i < 0 || j >= n ? 0 : (j - i - step) ** 2 * width * .12); };
  let cost = Array.from({ length: n }, (_, j) => gap(-1, j)); const back = [];
  for (let k = 1; k < m; k++) {
    const next = Array(n).fill(Infinity), from = [];
    for (let j = k; j < n; j++) for (let i = k - 1; i < j; i++) { const c = cost[i] + gap(i, j); if (c < next[j]) { next[j] = c; from[j] = i; } }
    cost = next; back.push(from);
  }
  let end = m - 1; for (let j = m - 1; j < n; j++) if (cost[j] + gap(j, n) < cost[end] + gap(end, n)) end = j;
  const keep = [end]; for (let k = back.length - 1; k >= 0; k--) keep.unshift((end = back[k][end]));
  return keep;
}
function scale3x(src, w) {
  const out = new Uint32Array(w * w * 9), at = (x, y) => src[Math.max(0, Math.min(w - 1, y)) * w + Math.max(0, Math.min(w - 1, x))];
  for (let y = 0; y < w; y++) for (let x = 0; x < w; x++) {
    const A = at(x - 1, y - 1), B = at(x, y - 1), C = at(x + 1, y - 1), D = at(x - 1, y), E = at(x, y), F = at(x + 1, y), G = at(x - 1, y + 1), H = at(x, y + 1), I = at(x + 1, y + 1);
    const p = [E, E, E, E, E, E, E, E, E];
    if (B !== H && D !== F) {
      if (D === B) p[0] = D;
      if ((D === B && E !== C) || (B === F && E !== A)) p[1] = B;
      if (B === F) p[2] = F;
      if ((D === B && E !== G) || (D === H && E !== A)) p[3] = D;
      if ((B === F && E !== I) || (H === F && E !== C)) p[5] = F;
      if (D === H) p[6] = D;
      if ((D === H && E !== I) || (H === F && E !== G)) p[7] = H;
      if (H === F) p[8] = F;
    }
    p.forEach((v, k) => { out[(y * 3 + (k / 3 | 0)) * w * 3 + x * 3 + k % 3] = v; });
  }
  return out;
}
function enlargedArt(i, id, frameNo, size) { // 放大 150% 用這套
  const key = `${id}_${frameNo}_${size}`;
  if (resized[key]) return resized[key];
  const C = cellOf(id), read = document.createElement('canvas'); read.width = read.height = C;
  const r = read.getContext('2d', { willReadFrequently: true }); r.drawImage(i, frameNo * C, 0, C, C, 0, 0, C, C);
  const src = new Uint32Array(r.getImageData(0, 0, C, C).data.buffer);
  const solid = v => v >>> 24 > 100, dark = v => (v & 255) * .3 + (v >>> 8 & 255) * .59 + (v >>> 16 & 255) * .11 < 110;
  const clear = (a, w, x, y) => x < 0 || y < 0 || x >= w || y >= w || !solid(a[y * w + x]);
  const top = list => { const n = new Map(); for (const v of list) n.set(v, (n.get(v) || 0) + 1); return [...n].sort((a, b) => b[1] - a[1])[0]?.[0]; };
  // 原圖邊緣用到的顏色就是外框色；最常見的深色同時是內部線條的顏色
  const edges = src.reduce((list, v, k) => { const x = k % C, y = k / C | 0; if (solid(v) && [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => clear(src, C, x + dx, y + dy))) list.push(v); return list; }, []);
  const main = top(edges), line = main !== undefined && dark(main) ? main : null;
  const frame = new Set([...new Set(edges)].filter(c => edges.filter(v => v === c).length >= edges.length * .08));
  // 圓不圓：線裡面「斜著走」的比例
  let steps = 0, total = 0;
  src.forEach((v, k) => {
    if (v !== line) return;
    const x = k % C, y = k / C | 0, on = (dx, dy) => x + dx >= 0 && x + dx < C && y + dy < C && src[(y + dy) * C + x + dx] === line;
    total++;
    for (const dx of [-1, 1]) if (on(dx, 1) && !on(dx, 0) && !on(0, 1)) steps++;
  });
  const boxy = line !== null && steps < total * .08;
  const out = document.createElement('canvas'); out.width = out.height = size;
  const o = out.getContext('2d'), data = o.createImageData(size, size), dst = new Uint32Array(data.data.buffer);
  if (boxy) {
    const flat = src.map(v => (solid(v) ? v : 0)), used = [...flat.keys()].filter(k => flat[k]);
    const xs = used.map(k => k % C), ys = used.map(k => k / C | 0), x0 = Math.min(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
    const w = Math.max(...xs) - x0 + 1, h = y1 - y0 + 1, q = size / C, W = Math.max(1, Math.round(w * q)), H = Math.max(1, Math.round(h * q));
    const rows = pickLines((y, x) => flat[(y0 + y) * C + x0 + x], h, w, H), cols = pickLines((x, y) => flat[(y0 + rows[y]) * C + x0 + x], w, H, W);
    const left = Math.round((x0 + w / 2) * q - W / 2), upper = Math.round((y1 + 1) * q) - H;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) dst[(upper + y) * size + left + x] = flat[(y0 + rows[y]) * C + x0 + cols[x]];
  } else {
    const big = scale3x(src, C), f = (C * 3) / size; // 一格要合併 f×f 個
    const need = f === 2 ? 3 : f * f / 2; // 線佔到這麼多才算線，原圖 1 格的線出來還是 1 格
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
      const block = [];
      for (let v = 0; v < f; v++) for (let u = 0; u < f; u++) block.push(big[(y * f + v) * (C * 3) + x * f + u]);
      const rest = block.filter(v => v !== line);
      dst[y * size + x] = block.length - rest.length >= need ? line : top(rest);
    }
  }
  if (main !== undefined) { // 外框保證完整：貼著透明的格子一定是外框色
    const shape = dst.slice();
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
      const v = shape[y * size + x];
      if (solid(v) && !frame.has(v) && [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => clear(shape, size, x + dx, y + dy))) dst[y * size + x] = main;
    }
  }
  o.putImageData(data, 0, 0);
  return (resized[key] = out);
}
// 落地家具腳下的影子：照「現在這個大小和翻面後」最底下那一圈的寬度算，翻面、縮放都跟著變
const shadows = {};
function shadowOf(it, i, size) {
  const key = `${it.id}_${size}_${it.f ? 1 : 0}${it.fv ? 1 : 0}`;
  if (shadows[key]) return shadows[key];
  const c = document.createElement('canvas'); c.width = c.height = size;
  const g = c.getContext('2d', { willReadFrequently: true }); g.imageSmoothingEnabled = false;
  g.translate(it.f ? size : 0, it.fv ? size : 0); g.scale(it.f ? -1 : 1, it.fv ? -1 : 1);
  g.drawImage(i, 0, 0, cellOf(it.id), cellOf(it.id), 0, 0, size, size);
  const px = g.getImageData(0, 0, size, size).data, on = (x, y) => px[(y * size + x) * 4 + 3] > 100;
  const cols = [...Array(size).keys()];
  let bottom = size - 1; while (bottom > 0 && !cols.some(x => on(x, bottom))) bottom--;
  const band = Math.max(2, Math.round(size * .16));
  const foot = cols.filter(x => cols.slice(Math.max(0, bottom - band), bottom + 1).some(y => on(x, y)));
  return (shadows[key] = { x0: foot[0] ?? 0, x1: (foot[foot.length - 1] ?? 0) + 1, y: bottom });
}
const hugs = {};
function drawHugShadow(it, i, b) {
  const key = `${it.id}_${b.size}_${it.f ? 1 : 0}${it.fv ? 1 : 0}`;
  if (!hugs[key]) {
    const c = (hugs[key] = document.createElement('canvas')); c.width = c.height = b.size;
    const g = c.getContext('2d'); g.imageSmoothingEnabled = false;
    g.translate(it.f ? b.size : 0, it.fv ? b.size : 0); g.scale(it.f ? -1 : 1, it.fv ? -1 : 1);
    g.drawImage(i, 0, 0, cellOf(it.id), cellOf(it.id), 0, 0, b.size, b.size);
    g.globalCompositeOperation = 'source-in'; g.fillStyle = '#643723'; g.fillRect(0, 0, b.size, b.size);
  }
  ctx.save();
  ctx.globalAlpha = .22;
  for (const [dx, dy] of [[-1, 1], [1, 1], [0, 2]]) ctx.drawImage(hugs[key], b.x + dx, b.y + dy);
  ctx.restore();
}
function drawFurnitureShadow(it, i, b) {
  if (CATALOG[it.id]?.wall) return;
  if (CATALOG[it.id]?.flat) return; // 淡色薄地墊不畫影子
  if (CATALOG[it.id]?.hug) return drawHugShadow(it, i, b); // 貼地的圓墊：影子順著底邊走，才不會像浮著
  const s = shadowOf(it, i, b.size), x = b.x + s.x0, w = s.x1 - s.x0, y = b.y + s.y;
  ctx.save();
  ctx.fillStyle = 'rgba(100, 55, 35, .22)';
  ctx.fillRect(x - 2, y - 1, w + 4, 2); // 中間兩排寬一點
  ctx.fillRect(x, y + 1, w, 1); // 下面收窄，邊緣才圓
  ctx.fillRect(x, y - 2, w, 1);
  ctx.restore();
}
function drawFurniture(it, frameNo, noShadow) {
  const look = it.skin || it.id, i = img(`furn_${look}.png`); // 固定道具換過新款就畫新款
  if (!i.complete || !i.naturalWidth) return;
  const b = furnBox(it);
  if (!noShadow) drawFurnitureShadow(it, i, b);
  ctx.save();
  if (it.f || it.fv) { // 左右／上下翻面，都繞著家具中心
    const cx = b.x + b.size / 2, cy = b.y + b.size / 2;
    ctx.translate(cx, cy); ctx.scale(it.f ? -1 : 1, it.fv ? -1 : 1); ctx.translate(-cx, -cy);
  }
  if (it.s === 1 || it.s === 2) ctx.drawImage(i, frameNo * cellOf(it.id), 0, cellOf(it.id), cellOf(it.id), b.x, b.y, b.size, b.size);
  else ctx.drawImage(lit(resizedArt(i, look, frameNo, b.size)), b.x, b.y);
  ctx.restore();
}
// 軟窩：睡覺時躺在窩裡，窩口前緣以下的身體藏起來，腳才不會從窩邊露出來
const NEST_SINK = { daibai: 0, maru: 0 }; // 腳底比窩口前緣正中間低幾格
const nests = {};
function nestArt(size) { // 回傳這個大小的前緣圖和每一欄前緣從哪一排開始
  if (nests[size]) return nests[size];
  const base = img('furn_bed_pink.png'), rim = img('bed_pink_front.png');
  if (!base.complete || !base.naturalWidth || !rim.complete || !rim.naturalWidth) return null;
  const read = (art, n) => {
    const c = document.createElement('canvas'); c.width = c.height = n;
    const g = c.getContext('2d', { willReadFrequently: true }); g.imageSmoothingEnabled = false; g.drawImage(art, 0, 0, n, n);
    return { c, g, px: new Uint32Array(g.getImageData(0, 0, n, n).data.buffer) };
  };
  const solid = v => v >>> 24 > 100;
  const src = read(rim, 48).px, cut0 = Array.from({ length: 48 }, (_, x) => { let y = 0; while (y < 48 && !solid(src[y * 48 + x])) y++; return y; });
  let art = rim, cut = cut0;
  if (size !== 48) {
    const whole = size === 96 ? base : resizedArt(base, 'bed_pink', 0, size), { c, g, px } = read(whole, size);
    const inside = read(base, 48).px[Math.max(0, cut0[24] - 2) * 48 + 24]; // 窩裡面的顏色
    cut = Array.from({ length: size }, (_, x) => Math.round(cut0[Math.floor((x + .5) * 48 / size)] * size / 48));
    const low = cut.map((y, x) => { // 對齊縮放後的窩口
      if (solid(inside)) for (let v = Math.min(size - 1, y + 3); v >= Math.max(0, y - 3); v--) if (px[v * size + x] === inside) return v + 1;
      return 0;
    });
    const found = low.filter(Boolean);
    if (found.length) { const side = Math.min(...found); cut = low.map(y => y || side); }
    cut.forEach((y, x) => g.clearRect(x, 0, 1, y));
    art = c;
  }
  const edge = cut[size / 2 | 0];
  return (nests[size] = { art, cut: cut.map(y => Math.min(y, edge)), edge });
}
// 床上的預設睡位（使用者 2027-01-01 在布置畫面拖出來的）：相對床的底部中心，床翻面時左右跟著翻
const sleepOffset = bed => bed.spot || { dx: (bed.f ? -2 : 2) * bed.s, dy: -18 * bed.s };
// 睡著時躺的位置（身體中心 x、腳底 feet）。一般床可以在布置時拖剪影改（bed.spot，相對床的偏移）
function bedSpot(bed, who) {
  const box = furnBox(bed), x = Math.round(box.x + box.size / 2);
  if (bed.id !== 'bed_pink') {
    const at = sleepOffset(bed);
    return { x: Math.round(x + at.dx), feet: Math.round(box.y + box.size + at.dy) };
  }
  const nest = nestArt(box.size), edge = nest ? nest.edge : Math.round(41 * box.size / 48);
  if (bed.fv) return { x, feet: Math.round(box.y + 26 * box.size / 48) }; // 上下翻面：窩跑到上面，躺在窩前就好
  if (box.size < 36) return { x, feet: box.y + box.size - 3 }; // 窩太小裝不下，直接躺在上面，免得切到臉
  const deep = Math.max(0, Math.round((box.size - 48) / 24)); // 大的窩前緣比較平，多沉一點
  return { x, feet: box.y + edge + (NEST_SINK[who] ?? 1) + deep, nest };
}
function clipNest(bed, nest) { // 在 ctx.save() 裡呼叫
  if (!nest) return;
  const box = furnBox(bed), n = box.size, at = i => box.y + nest.cut[bed.f ? n - 1 - i : i];
  ctx.beginPath();
  ctx.rect(-128, -128, box.x + 128, at(0) + 128);
  for (let i = 0; i < n; i++) ctx.rect(box.x + i, -128, 1, at(i) + 128);
  ctx.rect(box.x + n, -128, 384, at(n - 1) + 128);
  ctx.clip();
}
function drawNestRim(bed, nest) {
  if (!nest) return;
  const box = furnBox(bed);
  ctx.save();
  if (bed.f) { ctx.translate(box.x * 2 + box.size, 0); ctx.scale(-1, 1); }
  ctx.drawImage(nest.art, box.x, box.y);
  ctx.restore();
}
// 丸丸房間平常只留軟窩：台燈收起來、書桌只有打工時拿出來（布置房間時都看得到，東西沒有刪掉）
const tucked = (r, it) => r === 'bakery' && mode !== 'decor' && (it.id === 'lamp' || (it.id === 'desk' && actor.maru.act !== 'work'));
function furnitureAt(x, y) {
  const top = it => (onWall(it) || it.back || CATALOG[it.id].flat ? 0 : it.front ? 999 : it.y + 48); // 越前面的先點到
  return [...S.rooms[room()]].reverse().sort((a, b) => top(b) - top(a)).find(it => {
    if (tucked(room(), it)) return false;
    const b = furnBox(it), pad = b.size / 8;
    return x > b.x + pad && x < b.x + b.size - pad && y > b.y + pad && y < b.y + b.size;
  });
}
// 角色做事時站在家具旁邊、面向它
function station(roomId, id) {
  const it = S.rooms[roomId].find(i => i.id === id), center = it ? it.x + 24 : 64;
  const x = center > 64 ? center - 32 : center + 32;
  return { x, flip: center > x, center };
}

// ---------- 倉庫選單 ----------
function storageMenu() {
  panel('倉庫', [
    ['👕 換裝飾', () => openDress()],
    ['🛋 布置房間', () => openDecor()],
    ['🍱 食物櫃', () => pantry()],
    ['🧸 玩具箱', () => toyBox()],
  ]);
}
function pantry() {
  panel('食物櫃', myFoods().map(k => [`${FOODS[k].name} ×${S.items[k] || 0}`, () => feed(k), !(S.items[k] > 0) && FOODS[k].empty, `food_${k}.png`]),
    '點一下就吃掉');
}
function toyBox() {
  const mine = Object.keys(TOYS).filter(id => S.toys.includes(id));
  panel('玩具箱', mine.map(id => [`玩${TOYS[id].name}`, () => playToy(id)]), mine.length < 3 ? '百貨公司還有其他玩具。' : '');
}
let playing = null;
// 每個玩具有自己的玩法；玩的時候點玩具還會再來一下（使用者 2026-12-31：玩具要能互動）
function toyTone(id) { TOYS[id].tone.forEach((f, k) => setTimeout(() => tone(f, .12), k * 110)); }
function toySpot(now) { // 玩具現在畫在哪裡（中心點）
  const t = now - playing.start, kick = playing.kick ? Math.max(0, 1 - (now - playing.kick) / 700) : 0, x = playing.x, dir = playing.dir;
  switch (playing.id) {
    case 'ball': { const h = Math.abs(Math.sin(t / 260)) * (16 + kick * 26); return { x: x + Math.sin(t / 700) * 14, y: FLOOR - 14 - h, rot: t / 160 }; }
    case 'plush': return { x: x - dir * Math.min(14, t / 90), y: FLOOR - 16 - Math.abs(Math.sin(t / 300)) * 3 - kick * 8, rot: Math.sin(t / 300) * .18 };
    case 'blocks': return { x, y: FLOOR - 14, rot: kick ? Math.sin(now / 40) * .2 * kick : 0, stack: Math.min(2, Math.floor(t / 900)) };
    case 'yoyo': { const drop = (Math.sin(t / 240) + 1) / 2 * (24 + kick * 14); return { x, y: FLOOR - 44 + drop, rot: t / 90, line: [x, FLOOR - 52] }; }
    case 'kite': { const up = Math.min(1, t / 1200); return { x: x + Math.sin(t / 500) * 12, y: FLOOR - 20 - up * (52 + kick * 12), rot: Math.sin(t / 340) * .25, line: [x + dir * 16, FLOOR - 18] }; }
    case 'paperplane': { const k = (t + (playing.boost || 0)) / 1500; return { x: x + Math.sin(k * Math.PI * 2) * 34, y: FLOOR - 40 - Math.sin(k * Math.PI * 4) * 16, rot: Math.cos(k * Math.PI * 2) * .35, flip: Math.cos(k * Math.PI * 2) < 0 }; }
    case 'fishrod': return { x, y: FLOOR - 24 - Math.sin(t / 420) * 3 - kick * 30, rot: kick ? Math.sin(now / 60) * .3 * kick : Math.sin(t / 600) * .08 }; // 點一下往上一拉
    case 'ukulele': return { x, y: FLOOR - 22 - Math.abs(Math.sin(t / 240)) * 3, rot: Math.sin(t / 240) * .14 + (kick ? Math.sin(now / 30) * .12 * kick : 0) };
    case 'bubbles': return { x, y: FLOOR - 28 - Math.sin(t / 300) * 4, rot: Math.sin(t / 260) * (.2 + kick * .4) };
    case 'wand': return { x, y: FLOOR - 26 - Math.sin(t / 200) * 5, rot: Math.sin(t / 180) * (.45 + kick * .6) };
    default: return { x, y: FLOOR - 24 - Math.abs(Math.sin(t / 200)) * 4 - kick * 6, rot: Math.sin(t / 260) * .2 };
  }
}
const inPark = () => mode === 'shop' && inside === 'park';
const TOY_MS = 9000, TOY_MAX = 14000; // 自己玩一陣子就收掉；一直點最多延到 TOY_MAX（使用者 2027-01-01）
const playToy = gameAction(function (id) {
  const park = inPark();
  if (park && !PARKWALK.halt()) return toast('先下來再玩喔');
  wake();
  const who = S.active, a = actor[who], from = park ? PARKWALK.screenX() : a.x;
  const tx = Math.round(from > 64 ? from - 28 : from + 28); // 玩具放在身旁不遠的地方，走過去玩
  if (!park) {
    a.act = 'idle'; a.until = 0; a.run = false; a.next = performance.now() + 12000;
    a.target = tx + (a.x > tx ? 18 : -18);
  }
  wishDone(who, 'toy');
  const now = performance.now();
  playing = { id, who, x: tx, room: park ? 'park' : room(), sec: park ? PARKWALK.sec : 0, start: now, until: now + TOY_MS, end: now + TOY_MAX, joined: false, dir: from > tx ? -1 : 1 };
  S.toys = S.toys.filter(t => t !== id); // 玩過就從玩具箱拿掉，百貨可以再買
  if (Date.now() - (S.played || 0) > 600000) { S.played = Date.now(); add(who, 'mood', 10); toast(`玩${TOYS[id].name}！心情 +10`); }
  else toast(`玩${TOYS[id].name}！點玩具再玩一下`);
  sfx.poke(); save();
});
function toyPiece(i, at) {
  ctx.save();
  ctx.translate(Math.round(at.x), Math.round(at.y));
  if (at.flip) ctx.scale(-1, 1);
  if (at.rot) ctx.rotate(at.rot);
  ctx.drawImage(i, -16, -16); // 原尺寸，像素才清楚
  ctx.restore();
}
const toyHere = () => playing.room === 'park' ? inPark() && PARKWALK.sec === playing.sec && playing.who === S.active
  : mode !== 'shop' && playing.room === room() && S.chars[playing.who].room === room();
const toyOn = now => playing && now < playing.until && toyHere();
function drawToy(now) {
  if (playing && !playing.done && now >= playing.until && toyHere()) { playing.done = true; toast('玩完了，好開心！'); }
  if (!toyOn(now)) return;
  const a = actor[playing.who], park = playing.room === 'park';
  if (park && PARKWALK.state === 'stand' && now - PARKWALK.happy > 1400) PARKWALK.happy = now; // 公園裡用開心的動作
  if (!playing.joined && (park || a.target === null)) { // 走到了：面向玩具開心玩
    playing.joined = true;
    if (!park) { a.flip = playing.x > a.x; act(playing.who, 'happy', 5000); }
    playing.until = performance.now() + TOY_MS; playing.end = performance.now() + TOY_MAX;
    playing.start = performance.now(); toyTone(playing.id);
  }
  const i = img(`toy_${playing.id}.png`);
  if (!i.complete || !i.naturalWidth) return;
  const at = toySpot(now);
  if (at.line) { ctx.fillStyle = '#8a6a52'; const [lx, ly] = at.line, n = 24; for (let k = 0; k <= n; k++) ctx.fillRect(Math.round(lx + (at.x - lx) * k / n), Math.round(ly + (at.y - ly) * k / n), 1, 1); }
  toyPiece(i, at);
  for (let k = 1; k <= (at.stack || 0); k++) toyPiece(i, { ...at, x: at.x + (k % 2 ? 3 : -2), y: at.y - k * 13 }); // 積木越疊越高
  // 特效：星星、音符、愛心
  const spark = (x, y, c) => { ctx.fillStyle = c; ctx.fillRect(x - 2, y, 5, 1); ctx.fillRect(x, y - 2, 1, 5); };
  const note = (x, y) => { ctx.fillStyle = '#7a3520'; ctx.fillRect(x, y, 3, 2); ctx.fillRect(x + 2, y - 5, 1, 6); ctx.fillRect(x + 3, y - 5, 2, 1); };
  for (let k = 0; k < 4; k++) {
    const p = ((now / 900) + k / 4) % 1;
    if (playing.id === 'wand') spark(Math.round(at.x + Math.cos(k * 2 + now / 400) * (10 + p * 16)), Math.round(at.y - 8 - p * 20), k % 2 ? '#f2b84c' : '#e8859a');
    if (playing.id === 'ukulele' && k < 3) note(Math.round(at.x - 18 + k * 16 + Math.sin(now / 220 + k) * 3), Math.round(at.y - 8 - p * 24));
    if (playing.id === 'mic') note(Math.round(at.x - 20 + k * 12 + Math.sin(now / 200 + k) * 3), Math.round(at.y - 10 - p * 22));
    if (playing.id === 'plush' && k < 2) spark(Math.round(at.x - 8 + k * 16), Math.round(at.y - 12 - p * 14), '#e8859a');
  }
  if (playing.id === 'bubbles') { // 一顆顆泡泡往上飄，點一下吹更多
    const n = now - (playing.kick || -9999) < 1500 ? 14 : 6;
    for (let k = 0; k < n; k++) {
      const p = (now / 2200 + k / n) % 1, r = 2 + (k % 3);
      const bx = Math.round(at.x + 4 + Math.sin(k * 2.4 + now / 500) * (6 + p * 18)), by = Math.round(at.y - 10 - p * 46);
      ctx.strokeStyle = '#80acdc'; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(bx + .5, by + .5, r, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = '#fff'; ctx.fillRect(bx - 1, by - 1, 1, 1);
    }
  }
  const age = now - (playing.kick || -9999);
  if (age < 700) { // 點到時冒一個字
    ctx.save(); ctx.font = '10px Cubic, sans-serif'; ctx.textAlign = 'center'; ctx.lineWidth = 3; ctx.strokeStyle = '#fff8ea'; ctx.fillStyle = '#7a3520';
    const tx = Math.min(108, Math.max(20, Math.round(at.x))), ty = Math.max(12, Math.round(at.y - 18 - age / 60));
    ctx.strokeText(TOYS[playing.id].word, tx, ty); ctx.fillText(TOYS[playing.id].word, tx, ty); ctx.restore();
  }
}
let toyClick = false; // 點到玩具那一下，不要又當成點角色或家具
$('screen').addEventListener('click', e => { if (toyClick) { toyClick = false; e.stopImmediatePropagation(); } }, true);
// 點玩具：再踢、再揮、再唱一次（攔在角色和家具前面）
$('screen').addEventListener('pointerdown', e => {
  const now = performance.now();
  if (mode !== 'home' && !inPark()) return;
  if (!toyOn(now)) return;
  const r = $('screen').getBoundingClientRect(), x = (e.clientX - r.left) / r.width * 128, y = (e.clientY - r.top) / r.height * 128;
  const at = toySpot(now);
  if (Math.abs(x - at.x) > 18 || Math.abs(y - at.y) > 18) return;
  e.stopImmediatePropagation(); e.preventDefault(); toyClick = true;
  playing.kick = now; playing.boost = (playing.boost || 0) + 250; playing.until = Math.min(playing.end, Math.max(playing.until, now + 3000));
  act(playing.who, 'happy', 1500); toyTone(playing.id);
}, true);

// ---------- 布置房間 ----------
const ROOM_LIMIT = 8; // 一間房的落地家具上限（掛牆的不算）；再多角色就沒地方走了
// 布置時不畫兩隻角色，只在左邊放一個單色剪影站在中層當比例和前後的參考（使用者 2026-12-31：整隻出現太雜）
const ghostArt = document.createElement('canvas');
ghostArt.width = ghostArt.height = 128;
const GHOST = { x: 28, feet: 106 }; // 可以拖著走，看家具擋不擋得到
let ghostDrag = null;
// 「角色」兩個像素字：把平滑邊二值化，才不會糊
const ghostTexts = {};
function ghostWord(text = '角色') {
  if (ghostTexts[text]) return ghostTexts[text];
  const c = document.createElement('canvas'); c.width = 32; c.height = 16;
  const g = c.getContext('2d', { willReadFrequently: true });
  g.font = '12px Cubic, sans-serif'; g.textBaseline = 'top'; g.fillStyle = '#fff8ea'; g.fillText(text, 4, 2);
  const d = g.getImageData(0, 0, 32, 16);
  for (let i = 3; i < d.data.length; i += 4) d.data[i] = d.data[i] > 110 ? 255 : 0;
  g.putImageData(d, 0, 0);
  return document.fonts.check('12px Cubic', text) ? (ghostTexts[text] = c) : c; // 字型還沒載好就先不記住
}
function silhouette(draw, text, tx, ty, alpha = .6) {
  const keep = ctx.getImageData(0, 0, 128, 128);
  ctx.clearRect(0, 0, 128, 128);
  draw();
  ctx.save(); ctx.globalCompositeOperation = 'source-in'; ctx.fillStyle = '#8a6a9c'; ctx.fillRect(0, 0, 128, 128); ctx.restore();
  if (text) ctx.drawImage(ghostWord(text), tx, ty); // 字是剪影的一部分：一起淡、一起被家具擋
  const g = ghostArt.getContext('2d');
  g.clearRect(0, 0, 128, 128); g.drawImage($('screen'), 0, 0);
  ctx.putImageData(keep, 0, 0);
  ctx.save(); ctx.globalAlpha = alpha; ctx.drawImage(ghostArt, 0, 0); ctx.restore();
}
function drawGhosts() {
  if (S.noGhost || sleeperOf(chosen)) return; // 選床時只留睡覺的剪影，畫面不要兩團
  silhouette(() => drawSprite('daibai', FRAMES.idle[0], GHOST.x - 32, GHOST.feet - FOOT.daibai), '角色', GHOST.x - 16, GHOST.feet - 38);
}
// 點到自己房間的床：先只選睡位（拖躺著的剪影，不拖就用原位置），按「確定」後剪影收起，繼續擺家具
let spotDone = new WeakSet(); // 這次布置已經按過確定的床
const sleeperOf = it => it && !spotDone.has(it) && BEDS.includes(it.id) && it.id !== 'bed_pink' && Object.keys(CHARS).find(k => OWN_ROOM[k] === room());
let spotDrag = null;
function drawSleeper() {
  const who = sleeperOf(chosen);
  if (!who) return;
  const spot = bedSpot(chosen, who);
  silhouette(() => drawSprite(who, FRAMES.sleepBack[0], spot.x - 32, spot.feet - 58, !!chosen.f), '', 0, 0, .8);
}
// 落地家具：按後層／中層／前層就移到那一層；「墊底」留在原地、永遠在最下面（地毯用）
const onWall = it => !!CATALOG[it.id].wall;
const laneOf = it => (it.back || CATALOG[it.id].flat ? 'under' : LANES.indexOf(it.y + 48)); // -1＝拖到兩層中間
function setLane(lane) {
  withChosen(it => {
    delete it.front; delete it.back;
    if (lane === 'under') it.back = true;
    else it.y = LANES[lane] - 48;
  });
}
let chosen = null, moving = null, before = null, tray = false;

function openDecor() {
  before = JSON.stringify([S.rooms[room()], S.furniture]);
  chosen = null; tray = false; spotDone = new WeakSet();
  setMode('decor');
  renderDecor();
}
function drawChosen() {
  if (!chosen) return;
  const b = furnBox(chosen);
  // 四個角的像素框：深咖啡描邊、奶油色內線，全部畫在整數格上
  const x = Math.round(b.x), y = Math.round(b.y), n = Math.round(b.size), len = Math.max(4, Math.round(n / 6));
  for (const [cx, cy, dx, dy] of [[x, y, 1, 1], [x + n, y, -1, 1], [x, y + n, 1, -1], [x + n, y + n, -1, -1]]) {
    const bar = (color, u, v, w, h) => { ctx.fillStyle = color; ctx.fillRect(Math.min(cx + dx * u, cx + dx * (u + w)), Math.min(cy + dy * v, cy + dy * (v + h)), w, h); };
    bar('#6a3e2e', 0, 0, len + 1, 3); bar('#6a3e2e', 0, 0, 3, len + 1);
    bar('#FFF8EA', 1, 1, len - 1, 1); bar('#FFF8EA', 1, 1, 1, len - 1);
  }
}
function withChosen(change) {
  if (!chosen) return toast('先點畫面上的家具');
  change(chosen); sfx.tap(); save(); renderDecor();
}
// 選了後面或前面的家具之間，誰蓋住誰照清單順序
function shift(step) {
  withChosen(it => {
    const list = S.rooms[room()], at = list.indexOf(it), next = list[at + step];
    if (next) { list[at] = next; list[at + step] = it; }
  });
}
// 家具碰到哪一邊的按鈕，按鈕就馬上跳去另一邊；兩邊都碰到就留在原地
function dodgeTools() {
  if (!chosen) return;
  const b = furnBox(chosen), pad = b.size / 8;
  $('decor').classList.toggle('flip-side', b.y + b.size - pad > 92); // 家具在下面時，工具列換到上面才不擋住
}
function renderDecor() {
  const box = $('decor');
  box.innerHTML = '';
  const row = cls => { const d = document.createElement('div'); d.className = cls; box.append(d); return d; };
  const button = (parent, text, fn, off) => {
    const b = document.createElement('button');
    b.textContent = text; b.onclick = fn; lock(b, off); parent.append(b); return b;
  };
  const tip = document.createElement('p');
  tip.textContent = chosen ? (sleeperOf(chosen) ? '拖剪影選睡哪' : CATALOG[chosen.skin || chosen.id].name) : '點家具可以移動';
  box.append(tip);

  box.classList.toggle('tray', tray);
  if (!tray && sleeperOf(chosen)) { // 選睡位這一步只留提示和確定
    const done = row('drow last');
    button(done, '確定', () => { spotDone.add(chosen); save(); sfx.tap(); renderDecor(); }).className = 'ok';
    return;
  }
  if (!tray) { // 倉庫圖示常駐；選到家具才多出右邊那一排
    dodgeTools();
    const icon = (bar, name, label, fn, off) => { const e = button(bar, '', fn, off); e.style.backgroundImage = `url(${assetUrl(`ico_d_${name}.png`)})`; e.setAttribute('aria-label', label); };
    icon(row('dstore'), 'store', '打開倉庫', () => { tray = true; sfx.tap(); renderDecor(); });
    if (!chosen) button(row('dghost'), S.noGhost ? '顯示剪影' : '隱藏剪影', () => { S.noGhost = !S.noGhost; save(); sfx.tap(); renderDecor(); }).className = 'center';
    if (chosen) {
      const bar = row('dicons');
      const step = d => withChosen(it => {
        it.s = SCALES[Math.max(0, Math.min(SCALES.length - 1, SCALES.indexOf(it.s) + d))];
        if (it.s !== 1 && it.s !== 2) toast('這個大小細節會少一點');
      });
      icon(bar, 'plus', '放大', () => step(1), chosen.s >= SCALES[SCALES.length - 1] && '已經最大了');
      icon(bar, 'minus', '縮小', () => step(-1), chosen.s <= SCALES[0] && '已經最小了');
      icon(bar, 'flip', '左右翻面', () => withChosen(it => (it.f = !it.f)));
      icon(bar, 'flipv', '上下翻面', () => withChosen(it => (it.fv = !it.fv)));
      if (onWall(chosen) || chosen.back) { // 這些彼此重疊時自己排上下
        icon(bar, 'up', '往上一層', () => shift(1));
        icon(bar, 'down', '往下一層', () => shift(-1));
      }
      const skins = CATALOG[chosen.id].fixed ? (S.skins || []).filter(s => CATALOG[s].skinOf === chosen.id) : [];
      if (skins.length) icon(bar, 'swap', '換款式', () => withChosen(it => { // 舊的收起來，之後按一樣的鈕換回來
        const looks = [undefined, ...skins], next = looks[(looks.indexOf(it.skin) + 1) % looks.length];
        if (next) it.skin = next; else delete it.skin;
        toast(`換上${CATALOG[next || it.id].name}，舊的收起來了`);
      }));
      else icon(bar, 'box', '收進倉庫', () => withChosen(it => {
        S.rooms[room()].splice(S.rooms[room()].indexOf(it), 1);
        S.furniture[it.id] = (S.furniture[it.id] || 0) + 1; chosen = null;
      }), CATALOG[chosen.id].fixed && '固定設備不能收起來，百貨公司買到同類新款才能換');
    }
  }

  if (!tray && chosen) {
    if (!onWall(chosen)) {
      const side = row('dside');
      [...LANE_NAMES, '墊底'].forEach((label, k) => {
        const lane = k < LANES.length ? k : 'under';
        button(side, label, () => setLane(lane)).className = 'center' + (laneOf(chosen) === lane ? ' on' : '');
      });
    }
  }

  if (tray) row('dhead center').append(Object.assign(document.createElement('b'), { className: 'center', textContent: `${ROOMS[room()].short}倉庫` })); // 掛在層板上的標籤
  const grid = row('dgrid');
  grid.hidden = !tray;
  const stored = Object.entries(S.furniture).filter(([id, n]) => n > 0 && fitsRoom(id, room())); // 只列這個房間能擺的
  if (!stored.length) grid.innerHTML = '<span class="center emptyShelf">沒有這個房間的家具</span>';
  for (const [id, n] of stored) {
    const b = button(grid, '', () => storedCard(id, c));
    const c = document.createElement('canvas'); c.width = c.height = 72; // 一格遊戲像素＝畫布兩格
    const i = img(`furn_${id}.png`);
    const paint = () => { // 整件都要看得到：量出實際畫到的範圍，放得下就原大小，太大才縮
      const C = cellOf(id), tmp = document.createElement('canvas'); tmp.width = tmp.height = C;
      const t = tmp.getContext('2d', { willReadFrequently: true }); t.drawImage(i, 0, 0, C, C, 0, 0, C, C);
      const px = t.getImageData(0, 0, C, C).data;
      let x0 = C, x1 = -1, y0 = C, y1 = -1;
      for (let y = 0; y < C; y++) for (let x = 0; x < C; x++) if (px[(y * C + x) * 4 + 3] > 40) {
        x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
      }
      if (x1 < 0) return;
      const w = x1 - x0 + 1, h = y1 - y0 + 1, k = Math.min(2, 72 / w, 72 / h), dw = Math.round(w * k), dh = Math.round(h * k);
      const g = c.getContext('2d'); g.imageSmoothingEnabled = false; g.clearRect(0, 0, 72, 72);
      g.drawImage(tmp, x0, y0, w, h, Math.round((72 - dw) / 2), 72 - dh, dw, dh); // 底部貼在層板上
    };
    i.complete && i.naturalWidth ? paint() : i.addEventListener('load', paint, { once: true });
    const label = document.createElement('small'); label.textContent = CATALOG[id].name + (n > 1 ? ` ×${n}` : ''); // 只有一件就不寫數量
    b.append(c, label);
  }

  const last = row('drow last');
  if (tray) {
    button(last, '關閉倉庫', () => { tray = false; sfx.tap(); renderDecor(); }).className = 'back';
    return;
  }
  button(last, '取消', () => {
    [S.rooms[room()], S.furniture] = JSON.parse(before); save(); sfx.tap(); setMode('home');
  }).className = 'back';
  button(last, '完成', () => { save(); sfx.coin(); setMode('home'); toast('房間布置已儲存'); }).className = 'ok';
}

// 倉庫裡點一件家具：小卡片上直接選「擺出來」或「丟掉」，不用先切換模式（使用者 2027-01-02）
function storedCard(id, art) {
  const name = CATALOG[id].name, n = S.furniture[id];
  const lastBed = BEDS.includes(id) && n + Object.values(S.rooms).flat().filter(it => BEDS.includes(it.id)).length <= 2;
  const keep = id === 'desk' ? '工作桌丟了就不能打工，不能丟' : lastBed && '家裡至少要留兩張床，大白和丸丸要睡覺';
  panel(name, [['擺出來', () => takeOut(id)], ['丟掉', () => confirmDiscard(id), keep]], '', 'stored');
  const pic = document.createElement('canvas'); pic.width = pic.height = 72;
  pic.getContext('2d').drawImage(art, 0, 0);
  $('panelBody').prepend(pic);
}
function takeOut(id) {
  if (room() !== 'yard' && !CATALOG[id].wall && S.rooms[room()].filter(it => !CATALOG[it.id].wall).length >= ROOM_LIMIT) return toast(`這個星球太重啦！一間最多擺 ${ROOM_LIMIT} 件`);
  chosen = { id, x: 40, y: 64, s: 1 }; tray = false;
  const list = S.rooms[room()], split = list.findIndex(i => i.front);
  list.splice(split < 0 ? list.length : split, 0, chosen); S.furniture[id]--; save(); renderDecor();
}
function confirmDiscard(id) {
  panel(`丟掉一個${CATALOG[id].name}？`, [['確定丟掉', () => {
    S.furniture[id]--;
    const kept = JSON.parse(before); kept[1][id] = Math.max(0, (kept[1][id] || 0) - 1); before = JSON.stringify(kept); // 取消變更也不會救回來
    save(); renderDecor(); toast(`丟掉了一個${CATALOG[id].name}`);
  }], ['取消', () => {}]], '丟掉後無法復原。', 'trash');
}

const decorPoint = e => {
  const r = $('screen').getBoundingClientRect();
  return [(e.clientX - r.left) / r.width * 128, (e.clientY - r.top) / r.height * 128];
};
$('screen').addEventListener('pointerdown', e => {
  if (mode !== 'decor') return;
  const [x, y] = decorPoint(e);
  if (sleeperOf(chosen)) { // 選睡位時，畫面哪裡拖都是移剪影
    spotDrag = { x, y, ...sleepOffset(chosen) }; $('screen').setPointerCapture(e.pointerId);
    return;
  }
  chosen = furnitureAt(x, y) || null;
  if (!chosen && !S.noGhost && Math.abs(x - GHOST.x) < 22 && y > GHOST.feet - 52 && y < GHOST.feet + 6) { // 沒點到家具：拖剪影
    ghostDrag = { x, y, ix: GHOST.x, iy: GHOST.feet }; $('screen').setPointerCapture(e.pointerId);
  }
  if (chosen) { moving = { x, y, ix: chosen.x, iy: chosen.y }; $('screen').setPointerCapture(e.pointerId); }
  renderDecor();
});
$('screen').addEventListener('pointermove', e => {
  const limit = (v, lo, hi) => Math.max(lo, Math.min(hi, Math.round(v)));
  if (ghostDrag) {
    const [gx, gy] = decorPoint(e);
    GHOST.x = limit(ghostDrag.ix + gx - ghostDrag.x, 16, 112); GHOST.feet = limit(ghostDrag.iy + gy - ghostDrag.y, 96, 116);
    return;
  }
  if (spotDrag) {
    const [px, py] = decorPoint(e);
    chosen.spot = { dx: limit(spotDrag.dx + px - spotDrag.x, -32, 32), dy: limit(spotDrag.dy + py - spotDrag.y, -36, 6) };
    return;
  }
  if (!moving || !chosen) return;
  const [x, y] = decorPoint(e);
  chosen.x = limit(moving.ix + x - moving.x, -20, 100);
  chosen.y = limit(moving.iy + y - moving.y, -10, 80);
  dodgeTools(); // 拖的途中就讓開
});
for (const type of ['pointerup', 'pointercancel']) $('screen').addEventListener(type, () => { ghostDrag = null; if (spotDrag) { spotDrag = null; save(); } if (moving) { moving = null; save(); renderDecor(); } });
