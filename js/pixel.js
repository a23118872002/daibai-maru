// 整個介面用同一個「格」：遊戲畫面 1 格 = 整數個螢幕實際像素，--u 是它的網頁尺寸
function fitPixels() {
  const dpr = devicePixelRatio || 1;
  // 寬度 128 格；高度含上排、畫面框、完整木板
  // 瀏海、手勢列佔掉的高度要扣掉，不然長手機最上面的標題會被切掉
  const css = getComputedStyle(document.documentElement);
  const viewW = (window.visualViewport && visualViewport.width) || innerWidth;
  const viewH = (window.visualViewport && visualViewport.height) || innerHeight;
  const high = viewH - (parseFloat(css.getPropertyValue('--sat')) || 0) - (parseFloat(css.getPropertyValue('--sab')) || 0);
  const need = 256;
  const room = Math.min(viewW, 430);
  let k = Math.max(1, Math.floor(Math.min(room / 128, high / need) * dpr + .01));
  // 手機上差不多貼滿寬度時再縮一階，畫面和木板一起往內縮
  if (k > 1 && k / dpr * 128 > room - 16) k -= 1;
  const u = k / dpr, spare = high / u - need; // 版面之外多出來幾格
  const root = document.documentElement;
  root.style.setProperty('--u', u + 'px');
  // 像素字型一格要剛好是整數個螢幕像素（字高是 12 的倍數），筆畫才不會有粗有細
  root.style.setProperty('--f', 12 * Math.max(1, Math.round(k * 6.4 / 12)) / dpr + 'px');
  // 一般用橫條 LOGO；螢幕很高才兩行
  const logo = spare >= 48 ? 36 : spare >= 16 ? 16 : 0;
  root.classList.toggle('logo-tall', logo === 36);
  root.classList.toggle('logo-wide', logo === 16);
  root.style.setProperty('--app', need + logo);
}
addEventListener('resize', fitPixels);
if (window.visualViewport) visualViewport.addEventListener('resize', fitPixels);
fitPixels();

// 像素字型偶爾第一次抓失敗，瀏覽器不會自己重試，整個遊戲就變成系統字；失敗時再抓幾次
function loadPixelFont(left) {
  new FontFace('Cubic11', 'url(assets/fonts/Cubic_11.woff2)').load()
    .then(f => document.fonts.add(f))
    .catch(() => left && setTimeout(() => loadPixelFont(left - 1), 1500));
}
document.fonts.load('16px Cubic11', '丸').catch(() => loadPixelFont(5));

// 說話的人現在站在畫面哪裡（0～100，對應 128 格）
function speakerAt(id) {
  if (id === 'chickBubble') return parseFloat(document.getElementById(id).dataset.x) || 50;
  if (typeof actor === 'undefined') return parseFloat(document.getElementById(id).dataset.x) || 50;
  if (id === 'talk') {
    if (typeof mode !== 'undefined' && mode === 'out' && typeof outChar !== 'undefined') return (outChar.ox + 32) / 128 * 100;
    if (typeof mode !== 'undefined' && (mode === 'shop' || mode === 'store')) return 28;
    return actor[S.active].x / 128 * 100;
  }
  if (id === 'bubble') return actor[other()].x / 128 * 100;
  return 50;
}

// 對話框：能一行就一行，超出畫面才往內推；人在左尖角偏左，人在右尖角偏右，都靠近框中間
function placeBubbles() {
  const stage = document.getElementById('stage'), u = parseFloat(document.documentElement.style.getPropertyValue('--u')) || 1;
  for (const id of ['bubble', 'talk', 'chickBubble']) {
    const el = document.getElementById(id);
    if (!el || el.hidden) continue;
    const wide = stage.clientWidth, w = el.offsetWidth;
    const at = speakerAt(id), centre = at / 100 * wide;
    const onLeft = at < 50; // 角色在畫面左半還是右半
    el.classList.toggle('tail-left', onLeft);
    el.classList.toggle('tail-right', !onLeft);
    const want = Math.round(onLeft ? w * .38 : w * .62);
    let left = Math.round(centre - want);
    left = Math.max(2 * u, Math.min(wide - w - 2 * u, left));
    el.style.left = `${left}px`;
    el.style.marginLeft = '0';
    el.style.transform = 'translateY(-100%)';
  }
  requestAnimationFrame(placeBubbles);
}
requestAnimationFrame(placeBubbles);
