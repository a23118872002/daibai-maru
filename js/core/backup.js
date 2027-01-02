// 設定、備份和讀回進度、安裝成 App 的教學（使用者 2027-01-01）

// ---------- 引繼碼（壓縮；不支援壓縮的舊手機用原始寫法） ----------
const b64 = bytes => { let s = ''; for (let i = 0; i < bytes.length; i += 8192) s += String.fromCharCode(...bytes.subarray(i, i + 8192)); return btoa(s); };
const pipe = async (bytes, stream) => new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(stream)).arrayBuffer());
async function makeCode() {
  const json = JSON.stringify(S);
  if (!window.CompressionStream) return btoa(encodeURIComponent(json)); // 舊手機：用原本的寫法
  return 'DM2.' + b64(await pipe(new TextEncoder().encode(json), new CompressionStream('deflate-raw')));
}
async function readCode(text) {
  const code = String(text || '').replace(/\s+/g, '');
  const json = code.startsWith('DM2.')
    ? new TextDecoder().decode(await pipe(Uint8Array.from(atob(code.slice(4)), c => c.charCodeAt(0)), new DecompressionStream('deflate-raw')))
    : decodeURIComponent(atob(code));
  const data = JSON.parse(json);
  if (!(data.version >= 2) || !data.chars) throw 0; // 架構重做前的舊碼不收
  return data;
}
function useCode(text) {
  readCode(text).then(data => panel('要讀回這份進度嗎？', [
    ['讀回來', () => { S = migrate(data); save(); ui(); setMode('home'); toast('進度讀回來了'); }],
    ['先不要', () => {}],
  ], '現在的進度會換成那一份。')).catch(() => panel('讀不出來', [['知道了', () => {}]], '引繼碼或檔案不完整，請重新複製一次。'));
}
function copyText(text) {
  const old = () => {
    const t = document.createElement('textarea'); t.value = text; t.readOnly = true; t.style.cssText = 'position:fixed;opacity:0;left:-999px';
    document.body.append(t); t.select(); const ok = document.execCommand('copy'); t.remove(); return ok;
  };
  return navigator.clipboard?.writeText ? navigator.clipboard.writeText(text).then(() => true, old) : Promise.resolve(old());
}

// ---------- 設定 ----------
function settings() {
  panel('設定', [], '', 'settings');
  const body = $('panelBody');
  body.className = 'settings';
  const mk = (label, fn, cls = '') => {
    const b = document.createElement('button');
    b.className = ('center ' + cls).trim();
    b.textContent = label;
    b.onclick = () => { sfx.tap(); fn(); };
    return b;
  };
  const sound = mk('', () => {
    S.sound = !S.sound;
    if (!S.sound && music) toggleMusic();
    save();
    settings();
  }, 'setSound');
  sound.innerHTML = `<span>音效</span><i class="setSw center${S.sound ? ' on' : ''}">${S.sound ? '開' : '關'}</i>`;
  const group = (title, items) => {
    const box = document.createElement('div');
    box.className = 'setGroup';
    const b = document.createElement('b');
    b.className = 'center';
    b.textContent = title;
    const icos = document.createElement('div');
    icos.className = 'setIcos';
    for (const it of items) icos.append(linkButton(...it));
    box.append(b, icos);
    return box;
  };
  const foot = document.createElement('div');
  foot.className = 'setFoot';
  foot.append(group('追蹤', LINKS.slice(0, 2)), group('支持貼圖', LINKS.slice(2)));
  const ver = document.createElement('p');
  ver.className = 'setVer center';
  ver.textContent = `目前版本 ${typeof VERSION === 'string' ? VERSION : ''}`;
  body.append(
    ver,
    sound,
    mk('重看片頭', () => { closePanel(); replayStory(); }),
    mk('安裝成 App', () => { closePanel(); showInstall(); }),
    mk('備份進度', () => { closePanel(); backupMenu(); }),
    mk('讀回進度', () => { closePanel(); restoreMenu(); }),
    mk('更新遊戲', () => panel('更新遊戲？', [[updateReady ? '換成新版' : '清掉舊畫面', () => { save(); freshReload(); }]],
      updateReady ? '有新版本了。按下去會換成最新的，進度還在。' : '只清掉這台記住的舊畫面，進度還在。之後打開就是最新的。'), updateReady ? 'hasNew' : ''),
    mk('重新開始', () => panel('確定要重新開始？', [['是，全部清除', () => newGame()]], '目前的進度會消失。'), 'setDanger back'),
    foot,
  );
}
function showUpdating() {
  if ($('updating')) return;
  const cover = document.createElement('div');
  cover.id = 'updating';
  cover.innerHTML = '<div class="installBox"><b class="center">正在更新</b><p class="center">請稍等一下…</p></div>';
  document.body.append(cover);
}
async function freshReload() {
  showUpdating();
  const started = Date.now();
  const wait = (ms, p) => Promise.race([Promise.resolve(p).catch(() => {}), new Promise(r => setTimeout(r, ms))]);
  try {
    if ('serviceWorker' in navigator) {
      const regs = await wait(1200, navigator.serviceWorker.getRegistrations());
      if (Array.isArray(regs)) await wait(1200, Promise.all(regs.map(r => r.unregister())));
    }
    if (window.caches) {
      const keys = await wait(1200, caches.keys());
      if (Array.isArray(keys)) await wait(1200, Promise.all(keys.map(k => caches.delete(k))));
    }
  } catch { /* 清不掉也重新整理 */ }
  const left = 700 - (Date.now() - started);
  if (left > 0) await new Promise(r => setTimeout(r, left));
  const u = new URL(location.href);
  u.searchParams.set('r', String(Date.now()));
  location.replace(u);
}
function backupMenu() {
  makeCode().then(code => { // 先算好，按下去才能馬上複製
    panel('備份進度', [
      ['複製引繼碼', () => copyText(code).then(ok => panel(ok ? '複製完成' : '複製失敗', [['知道了', () => {}]],
        ok ? '貼到備忘錄或傳給自己存起來。要用時到「讀回進度」。' : '這台裝置不讓網頁複製，請改用「存成檔案」。'))],
      ['存成檔案', () => {
        const a = document.createElement('a'), d = new Date();
        a.href = URL.createObjectURL(new Blob([code], { type: 'text/plain' }));
        const pad = n => String(n).padStart(2, '0');
        a.download = `daibai-maru-backup_${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}.txt`;
        document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
        toast('備份檔存好了');
      }],
    ], '進度只存在這台裝置。換手機或刪掉遊戲前，先備份一份。');
  });
}
function restoreMenu() {
  panel('讀回進度', [
    ['貼上引繼碼', () => {
      const typed = () => panel('貼上引繼碼', [['讀取', () => useCode($('code').value)]], '<textarea id="code" placeholder="在這裡長按貼上"></textarea>');
      navigator.clipboard?.readText ? navigator.clipboard.readText().then(t => t.trim() ? useCode(t) : typed(), typed) : typed(); // 能直接貼就不跳鍵盤
    }],
    ['選備份檔案', () => {
      const f = document.createElement('input'); f.type = 'file'; f.accept = '.txt,text/plain';
      f.onchange = () => f.files[0]?.text().then(useCode);
      f.click();
    }],
  ], '用之前備份的引繼碼或檔案，把進度找回來。');
}

