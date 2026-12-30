// ---------- 手機音樂播放器＋喇叭的範圍 ----------
// 喇叭的音樂只在客廳聽得到；手機的音樂一直放到按停，或喇叭開始放（那個畫面有自己的音樂）
const SONGS = [
  { name: '軟綿散步', step: 280, notes: [523, 587, 659, 784, 659, 587, 523, 0, 440, 523, 587, 659, 587, 523, 587, 0] },
  { name: '午後點心', step: 340, notes: [659, 0, 784, 880, 784, 0, 659, 523, 587, 0, 698, 784, 698, 0, 587, 0] },
  { name: '晚安被窩', step: 460, notes: [392, 523, 494, 440, 392, 330, 349, 392, 440, 392, 349, 330, 294, 330, 262, 0] },
];
let song = null, songTimer = null;

function stopSong() {
  if (!songTimer) return;
  clearInterval(songTimer); songTimer = null; song = null; showPlayer();
}
function playSong(i) {
  if (!S.sound) return toast('音效是關的，先到「設定」打開');
  if (music) toggleMusic(); // 不要兩首疊在一起
  clearInterval(songTimer);
  song = SONGS[i];
  let n = 0;
  songTimer = setInterval(() => { const f = song.notes[n++ % song.notes.length]; if (f) tone(f, song.step / 1000 * .9, 0, 'triangle', .06); }, song.step);
  showPlayer();
}
function paintTune() {
  const box = $('phoneTune');
  if (!box) return;
  $('tuneNow').textContent = song ? `正在播：${song.name}` : '請選擇';
  $('tuneDisc').classList.toggle('on', !!song);
  $('tuneStop').classList.toggle('off', !song);
  const list = $('tuneList');
  list.innerHTML = '';
  SONGS.forEach((s, i) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = s.name;
    b.classList.toggle('on', song === s);
    b.onclick = () => { sfx.tap(); playSong(i); };
    list.append(b);
  });
}
let playerTimer = 0;
function showPlayer() {
  const bar = $('player');
  clearTimeout(playerTimer);
  bar.querySelector('.eq').classList.toggle('on', !!song);
  if (song) $('songName').textContent = song.name;
  if (song) {
    bar.hidden = false;
    bar.classList.add('tuck');
    $('app').classList.add('playing');
    requestAnimationFrame(() => requestAnimationFrame(() => bar.classList.remove('tuck')));
  } else {
    bar.classList.add('tuck');
    $('app').classList.remove('playing');
    playerTimer = setTimeout(() => { if (!song) { bar.hidden = true; bar.classList.remove('tuck'); } }, 460);
  }
  if ($('phoneTune') && !$('phoneTune').hidden) paintTune();
  if (typeof showRide === 'function') showRide();
  if (typeof fitPixels === 'function') fitPixels();
}
function closeTune() {
  $('phoneTune').hidden = true;
  $('apps').hidden = false;
}
function openPlayer() {
  $('apps').hidden = true;
  $('phoneTune').hidden = false;
  paintTune();
}
$('songStop').onclick = () => { sfx.tap(); stopSong(); };
$('tuneStop').onclick = () => { sfx.tap(); if (song) stopSong(); };

const phoneBack = $('pBack').onclick;
$('pBack').onclick = e => {
  if (!$('phoneTune').hidden) { sfx.tap(); closeTune(); return; }
  phoneBack.call($('pBack'), e);
};

const speakerToggle = toggleMusic;
toggleMusic = () => { if (!music) stopSong(); speakerToggle(); }; // 開喇叭：手機的停掉
const musicUi = ui;
ui = () => {
  musicUi();
  if (mode !== 'phone') closeTune();
};
setInterval(() => {
  if (music && (room() !== 'living' || !['home', 'decor', 'dress', 'phone'].includes(mode))) toggleMusic(); // 走出客廳就停
  if (song && !S.sound) stopSong();
}, 200);
