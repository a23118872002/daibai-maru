// 離線可玩：有網路就抓最新的，抓不到才用快取。
const CACHE = 'daibai-maru-v1';
// 新版裝好就馬上接手，不用等所有分頁關掉
self.addEventListener('install', () => self.skipWaiting());
// 換版那一刻舊版可能存了帶記號的網址，順手清掉
let swept = false;
async function sweep() {
  swept = true;
  try {
    const c = await caches.open(CACHE);
    for (const r of await c.keys()) if (plain(r.url) !== r.url) await c.delete(r);
  } catch {}
}
// 拿掉 game.js assetUrl 加的記號，同一張圖只存一份
function plain(url) {
  const u = new URL(url);
  if (u.origin !== location.origin || !u.pathname.includes('/assets/') || !u.searchParams.has('t')) return url;
  u.searchParams.delete('t');
  return u.href;
}
// 告訴瀏覽器下次用之前要再問一次，換過的檔案重新整理就看得到
function fresh(res, req) {
  if (req.mode === 'navigate' || res.type !== 'basic' || res.status !== 200 || res.redirected) return res;
  const h = new Headers(res.headers);
  h.set('Cache-Control', 'no-cache'); h.delete('Expires');
  return new Response(res.body, { status: res.status, statusText: res.statusText, headers: h });
}
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  const key = plain(e.request.url);
  if (!swept && e.request.mode === 'navigate') e.waitUntil(sweep());
  e.respondWith(fetch(key, { cache: 'no-cache' }).then(res => {
    if (res.ok) { // 找不到的檔不要存進快取
      const copy = res.clone();
      caches.open(CACHE).then(c => c.put(key === e.request.url ? e.request : key, copy));
    }
    return fresh(res, e.request);
  }).catch(async () => (await caches.match(key)) || (key.includes('/assets/') ? caches.match(key, { ignoreSearch: true }) : undefined)));
});
