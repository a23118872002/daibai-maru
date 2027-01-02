// 名場面（使用者 2027-01-02）：條件到了冒出「！」，點下去播一張拍立得；收進相簿後可以重看。
// 過場圖：tools/make_scene_sofa.py、tools/make_scene_bubbles.py（32 格橫排，每格 128x92）。
// art＝原插圖繪製日期（原作檔名）。thumb＝相簿小照片從第 3 格的哪裡裁（PW×PH）。
const SCENE_LIST = {
  sofa: { item: 'bigsofa', name: '窩在一起休息', strip: 'scene_sofa.png', art: '2024.8.23', thumb: [34, 34], word: '什麼都不做的一天。',
    tip: '兩隻一起窩在\n客廳的大沙發',
    has: () => S.rooms.living.some(f => f.id === 'bigsofa'),
    now: () => S.rooms.living.some(f => f.id === 'bigsofa') }, // 沙發是開局就送的，要擺在客廳才拍
  bubbles: { item: 'bubbles', name: '吹泡泡', strip: 'scene_bubbles.png', art: '2024.9.19', thumb: [24, 30], word: '啵，飛走了。',
    tip: '提示：\n想看泡泡飛',
    has: () => S.toys.includes('bubbles') || playing?.id === 'bubbles',
    // 要在客廳真的拿泡泡棒出來吹，才拍得到（使用者 2027-01-02）
    now: () => playing?.id === 'bubbles' && playing.room === 'living' && toyOn(performance.now()) },
};
const SCENE_MS = 160, SCENE_FRAMES = 32;
const sceneAlbum = () => (life().scenes ??= {});

// 買到觸發物、還沒看過相簿：手機和相簿圖示亮紅點
const sceneNew = () => Object.keys(SCENE_LIST).filter(id => SCENE_LIST[id].has() && !sceneAlbum()[id] && !(life().sceneSeen ||= {})[id]);
function sceneSeen() { const ids = sceneNew(); if (!ids.length) return; ids.forEach(id => life().sceneSeen[id] = true); save(); sceneDot(); }
function sceneDot() {
  const on = sceneNew().length > 0;
  document.querySelector('#apps button[data-app="album"]')?.classList.toggle('sceneNew', on);
  const phone = [...document.querySelectorAll('#buttons button')].find(b => b.textContent.includes('手機'));
  const dot = phone?.querySelector('.newDot'); // 底部按鈕的外框畫在 ::after，紅點要另外放
  if (on && phone && !dot) phone.append(Object.assign(document.createElement('i'), { className: 'newDot' }));
  else if (!on) dot?.remove();
}

// 可以播了嗎：兩隻都在客廳、醒著、沒在忙別的
function sceneReady() {
  if (mode !== 'home' || !$('phone').hidden || room() !== 'living' || S.chars[other()].room !== 'living' || isAway(other()) || S.asleep) return null;
  if (!$('panel').hidden || !($('intro')?.hidden ?? true) || $('sceneShow')) return null;
  if (actor.daibai.asleep || actor.maru.asleep || actor.daibai.pajama || actor.maru.pajama) return null;
  return Object.keys(SCENE_LIST).find(id => !sceneAlbum()[id] && SCENE_LIST[id].now()) || null;
}

const sceneCall = document.createElement('button');
sceneCall.id = 'sceneCall'; sceneCall.type = 'button'; sceneCall.className = 'center';
sceneCall.setAttribute('aria-label', '這一刻'); sceneCall.title = '這一刻'; sceneCall.hidden = true;
sceneCall.append(Object.assign(document.createElement('i'), { className: 'flash' }));
$('stage').append(sceneCall);
function tickScene() {
  sceneDot();
  const id = sceneReady(), was = !sceneCall.hidden;
  sceneCall.hidden = !id; sceneCall.dataset.id = id || '';
  if (id && !was) { // 剛符合條件：叮一聲，相機從右上冒出來
    sfx.ping();
    sceneCall.classList.remove('pop');
    void sceneCall.offsetWidth;
    sceneCall.classList.add('pop');
  }
  if (!id) sceneCall.classList.remove('pop');
}
setInterval(tickScene, 500);
if (typeof setMode === 'function') setMode.after(() => { if (mode !== 'home') sceneCall.hidden = true; });
sceneCall.onclick = () => { const id = sceneReady(); sceneCall.hidden = true; if (id) playScene(id); };

// 第一次拿到：閃一下、相機吐出照片。之後從相簿看就直接是照片。照片一直重播，點一下收起來（使用者 2027-01-02）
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
  behind.width = behind.height = 128;
  const bg = behind.getContext('2d'); bg.imageSmoothingEnabled = false; bg.drawImage($('screen'), 0, 0, 128, 128);
  const intro = first ? 2000 : 0; // 相機吐照片的時間
  let opened = performance.now(), ready = !first;
  const tick = now => {
    if (!cover.isConnected) return;
    const t = first ? now - opened : 1e9, step = Math.max(0, Math.floor((now - opened - intro) / SCENE_MS));
    const frame = Math.min(SCENE_FRAMES - 1, step % (SCENE_FRAMES + 6)); // 播完停一下再從頭
    g.imageSmoothingEnabled = false;
    g.drawImage(behind, 0, 0, 256, 256);
    g.fillStyle = 'rgba(70,40,30,.5)'; g.fillRect(0, 0, 256, 256);
    // 相機擋在前面；相片從上緣出片口慢慢冒出來，接著相機往下退開
    const out = Math.min(1, Math.max(0, (t - 420) / 1000)), gone = Math.min(1, Math.max(0, (t - 1500) / 450));
    const slot = 52 + Math.round(gone * 106) * 2;
    g.save();
    if (gone < 1) { g.beginPath(); g.rect(0, 0, 256, slot + 10); g.clip(); }
    g.translate(0, Math.round((1 - out) * 24) * 2); drawPolaroid(g, id, frame, at); g.restore();
    if (gone < 1) drawCamera(g, slot, out < 1 && out > 0 ? Math.floor(t / 60) % 2 : 0);
    const shot = 1 - t / 320;                                            // 按下快門閃白光
    if (shot > 0) { g.fillStyle = `rgba(255,255,255,${shot})`; g.fillRect(0, 0, 256, 256); }
    if (!ready && t >= intro) { ready = true; sfx.coin(); }
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
  if (first) { sfx.shutter(); sfx.eject(); }
  cover.onclick = () => {
    if (!ready) { opened = performance.now() - intro; return; } // 還在吐照片：先跳到照片
    cover.remove();
    if (first) toast(`收進相簿！+${DUO_REWARD} G`);
  };
}
