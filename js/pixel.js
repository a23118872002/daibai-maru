// 整個介面用同一個「格」：遊戲畫面 1 格 = 整數個螢幕實際像素，--u 是它的網頁尺寸
function fitPixels() {
  const dpr = devicePixelRatio || 1;
  // 寬度要放得下 128 格，高度要放得下上排、畫面和兩排按鈕（257 格）
  // 瀏海、手勢列佔掉的高度要扣掉，不然長手機最上面的標題會被切掉
  const css = getComputedStyle(document.documentElement);
  const high = innerHeight - (parseFloat(css.getPropertyValue('--sat')) || 0) - (parseFloat(css.getPropertyValue('--sab')) || 0);
  const playing = document.getElementById('player')?.hidden === false;
  const need = 257 + (playing ? 15 : 0); // 播放條 15 格
  const k = Math.max(1, Math.floor(Math.min(Math.min(innerWidth, 430) / 128, high / need) * dpr + .01));
  const u = k / dpr, spare = high / u - need; // 版面之外多出來幾格
  const root = document.documentElement;
  root.style.setProperty('--u', u + 'px');
  // 像素字型一格要剛好是整數個螢幕像素（字高是 12 的倍數），筆畫才不會有粗有細
  root.style.setProperty('--f', 12 * Math.max(1, Math.round(k * 6.4 / 12)) / dpr + 'px');
  // 多很多：兩行直排的細長版 LOGO；多一點：一行的寬版；完全沒有就不放，不擠壓畫面和按鈕
  const logo = spare >= 36 ? 36 : spare >= 16 ? 16 : 0;
  root.classList.toggle('logo-tall', logo === 36);
  root.classList.toggle('logo-wide', logo === 16);
  root.style.setProperty('--app', need + logo);
}
addEventListener('resize', fitPixels);
fitPixels();

// 像素字型偶爾第一次抓失敗，瀏覽器不會自己重試，整個遊戲就變成系統字；失敗時再抓幾次
function loadPixelFont(left) {
  new FontFace('Cubic11', 'url(assets/fonts/Cubic_11.woff2)').load()
    .then(f => document.fonts.add(f))
    .catch(() => left && setTimeout(() => loadPixelFont(left - 1), 1500));
}
document.fonts.load('16px Cubic11', '丸').catch(() => loadPixelFont(5));

// 對話框：能一行就一行，超出畫面才往內推；位置取整數像素，才不會露出接縫
function placeBubbles() {
  const stage = document.getElementById('stage'), u = parseFloat(document.documentElement.style.getPropertyValue('--u')) || 1;
  for (const id of ['bubble', 'talk', 'chickBubble']) {
    const el = document.getElementById(id);
    if (!el || el.hidden) continue;
    const wide = stage.clientWidth, w = el.offsetWidth, centre = parseFloat(el.style.left || '50') / 100 * wide;
    const left = Math.round(Math.max(2 * u, Math.min(wide - w - 2 * u, centre - w / 2)));
    el.style.marginLeft = `${left - centre}px`;
    el.style.setProperty('--tail', `${Math.round(Math.max(3 * u, Math.min(w - 3 * u, centre - left)))}px`);
  }
  requestAnimationFrame(placeBubbles);
}
requestAnimationFrame(placeBubbles);
