// 版本號：每次更新雲端時，這裡和 version.txt 一起改
const VERSION = '7.16';
// 把瀏覽器自己記住的程式檔和樣式全部重抓（只清 Cache Storage 清不到這一份，會新舊混在一起）
async function refetchAll() {
  await Promise.all([...document.querySelectorAll('script[src], link[rel=stylesheet]')].map(e => fetch(e.src || e.href, { cache: 'reload' })));
  await fetch(location.href, { cache: 'reload' });
}
// 打開或切回遊戲時看看有沒有新版，有就自動重新整理（只試一次，離線就略過）
async function checkUpdate() {
  try {
    const res = await fetch('version.txt', { cache: 'no-store' });
    const latest = res.ok && (await res.text()).trim();
    if (!latest || latest === VERSION || sessionStorage.getItem('updated') === latest) return;
    if (mode !== 'home' || !$('panel').hidden) return; // 玩到一半不打斷
    sessionStorage.setItem('updated', latest); save();
    await refetchAll();
    location.reload();
  } catch {}
}
checkUpdate();
document.addEventListener('visibilitychange', () => { if (!document.hidden) checkUpdate(); });
