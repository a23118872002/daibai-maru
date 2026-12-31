// 版本號：每次更新雲端時，這裡和 version.txt 一起改
const VERSION = '6.1';
// 畫面最底下標出版本號，看得出現在玩的是哪一版
document.body.insertAdjacentHTML('beforeend', `<div id="ver">版本 ${VERSION}</div>`);
// 打開或切回遊戲時看看有沒有新版，有就自動重新整理（只試一次，離線就略過）
async function checkUpdate() {
  try {
    const res = await fetch('version.txt', { cache: 'no-store' });
    const latest = res.ok && (await res.text()).trim();
    if (!latest || latest === VERSION || sessionStorage.getItem('updated') === latest) return;
    if (mode !== 'home' || !$('panel').hidden) return; // 玩到一半不打斷
    sessionStorage.setItem('updated', latest); save();
    await Promise.all([...document.querySelectorAll('script[src], link[rel=stylesheet]')].map(e => fetch(e.src || e.href, { cache: 'reload' })));
    await fetch(location.href, { cache: 'reload' });
    location.reload();
  } catch {}
}
checkUpdate();
document.addEventListener('visibilitychange', () => { if (!document.hidden) checkUpdate(); });