// ---------- 裝成 App ----------
let installEvent = null;
addEventListener('beforeinstallprompt', e => { e.preventDefault(); installEvent = e; });
const isApp = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
function installSteps() {
  const ua = navigator.userAgent, ios = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1), android = /Android/.test(ua);
  if (/Line\/|FBAN|FBAV|Instagram|MicroMessenger/.test(ua)) return ['現在是在聊天軟體裡開的', ['按右上角或右下角的選單', `選「用${ios ? ' Safari ' : '瀏覽器'}開啟」`, '開好後再照提示安裝']];
  if (ios) return /CriOS|FxiOS|EdgiOS/.test(ua)
    ? ['iPhone／iPad', ['按網址列旁的「分享」', '選「加入主畫面」', '沒看到的話，改用 Safari 打開']]
    : ['iPhone／iPad 的 Safari', ['按下方的「分享」按鈕', '往下滑，選「加入主畫面」', '按右上角「加入」']];
  if (android) return ['Android 手機', ['按右上角的 ⋮ 選單', '選「安裝應用程式」或「加到主畫面」', '按「安裝」']];
  return /Edg\/|Chrome\//.test(ua)
    ? ['電腦版瀏覽器', ['按網址列右邊的安裝圖示', '或從右上角選單找「安裝」', '按「安裝」']]
    : ['這個瀏覽器', ['改用 Chrome、Edge 或 Safari 打開', '在選單裡找「安裝」或「加入主畫面」']];
}
function showInstall() {
  $('install')?.remove();
  const make = (parent, tag, cls = '', text = '') => { const e = document.createElement(tag); e.className = cls; e.textContent = text; parent.append(e); return e; };
  const cover = make(document.body, 'div'); cover.id = 'install';
  const box = make(cover, 'div', 'installBox');
  make(box, 'b', 'center', '裝成 App 更好玩');
  const note = (text) => make(box, 'p', 'note', text);
  if (isApp()) make(box, 'p', '', '你已經是用 App 版在玩了。');
  else {
    const [where, steps] = installSteps();
    const how = document.createElement('div'); how.className = 'how';
    make(how, 'p', '', where);
    const ol = make(how, 'ol'); for (const s of steps) make(ol, 'li', '', s);
    if (!where.startsWith('iPhone')) { // iPhone／iPad 沒有直接安裝，只能照步驟
      how.hidden = true;
      make(box, 'button', 'center ok', '安裝成 App').onclick = () => {
        sfx.tap();
        if (!installEvent) { how.hidden = false; return; } // 瀏覽器沒給直接安裝，就照步驟做
        installEvent.prompt(); installEvent = null; cover.remove();
      };
    }
    box.append(how);
    note('建議裝成 App 再開始玩。\n用網頁玩，紀錄可能不小心被清掉。');
  }
  note('刪掉遊戲或清除瀏覽資料前，\n請到「設定 → 備份進度」。');
  if (!isApp()) note('iPhone 的 App 和網頁進度是分開的。\n已經玩過的話，先複製引繼碼，\n再到 App 裡貼上。');
  make(box, 'button', 'center', '知道了').onclick = () => { sfx.tap(); cover.remove(); };
}
// 第一次打開才跳一次（演示版要加 &install 才跳）
const INSTALL_SEEN = 'daibai-maru-install-seen';
addEventListener('DOMContentLoaded', () => {
  const ask = new URLSearchParams(location.search).has('install');
  if (!ask && (DEMO || isApp() || localStorage.getItem(INSTALL_SEEN))) return;
  try { localStorage.setItem(INSTALL_SEEN, '1'); } catch {}
  setTimeout(showInstall, 600);
});
