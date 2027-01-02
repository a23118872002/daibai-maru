// 這台存著「整套同一版」的檔案，有新版也先照舊版玩；按了「更新遊戲」（清掉快取）才換（使用者 2027-01-02）。
// 本機開發（localhost）照舊：有網路就抓最新的。
const CACHE = 'daibai-maru-v4';
const DEV = ['localhost', '127.0.0.1'].includes(self.location.hostname);
// 裝的時候把程式、樣式、圖一次存齊，之後才不會新舊混在一起
async function precache() {
  const c = await caches.open(CACHE);
  const get = async url => (await fetch(url, { cache: 'no-cache' })).text();
  const [html, css, preload] = await Promise.all([get('index.html'), get('style.css'), get('js/core/preload.js')]);
  const code = ['./', 'index.html', 'style.css', ...[...html.matchAll(/<script src="([^"]+)"/g)].map(m => m[1])];
  await c.addAll(code.map(u => new Request(u, { cache: 'no-cache' }))); // 程式少一個就整個不裝
  const names = JSON.parse((preload.match(/const names = (\[[^\]]*\])/) || [0, '[]'])[1]);
  const folder = n => {
    n = String(n).split('?')[0];
    if (n.includes('/')) return n;
    if (/^food_/.test(n)) return 'food/' + n;
    if (/^(furn_|bed_)/.test(n)) return 'furn/' + n;
    if (/^acc_/.test(n)) return 'acc/' + n;
    if (/^toy_/.test(n)) return 'toy/' + n;
    if (/^(clerk_|courier|chick_|egg\.png$|incubator)/.test(n)) return 'npc/' + n;
    if (/^(bg_|bld_|counter_|park_|walk_|sky_|garden_|porch_|win_|out_|shop_|homebg_|housemap|paper_|opening|planet\.png$)/.test(n)) return 'scene/' + n;
    if (/^(daibai|maru|head_|duopart_|duohand_|scene_)/.test(n)) return 'char/' + n;
    if (/^(vfx_|prop_|gift_|cook_|feather|hand_poke)/.test(n)) return 'fx/' + n;
    return 'ui/' + n;
  };
  const art = [...new Set([...names.map(n => 'assets/' + folder(n)), ...[...css.matchAll(/url\(["']?(assets\/[^)"']+)/g)].map(m => m[1])])];
  await Promise.all(art.map(u => c.add(new Request(u, { cache: 'no-cache' })).catch(() => {})));
}
// 新版裝好就馬上接手，不用等所有分頁關掉
self.addEventListener('install', e => { self.skipWaiting(); if (!DEV) e.waitUntil(precache()); });
self.addEventListener('activate', e => e.waitUntil((async () => {
  await caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))));
  await self.clients.claim();
})()));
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
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin || u.pathname.endsWith('/version.txt')) return;
  const key = plain(e.request.url), page = e.request.mode === 'navigate';
  const bust = page && u.searchParams.has('r'); // 按了「更新遊戲」帶 ?r=，不要再用舊網頁
  const put = res => {
    if (res.ok) { // 找不到的檔不要存進快取
      const copy = res.clone();
      caches.open(CACHE).then(c => c.put(key === e.request.url ? e.request : key, copy));
    }
    return fresh(res, e.request);
  };
  const saved = () => caches.open(CACHE).then(c => c.match(key, { ignoreSearch: page })); // 網頁不管後面的 ?demo
  const net = mode => fetch(key, { cache: mode }).then(put);
  const old = async () => (await caches.match(key)) || (key.includes('/assets/') || page ? caches.match(key, { ignoreSearch: true }) : undefined);
  e.respondWith(DEV || bust ? net('no-cache').catch(old)
    : saved().then(hit => hit || net(page ? 'no-cache' : 'reload').catch(old)));
});
