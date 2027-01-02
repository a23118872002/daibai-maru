// ---------- 換裝飾（規格書 7.5） ----------

// 穿戴資料：S.outfit[角色] = { 配件id: { front:{x,y,s,z}, left:{...}, right?:{...} } }
// z > 0 在身體前面，z < 0 在身體後面，數字越大越上面。位置和大小四面各記各的（舊存檔只有共用的 s 時，四面先一起用）。
// 圖：正面 acc_id.png；側面 acc_id_side.png（朝左畫，右邊自動鏡像；另外畫了 acc_id_right.png 就用它）；背面 acc_id_back.png。
// 有哪些圖寫在配件的 art 裡（例：art: ['side', 'back']）。還沒畫的那一面，先用同一張正面圖。
const viewOf = (frame, flip) => ([41, 42, 43].includes(frame) ? 'back' : [8, 9, 10, 11, 12, 17, 18, 20, 21, 29, 30].includes(frame) ? (flip ? 'right' : 'left') : 'front');
// 眼鏡類（含眼罩）：正面用自動對好眼睛的圖 acc_id_maru／daibai.png（tools/fit_eyewear.py 產生），而且永遠畫在嘴巴後面
const isEyewear = id => ACCESSORIES[id].part === 'glasses';
const EYE_PIVOT = { maru: [31, 33], daibai: [30, 29] }; // 自己放大縮小時的中心
function artOf(id, view, who) {
  const art = ACCESSORIES[id].art || [], front = { file: `acc_${id}.png`, mirrored: false };
  if (view === 'front' && who && isEyewear(id)) return { file: `acc_${id}_${who}.png`, mirrored: false, pivot: EYE_PIVOT[who] };
  if (view === 'front') return front;
  if (view === 'back' && ACCESSORIES[id].part === 'glasses') return null; // 背面看不到眼鏡
  if (view === 'back') return art.includes('back') ? { file: `acc_${id}_back.png`, mirrored: false } : front;
  if ((view === 'left' || view === 'right') && who && ACCESSORIES[id].sideFit) return { file: `acc_${id}_side_${who}.png`, mirrored: view === 'right' }; // 眼鏡側面各自對眼睛
  if (view === 'right' && art.includes('right')) return { file: `acc_${id}_right.png`, mirrored: false };
  return art.includes('side') ? { file: `acc_${id}_side.png`, mirrored: view === 'right' } : front;
};

function defaultPlace(id, view) {
  const a = ACCESSORIES[id];
  return { x: 0, y: 0, z: a.behind ? (view === 'back' ? 1 : -1) : 1 }; // 背面看，翅膀背包在身體前面
}

// 這個方向存的位置；左右沒分開調過就互相鏡像
function placeOf(v, id, view) {
  if (v[view]) return v[view];
  if (view === 'right' && v.left) return { ...v.left, x: -v.left.x };
  if (view === 'left' && v.right) return { ...v.right, x: -v.right.x };
  return defaultPlace(id, view);
}
function scaleOf(v, view) {
  if (v[view]?.s != null) return v[view].s;
  if (view === 'right' && v.left?.s != null) return v.left.s;
  if (view === 'left' && v.right?.s != null) return v.right.s;
  if (v.s != null) return v.s; // 舊存檔四面共用；某一面按過 −／＋ 後就不再走這裡
  return 1;
}
const otherSide = view => (view === 'left' ? 'right' : view === 'right' ? 'left' : null);
// 左右預設一起動；舊進度已標 sideSplit 的維持分開
function afterSideWrite(v, view) {
  const other = otherSide(view);
  if (!other || v.sideSplit) return;
  const p = v[view];
  if (p) v[other] = { x: -(p.x || 0), y: p.y || 0, z: p.z || 1, s: p.s };
}

