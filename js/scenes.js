// 名場面（使用者 2027-01-02）：條件到了冒出「！」，點下去播一張拍立得；收進相簿後可以重看。
// 過場圖：tools/make_scene_sofa.py、tools/make_scene_bubbles.py（32 格橫排，每格 128x92）。
// art＝原插圖繪製日期（原作檔名）。thumb＝相簿小照片從第 3 格的哪裡裁（PW×PH）。
const SCENE_LIST = {
  sofa: { item: 'bigsofa', name: '窩在一起休息', strip: 'scene_sofa.png', art: '2024.8.23', thumb: [30, 34], word: '什麼都不做的一天。',
    tip: '兩隻一起窩在\n客廳的大沙發',
    has: () => S.furniture.bigsofa > 0 || Object.values(S.rooms).some(list => list.some(f => f.id === 'bigsofa')),
    hint: '提示：家具店的藍色大沙發，兩隻都在客廳' },
  bubbles: { item: 'bubbles', name: '吹泡泡', strip: 'scene_bubbles.png', art: '2024.9.19', thumb: [20, 30], word: '啵，飛走了。',
    tip: '兩隻在客廳\n一起吹泡泡',
    has: () => S.toys.includes('bubbles'),
    hint: '提示：玩具店的泡泡棒，兩隻都在客廳' },
};
const SCENE_MS = 160, SCENE_FRAMES = 32;
const sceneAlbum = () => (life().scenes ??= {});

// 買到觸發物、還沒看過相簿：手機和相簿圖示亮紅點
const sceneNew = () => Object.keys(SCENE_LIST).filter(id => SCENE_LIST[id].has() && !sceneAlbum()[id] && !(life().sceneSeen ||= {})[id]);
function sceneSeen() { const ids = sceneNew(); if (!ids.length) return; ids.forEach(id => life().sceneSeen[id] = true); save(); sceneDot(); }
function sceneDot() {
  const on = sceneNew().length > 0;
  document.querySelector('#apps button[data-app="album"]')?.classList.toggle('sceneNew', on);
  [...document.querySelectorAll('#buttons button')].find(b => b.textContent.includes('手機'))?.classList.toggle('sceneNew', on);
}

// 可以播了嗎：兩隻都在客廳、醒著、沒在忙別的
function sceneReady() {
  if (mode !== 'home' || room() !== 'living' || S.chars[other()].room !== 'living' || isAway(other()) || S.asleep) return null;
  if (!$('panel').hidden || !($('intro')?.hidden ?? true) || $('sceneShow')) return null;
  if (actor.daibai.asleep || actor.maru.asleep || actor.daibai.pajama || actor.maru.pajama) return null;
  return Object.keys(SCENE_LIST).find(id => !sceneAlbum()[id] && SCENE_LIST[id].has()) || null;
}

const sceneCall = document.createElement('button');
sceneCall.id = 'sceneCall'; sceneCall.type = 'button'; sceneCall.className = 'center'; sceneCall.append(Object.assign(document.createElement('i'), {})); // 拍立得圖示（和相簿 App 同一張）
sceneCall.setAttribute('aria-label', '有名場面'); sceneCall.hidden = true;
$('stage').append(sceneCall);
setInterval(() => { sceneDot(); const id = sceneReady(); sceneCall.hidden = !id; sceneCall.dataset.id = id || ''; }, 500);
sceneCall.onclick = () => { const id = sceneReady(); sceneCall.hidden = true; if (id) playScene(id); };

// 播一次；點一下跳到最後，再點一下收起來
function playScene(id) {
  const first = !sceneAlbum()[id], at = sceneAlbum()[id] || Date.now();
  if (first) { // 一打開就記下來，中途關掉遊戲也不會不見
    sceneAlbum()[id] = at; S.gold += DUO_REWARD; diary('daibai', `拍到名場面「${SCENE_LIST[id].name}」。`); save(); ui();
  }
  const cover = document.createElement('div'); cover.id = 'sceneShow';
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const r = $('stage').getBoundingClientRect();
  Object.assign(c.style, { left: `${r.left}px`, top: `${r.top}px`, width: `${r.width}px`, height: `${r.height}px` });
  cover.append(c); document.body.append(cover);
  const g = c.getContext('2d'), behind = document.createElement('canvas');
  behind.width = behind.height = 128; behind.getContext('2d').drawImage($('screen'), 0, 0);
  const opened = performance.now();
  let start = opened + 2000, done = false; // 照片出來後才開始播
  const tick = now => {
    if (!cover.isConnected) return;
    const step = Math.max(0, Math.floor((now - start) / SCENE_MS)), frame = Math.min(SCENE_FRAMES - 1, step);
    g.imageSmoothingEnabled = false;
    g.drawImage(behind, 0, 0, 256, 256);
    g.fillStyle = 'rgba(70,40,30,.5)'; g.fillRect(0, 0, 256, 256);
    // 相機擋在前面；相片從上緣出片口慢慢冒出來，接著相機往下退開
    const t = now - opened, out = Math.min(1, Math.max(0, (t - 420) / 1000)), gone = Math.min(1, Math.max(0, (t - 1500) / 450));
    const slot = 52 + Math.round(gone * 106) * 2;
    g.save();
    if (gone < 1) { g.beginPath(); g.rect(0, 0, 256, slot + 10); g.clip(); }
    g.translate(0, Math.round((1 - out) * 24) * 2); drawPolaroid(g, id, frame, at); g.restore();
    if (gone < 1) drawCamera(g, slot, out < 1 && out > 0 ? Math.floor(t / 60) % 2 : 0);
    const shot = 1 - (now - opened) / 320;                              // 按下快門閃白光
    if (shot > 0) { g.fillStyle = `rgba(255,255,255,${shot})`; g.fillRect(0, 0, 256, 256); }
    if (step >= SCENE_FRAMES) {
      if (!done) { done = true; sfx.coin(); }
      const flash = 1 - (now - start - SCENE_FRAMES * SCENE_MS) / 300; // 播完閃一下，變成照片
      if (flash > 0) { g.fillStyle = `rgba(255,255,255,${flash})`; g.fillRect(0, 0, 256, 256); }
    }
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
  sfx.shutter(); sfx.eject();
  cover.onclick = () => {
    if (!done) { start = performance.now() - SCENE_FRAMES * SCENE_MS; return; }
    cover.remove();
    if (first) toast(`收進相簿！+${DUO_REWARD} G`);
  };
}
