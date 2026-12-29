// 整個介面用同一個「格」：遊戲畫面 1 格 = 整數個螢幕實際像素，--u 是它的網頁尺寸
function fitPixels() {
  const dpr = devicePixelRatio || 1;
  // 寬度要放得下 128 格，高度要放得下上排、畫面和兩排按鈕（257 格）
  const k = Math.max(1, Math.floor(Math.min(Math.min(innerWidth, 430) / 128, innerHeight / 257) * dpr + .01));
  document.documentElement.style.setProperty('--u', k / dpr + 'px');
  // 版面之外還多出 20 格以上，才在最上面放 LOGO，不擠壓畫面和按鈕
  document.documentElement.classList.toggle('roomy', innerHeight >= (257 + 20) * k / dpr);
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