// 這一面有沒有按過「隱藏」（四面各記各的，右邊不跟著左邊）
const hiddenOn = (who, id, view) => !!S.outfit[who][id]?.hide?.[view];
// 這一面看得到的配件，由下往上排
const wornOn = (who, view, asleep = false) => Object.entries(asleep ? {} : S.outfit[who])
  .filter(([id]) => !hiddenOn(who, id, view))
  .map(([id, v]) => ({ id, art: artOf(id, view, who), place: placeOf(v, id, view), s: scaleOf(v, view) }))
  .filter(w => w.art).sort((a, b) => a.place.z - b.place.z);
// 把一件配件畫到 g 上（game 畫面和點選判定共用，位置才對得上）
// 縮放＝每一格原像素鋪成一塊（塔瑪可吉／最近點）：放大外框仍連著、不糊。
function putAccessory(g, w, ox, oy, dy) {
  const a = ACCESSORIES[w.id], i = img(w.art.file);
  if (!i.complete || !i.naturalWidth) return;
  const pix = pixelsOf(litArt(i)), [cx, cy] = w.art.pivot || [a.cx, a.cy];
  blitGrid(g, pix, ox + (w.place.x || 0) + cx, oy + dy + (w.place.y || 0) + cy, w.s, {
    w: pix.width, h: pix.height, cx, cy, flipX: w.art.mirrored, pivot: true,
  });
}

// 嘴巴的範圍（64×64 格裡）：找臉上的黃色，一列一列填滿再往外長 1 格（含嘴裡的白和外框）
const beakCache = new Map(), beakProbe = document.createElement('canvas');
beakProbe.width = beakProbe.height = 64;
function beakPath(image, sx, sy) {
  const key = `${image.src}|${sx}|${sy}`;
  if (beakCache.has(key)) return beakCache.get(key);
  const g = beakProbe.getContext('2d', { willReadFrequently: true });
  g.clearRect(0, 0, 64, 64); g.drawImage(image, sx, sy, 64, 64, 0, 0, 64, 64);
  const px = g.getImageData(0, 0, 64, 64).data, cells = new Set();
  for (let y = 22; y < 48; y++) {
    const xs = [];
    for (let x = 0; x < 64; x++) {
      const i = (y * 64 + x) * 4;
      if (px[i + 3] && px[i] > 200 && px[i + 1] > 150 && px[i + 2] < 100) xs.push(x);
    }
    if (!xs.length) continue;
    for (let x = xs[0]; x <= xs[xs.length - 1]; x++)
      for (const [a, b] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) cells.add((y + b) * 64 + x + a);
  }
  const path = new Path2D();
  for (const c of cells) path.rect(c % 64, Math.floor(c / 64), 1, 1);
  beakCache.set(key, path);
  return path;
}

// 眼鏡跟著眼睛走：這一格的眼睛和站姿（正面第 0 格、側面第 8 格）差多少。資料在 face_data.js。
// 一般格子、動作動畫、零件動作都走這一套；custom 是動作圖（{ image, sx }）。
function eyeShift(who, frame, view, custom = null) {
  if (custom?.eye) return custom.eye; // 雙人動畫：五官有往旁邊挪的格子
  let at = FACE_EYES[who][frame];
  if (custom) {
    const cell = custom.sx / 64, name = custom.image.src;
    at = name.includes(`${who}_moves.png`) ? MOVE_EYES[cell] : name.includes(`${who}_anim.png`) ? ANIM_EYES[who]?.[cell] : null;
  }
  const base = FACE_EYES[who][view === 'front' ? 0 : 8];
  if (at && base.length === 1) at = at.slice(-1); // 趴著看得到兩隻眼、配件用側面圖：對嘴巴後面那隻
  if (!at || at.length !== base.length) return null;
  const mean = (list, k) => list.reduce((sum, p) => sum + p[k], 0) / list.length;
  return [0, 1].map(k => Math.round(mean(at, k) - mean(base, k)));
}

