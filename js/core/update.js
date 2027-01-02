// 版本號：每次更新雲端時，這裡和 version.txt 一起改
const VERSION = '7.23';
// 把瀏覽器自己記住的程式檔和樣式全部重抓（只清 Cache Storage 清不到這一份，會新舊混在一起）
async function refetchAll() {
  await Promise.all([...document.querySelectorAll('script[src], link[rel=stylesheet]')].map(e => fetch(e.src || e.href, { cache: 'reload' })));
  await fetch(location.href, { cache: 'reload' });
}
// 有新版時不自動換（使用者 2027-01-02）：設定按鈕和「更新遊戲」亮紅點，按了才清快取換新版。
// 舊版能留著是靠 sw.js 存的那一整套檔案
let updateReady = false;
function markUpdate() {
  const b = [...document.querySelectorAll('#buttons button')].find(e => e.textContent.includes('設定'));
  const dot = b?.querySelector('.newDot');
  if (updateReady && b && !dot) b.append(Object.assign(document.createElement('i'), { className: 'newDot' }));
  else if (!updateReady) dot?.remove();
}
async function checkUpdate() {
  try {
    const res = await fetch('version.txt', { cache: 'no-store' });
    const latest = res.ok && (await res.text()).replace(/^\uFEFF/, '').trim();
    if (latest) { updateReady = latest !== VERSION; markUpdate(); }
  } catch {} // 離線就略過
}
checkUpdate();
setInterval(checkUpdate, 20 * 60 * 1000);
document.addEventListener('visibilitychange', () => { if (!document.hidden) checkUpdate(); });