// 眼鏡綁著眼睛，但眼睛只是小小上下動（表情、呼吸）時不跟著晃：和頭差超過這幾格才移動多出來的部分
const EYE_SLACK = 2;
const steady = (eyeY, headY) => headY + Math.sign(eyeY - headY) * Math.max(0, Math.abs(eyeY - headY) - EYE_SLACK);
// 做事的時候手要蓋在配件上面（使用者 2027-01-02）。手另外一張圖，和身體同一格；沒有的動作回傳 null
function handsOf(who, custom) {
  if (!custom) return `${who}_hands.png`;
  const name = custom.image.src;
  return name.includes('duopart_') ? `duohand_${who}.png` : name.includes('_anim.png') ? `${who}_anim_hands.png` : null;
}
// 趴著的時候只留帽子和眼鏡（衣服是睡衣那套，不在配件裡），其他收起來
const PRONE_PARTS = ['hat', 'glasses'];

// 畫一隻穿好配件的角色。ox, oy 是 64×64 格子的左上角。
const drawSprite = gameAction(function (who, frame, ox, oy, flip = false, custom = null) {
  const prone = custom?.prone; // 趴著：同一顆正面的頭，帽子用正面換裝位置＋頭頂位移；眼鏡仍跟眼睛
  const view = prone ? 'front' : custom?.view || viewOf(frame, flip), dy = custom?.nod ?? headShift(who, frame), mirror = () => {
    ctx.translate(ox + 32, 0); ctx.scale(-1, 1); ctx.translate(-(ox + 32), 0);
  };
  // 睡著（含雙人互動裡躺下）或洗澡時配件與衣服先收起來，結束就回來；存檔裡穿的東西不動
  const bathing = !custom && actor[who].act === 'bath';
  const pajama = !custom && !bathing && actor[who].pajama ? PAJAMA_FRAMES.indexOf(frame) : -1;
  const asleep = custom ? custom.asleep : bathing || pajama >= 0 || FRAMES.sleep.includes(frame) || FRAMES.sleepBack.includes(frame);
  const worn = wornOn(who, view, asleep).filter(w => !prone || PRONE_PARTS.includes(ACCESSORIES[w.id].part))
    .filter(w => !(hooded(who) && ACCESSORIES[w.id].part === 'hat')); // 帽 T 類有頭套，帽子配件先收起來
  const put = w => putAccessory(ctx, w, ox + (custom?.hx || 0), oy, dy); // hx：這一格頭偏左／偏右，配件跟著移；翻面時 hx 已先變號
  worn.filter(w => w.place.z < 0).forEach(put);
  const fat = who === 'maru' && isChubby(), fatSheet = fat && !custom && optional('maru_chubby_16frames.png');
  const plain = custom ? custom.image : pajama >= 0 ? img(`${who}_pajama.png`) : fatSheet || img(CHARS[who].sheet);
  const body = bathing ? plain : clothed(who, plain); // 洗澡時衣服收起來
  if (body.complete && body.naturalWidth) {
    ctx.save(); if (flip) mirror();
    if (fat && !fatSheet) { ctx.translate(ox + 32, oy + 58); ctx.scale(1.22, 1.04); ctx.translate(-ox - 32, -oy - 58); } // 還沒畫圓滾滾圖，先橫向撐胖
    ctx.drawImage(lit(body), custom ? custom.sx : pajama >= 0 ? pajama * 64 : frame % 4 * 64, custom || pajama >= 0 ? 0 : Math.floor(frame / 4) * 64, 64, 64, ox, oy, 64, 64);
    ctx.restore();
  }
  const front = worn.filter(w => w.place.z >= 0), glasses = front.filter(w => isEyewear(w.id));
  const eye = eyeShift(who, frame, view, custom); // 沒有眼睛資料的圖（自己另畫的動作圖）照頭的位移
  const onEyes = (w, y) => putAccessory(ctx, w, ox + (flip ? -eye[0] : eye[0]), oy, y);
  glasses.forEach(w => (eye ? onEyes(w, prone ? eye[1] : steady(eye[1], dy)) : put(w)));
  if (glasses.length && body.complete && body.naturalWidth) { // 眼鏡畫在嘴巴後面：把嘴巴再蓋回去
    const sx = custom ? custom.sx : frame % 4 * 64, sy = custom ? 0 : Math.floor(frame / 4) * 64;
    ctx.save(); if (flip) mirror();
    ctx.translate(ox, oy); ctx.clip(beakPath(body, sx, sy));
    ctx.drawImage(lit(body), sx, sy, 64, 64, 0, 0, 64, 64);
    ctx.restore();
  }
  front.filter(w => !isEyewear(w.id)).forEach(put); // 帽子跟頭走（正面換裝那組位置），不要改跟眼睛
  const handFile = front.length && pajama < 0 && !fat && handsOf(who, custom), hands = handFile && (bathing ? img(handFile) : clothed(who, img(handFile)));
  if (hands && hands.complete && hands.naturalWidth) {
    const sx = custom ? custom.sx : frame % 4 * 64, sy = custom ? 0 : Math.floor(frame / 4) * 64;
    ctx.save(); if (flip) mirror();
    ctx.drawImage(lit(hands), sx, sy, 64, 64, ox, oy, 64, 64);
    ctx.restore();
  }
});

// ---------- 換裝飾畫面 ----------
// 依轉動順序排，按 › 一直轉就是一圈
// 旋轉看角色一律用兩腳著地的站姿
const standFrame = view => (view === 'front' ? 0 : view === 'back' ? 42 : 10);
const LEG_ROW = { daibai: 55, maru: 55 }; // 格子裡這一排以下是腳
const VIEWS = [['front', '正面', 0], ['left', '左側', 8], ['back', '背面', 41], ['right', '右側', 8]];
let dressView = 0, picked = null, drag = null, discarding = false;

let dressSession = null; // 這次進來看過哪些面、有沒有動過正面
function openDress() {
  if (mode !== 'dress') dressFrom = mode; dressView = 0; picked = null; discarding = false;
  discarding = false;
  dressBefore = JSON.stringify([S.outfit, S.cloth || {}]); // 按「取消」回到進來時的樣子
  dressSession = { views: new Set([0]), frontMoved: false };
  setMode('dress');
  renderDress();
}
// 取消／完成（使用者 2027-01-03）：取消＝回到進換裝前的穿搭；丟掉的配件不會回來
let dressBefore = null;
function cancelDress() {
  const [outfit, cloth] = JSON.parse(dressBefore);
  for (const worn of Object.values(outfit)) for (const id of Object.keys(worn)) if (!S.owned.includes(id)) delete worn[id];
  for (const who of Object.keys(cloth)) if (S.clothGone?.includes(cloth[who])) delete cloth[who];
  S.outfit = outfit; S.cloth = cloth; picked = null; save(); sfx.tap(); _leaveDress(); ui();
}
const _leaveDress = leaveDress;
leaveDress = function () {
  const who = S.active, onlyFront = dressSession && dressSession.frontMoved && dressSession.views.size === 1;
  if (onlyFront && !S.dressHint?.[who]) {
    panel('要調整其他方向嗎？', [
      ['去調側面', () => { (S.dressHint || (S.dressHint = {}))[who] = 1; save(); dressView = 1; renderDress(); }],
      ['先不用', () => { (S.dressHint || (S.dressHint = {}))[who] = 1; save(); _leaveDress(); }],
    ], '正面調過了。側面和背面要另外對，不轉過去看的話，走路時配件可能會歪。');
    return;
  }
  _leaveDress();
};
// 換裝飾用和平常一模一樣的 128 格畫面：看到多大、調到哪，出去就是那樣
const DRESS_FEET = 95; // 腳踩的那一排（下面要讓給大小按鈕；背景在 tools/draw_fitting.py）
const dressAt = () => ({ x: 32, y: DRESS_FEET - FOOT[S.active] });
function drawDressRoom() {
  ctx.imageSmoothingEnabled = false;
  const room = img('bg_dress.png'); if (room.complete && room.naturalWidth) ctx.drawImage(room, 0, 0); // 試衣間背景：tools/draw_fitting.py
  const [view] = VIEWS[dressView], at = dressAt();
  // 呼吸：身體和飾品一起往下沉 1 格，腳留在原地不動
  const breath = Math.floor(performance.now() / 800) % 2, leg = at.y + LEG_ROW[S.active];
  const part = (top, height, dy) => {
    ctx.save(); ctx.beginPath(); ctx.rect(0, top, 128, height); ctx.clip();
    drawSprite(S.active, standFrame(view), at.x, at.y + dy, view === 'right');
    ctx.restore();
  };
  part(0, leg + breath, breath);
  part(leg, 128 - leg, 0);
}

// 取得（沒有就建立）目前方向的擺放設定
function editable() {
  if (!picked || !S.outfit[S.active][picked]) return null;
  const v = S.outfit[S.active][picked], view = VIEWS[dressView][0];
  if (!artOf(picked, view)) return null;
  return (v[view] = v[view] || { ...placeOf(v, picked, view), s: scaleOf(v, view) });
}
const noEdit = () => '先點一件身上的配件';
// 只藏「現在看的這一面」
function toggleHidden() {
  const v = picked && S.outfit[S.active][picked];
  if (!v) return toast(noEdit());
  const [view, name] = VIEWS[dressView];
  v.hide = v.hide || {};
  if (v.hide[view]) delete v.hide[view]; else v.hide[view] = true;
  sfx.tap(); save(); renderDress();
  toast(v.hide[view] ? `${name}看不到這件了` : `${name}又戴上了`);
}
// 手指點到哪一件（從最上面那層找起；小飾品旁邊 2 格也算）
const hitCanvas = document.createElement('canvas');
hitCanvas.width = hitCanvas.height = 128;
function accessoryAt(x, y) {
  const g = hitCanvas.getContext('2d', { willReadFrequently: true }); g.imageSmoothingEnabled = false;
  const at = dressAt(), view = VIEWS[dressView][0], frame = standFrame(view), dy = headShift(S.active, frame);
  const list = wornOn(S.active, viewOf(frame, view === 'right')).reverse();
  for (const reach of [0, 2]) for (const w of list) {
    g.clearRect(0, 0, 128, 128);
    putAccessory(g, w, at.x, at.y, dy);
    const px = g.getImageData(Math.floor(x) - reach, Math.floor(y) - reach, reach * 2 + 1, reach * 2 + 1).data;
    for (let i = 3; i < px.length; i += 4) if (px[i] > 40) return w.id;
  }
  return null;
}
function resize(step) { // 只改現在看的這一面；50%～200%，畫面上每一格原像素一樣大
  const p = editable();
  if (!p) return toast('先點一件身上的配件');
  const v = S.outfit[S.active][picked], view = VIEWS[dressView][0];
  const cur = scaleOf(v, view);
  const at = SCALES.reduce((best, n, i) => Math.abs(n - cur) < Math.abs(SCALES[best] - cur) ? i : best, 0);
  const next = SCALES[Math.max(0, Math.min(SCALES.length - 1, at + step))];
  if (v.s != null) { // 舊的共用大小先分到另外三面，這一邊才不會把正面一起帶走
    const shared = v.s;
    for (const side of ['front', 'left', 'back', 'right']) {
      if (side === view) continue;
      v[side] = v[side] || { ...placeOf(v, picked, side) };
      if (v[side].s == null) v[side].s = shared;
    }
    delete v.s;
  }
  p.s = next;
  afterSideWrite(v, view);
  if (dressSession && view === 'front') dressSession.frontMoved = true;
  sfx.tap(); save(); renderDress();
  if (isEyewear(picked) && next === 1 && view === 'front') { p.x = 0; p.y = 0; afterSideWrite(v, view); renderDress(); }
}
function nudge(change) {
  const p = editable();
  if (!p) return toast(noEdit());
  change(p);
  const view = VIEWS[dressView][0];
  afterSideWrite(S.outfit[S.active][picked], view);
  if (dressSession && view === 'front') dressSession.frontMoved = true;
  sfx.tap(); save(); renderDress();
}
// 手上有幾件（買過兩次才有 2 件）
const accCount = id => (S.owned.includes(id) ? S.accCount?.[id] || 1 : 0);
function addAcc(id) {
  const n = accCount(id);
  if (!n) S.owned.push(id);
  (S.accCount || (S.accCount = {}))[id] = Math.min(2, n + 1);
  if (!(S.accBought || (S.accBought = [])).includes(id)) S.accBought.push(id);
}
function tapItem(id) {
  const outfit = S.outfit[S.active];
  if (!S.owned.includes(id)) return toast(`百貨公司有賣，${ACCESSORIES[id].price} G`);
  if (discarding) return panel(`丟掉${ACCESSORIES[id].name}？`, [['丟掉', () => {
    const left = accCount(id) - 1;
    if (left) {
      S.accCount[id] = left;
      if (S.outfit.daibai[id] && S.outfit.maru[id]) delete S.outfit[other()][id]; // 剩一件：另一隻脫下來
    } else {
      S.owned.splice(S.owned.indexOf(id), 1); delete S.accCount?.[id];
      for (const o of Object.values(S.outfit)) delete o[id];
    }
    picked = null; save(); renderDress();
  }]], accCount(id) > 1 ? '會丟掉其中 1 件。' : '之後想要可以到手機「網購」再買。');
  // 只有一件、另一隻正戴著：問要不要拿過來
  if (!outfit[id] && S.outfit[other()][id] && accCount(id) < 2) return panel(`${CHARS[other()].name}正戴著這件`, [
    [`拿過來給${CHARS[S.active].name}`, () => { delete S.outfit[other()][id]; tapItem(id); }],
    ['先不用', () => {}],
  ], '配件一件只能一個人戴。');
  if (!outfit[id] && ACCESSORIES[id].part === 'hat' && hooded(S.active)) return toast(hoodNote(S.active));
  if (!outfit[id]) {
    // 帽子和頭套只能戴一種（頭套一次一個）
    const hood = k => /hood$/.test(k);
    if (ACCESSORIES[id].part === 'hat') for (const k of Object.keys(outfit)) if (ACCESSORIES[k]?.part === 'hat' && (hood(id) || hood(k))) delete outfit[k];
    outfit[id] = {}; picked = id; add(S.active, 'mood', 20 * (Date.now() - (S.dressed || 0) > 3600000)); S.dressed = Date.now();
  } else { delete outfit[id]; if (picked === id) picked = null; }
  sfx.tap(); save(); ui(); renderDress();
  if (picked === id && isEyewear(id) && outfit[id] && !Object.keys(outfit[id]).length) toast('已自動對好眼睛囉');
}

// 調整鈕浮在畫面上；分類和配件在下面的粉餅盒（drawer.js）
function renderDress() {
  const over = $('dressOver');
  over.innerHTML = '';
  const make = (parent, tag, cls) => { const e = document.createElement(tag); e.className = cls; parent.append(e); return e; };
  const button = (parent, text, fn, cls = '') => {
    const b = make(parent, 'button', cls);
    b.textContent = text; b.onclick = fn; return b;
  };

  const turnView = step => {
    dressView = (dressView + step) % VIEWS.length;
    if (dressSession) dressSession.views.add(dressView);
    sfx.tap(); renderDress();
  };
  const bar = make(over, 'div', 'dTop'); // 上排一起排，才不會互相蓋住
  button(bar, '後一層', () => nudge(p => (p.z = p.z - 1 || -1)), 'dDown');
  button(bar, '前一層', () => nudge(p => (p.z = p.z + 1 || 1)), 'dUp');
  button(bar, '還原', () => nudge(p => Object.assign(p, defaultPlace(picked, VIEWS[dressView][0]), { s: 1 })), 'dReset');
  const hidden = picked && S.outfit[S.active][picked] && hiddenOn(S.active, picked, VIEWS[dressView][0]);
  button(over, hidden ? '顯示' : '隱藏', toggleHidden, 'dHide' + (hidden ? ' on' : ''));
  // 選中身上那件時，旁邊浮出「拿下」，按一下收回盒子（使用者 2027-01-03）
  if (picked && S.outfit[S.active][picked]) button(over, '拿下', () => { delete S.outfit[S.active][picked]; picked = null; sfx.tap(); save(); ui(); renderDress(); }, 'dOff');
  button(over, '‹', () => turnView(VIEWS.length - 1), 'dPrev').setAttribute('aria-label', '轉向左邊');
  button(over, '›', () => turnView(1), 'dNext').setAttribute('aria-label', '轉向右邊');
  const [view, viewName] = VIEWS[dressView], on = picked && S.outfit[S.active][picked];
  const foot = make(over, 'div', 'dBar'); // 方向和大小排成同一列，高度對齊
  const label = make(foot, 'b', 'dName'), text = make(label, 'span', '');
  text.textContent = on ? `${viewName}・${ACCESSORIES[picked].name}` : viewName;
  requestAnimationFrame(() => { // 名字太長就來回捲（使用者 2027-01-03）
    const css = getComputedStyle(label), room = label.clientWidth - parseFloat(css.paddingLeft) - parseFloat(css.paddingRight), over = text.scrollWidth - room;
    if (over > 1 && text.animate) text.animate([{ transform: `translateX(${over / 2}px)` }, { transform: `translateX(${over / 2}px)`, offset: .2 }, { transform: `translateX(${-over / 2}px)`, offset: .8 }, { transform: `translateX(${-over / 2}px)` }], { duration: 2400 + over * 60, iterations: Infinity, direction: 'alternate' });
  });
  const size = make(foot, 'div', 'dSize');
  button(size, '−', () => resize(-1));
  make(size, 'b', '').textContent = `${Math.round((on ? scaleOf(on, view) : 1) * 100)}%`;
  button(size, '+', () => resize(1));

  renderWardrobe();
}

function fitIcon(canvas, image) {
  const w = image.naturalWidth, h = image.naturalHeight, probe = document.createElement('canvas');
  probe.width = w; probe.height = h;
  const g = probe.getContext('2d'); g.drawImage(image, 0, 0);
  const px = g.getImageData(0, 0, w, h).data;
  let x0 = w, y0 = h, x1 = -1, y1 = -1;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (px[(y * w + x) * 4 + 3] > 20) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  if (x1 < 0) return;
  const bw = x1 - x0 + 1, bh = y1 - y0 + 1, side = Math.max(bw, bh);
  canvas.width = canvas.height = side;
  canvas.getContext('2d').drawImage(image, x0, y0, bw, bh, Math.floor((side - bw) / 2), Math.floor((side - bh) / 2), bw, bh);
}

// 點角色身上的配件＝選取；按住拖曳＝移動。點空白處拖曳，移動目前選到的那件
const stagePoint = e => {
  const r = $('screen').getBoundingClientRect();
  return [(e.clientX - r.left) / r.width * 128, (e.clientY - r.top) / r.height * 128];
};
$('screen').addEventListener('pointerdown', e => {
  if (mode !== 'dress') return;
  const [x, y] = stagePoint(e), hit = accessoryAt(x, y);
  if (hit && hit !== picked) { picked = hit; sfx.tap(); renderDress(); }
  if (picked && hiddenOn(S.active, picked, VIEWS[dressView][0])) return toast('這一面藏起來了，按「顯示」才能移動');
  const p = editable();
  if (!p) return toast(noEdit());
  drag = { p, x, y, px: p.x, py: p.y };
  $('screen').setPointerCapture(e.pointerId);
});
$('screen').addEventListener('pointermove', e => {
  if (!drag) return;
  const [x, y] = stagePoint(e), limit = v => Math.max(-32, Math.min(32, Math.round(v)));
  drag.p.x = limit(drag.px + x - drag.x); drag.p.y = limit(drag.py + y - drag.y);
});
for (const type of ['pointerup', 'pointercancel']) $('screen').addEventListener(type, () => {
  if (!drag) return;
  const v = picked && S.outfit[S.active][picked], view = VIEWS[dressView][0];
  if (v) afterSideWrite(v, view);
  if (dressSession && view === 'front' && (drag.p.x !== drag.px || drag.p.y !== drag.py)) dressSession.frontMoved = true;
  drag = null; save();
});
