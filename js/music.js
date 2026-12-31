// ---------- 手機音樂播放器＋喇叭的範圍 ----------
// 喇叭的音樂只在客廳聽得到；手機的音樂一直放到按停，或喇叭開始放（那個畫面有自己的音樂）
// 三首都是音樂盒風：主旋律＋分散和弦＋低音。一小節寫「和弦|旋律」，旋律一格一個八分音符，「-」是延長、「.」是休息
const SONGS = [
  { name: '軟綿散步', step: 270, beats: 8, bars: [ // 輕快散步，C 大調
    'C|E5 - G5 - A5 G5 E5 -', 'Am|C5 - E5 - A4 - - .', 'F|F5 - A5 - G5 F5 D5 -', 'G|E5 D5 B4 - G4 - - .',
    'C|E5 - G5 - C6 B5 G5 -', 'Am|A5 - E5 - C5 - - .', 'Dm|D5 - F5 - A5 - F5 D5', 'G|G5 - F5 D5 E5 - - .',
    'F|A5 - - C6 A5 - F5 -', 'G|G5 - - B5 G5 - D5 -', 'Em|E5 G5 B5 - G5 - E5 -', 'Am|A5 - G5 E5 C5 - - .',
    'F|F5 - A5 F5 E5 - D5 -', 'G|D5 - G5 D5 B4 - D5 -', 'C|C5 - E5 G5 E5 - - -', 'C|C5 - - - . . G4 .'] },
  { name: '午後點心', step: 300, beats: 6, bars: [ // 三拍小圓舞，F 大調
    'F|A4 C5 F5 - A5 -', 'Dm|F5 - D5 - A4 -', 'Bb|D5 F5 A#5 - A5 G5', 'C|G5 - - E5 C5 -',
    'F|A5 - F5 - C5 -', 'Dm|D5 E5 F5 - D5 -', 'Gm|G5 - A#5 A5 G5 -', 'C|E5 - G5 - . .',
    'Bb|D6 - C6 A#5 A5 -', 'C|C6 - A#5 A5 G5 -', 'Am|C6 - A5 - E5 -', 'Dm|F5 - A5 - - .',
    'Gm|A#4 D5 G5 - F5 -', 'C|E5 - F5 G5 A#5 -', 'F|A5 - - F5 C5 -', 'F|F5 - - - . .'] },
  { name: '晚安被窩', step: 430, beats: 6, soft: true, bars: [ // 慢慢的搖籃曲，G 大調
    'G|B4 - D5 G5 - -', 'Em|G5 - E5 B4 - -', 'C|C5 - E5 A5 G5 -', 'D|F#5 - - D5 - -',
    'G|B4 - D5 B5 - A5', 'Em|G5 - - E5 - -', 'Am|C5 - E5 A5 - F#5', 'D|G5 - F#5 - - .',
    'C|E5 - G5 C6 - -', 'G|B5 - G5 D5 - -', 'Am|E5 - A5 C6 - B5', 'D|A5 - - F#5 - -',
    'G|D5 - G5 B5 - -', 'C|C6 - A5 E5 - -', 'D|A5 - F#5 D5 - -', 'G|G5 - - - - .'] },
];
const CHORDS = { C: ['C3', 'E4', 'G4'], Am: ['A2', 'C4', 'E4'], F: ['F2', 'A3', 'C4'], G: ['G2', 'B3', 'D4'], Dm: ['D3', 'F4', 'A4'], Em: ['E3', 'G4', 'B4'],
  Bb: ['A#2', 'D4', 'F4'], Gm: ['G2', 'A#3', 'D4'], D: ['D3', 'F#4', 'A4'] };
const noteHz = n => { const m = /^([A-G])(#?)(\d)$/.exec(n); return 440 * 2 ** ((12 * (+m[3] + 1) + 'C D EF G A B'.indexOf(m[1]) + (m[2] ? 1 : 0) - 69) / 12); };
// 把整首歌攤成一格一格要彈的音：[頻率, 幾格長, 音量, 音色]
function songSteps(tune) {
  const out = [];
  for (const bar of tune.bars) {
    const [chord, line] = bar.split('|'), mel = line.split(' '), [root, third, fifth] = CHORDS[chord];
    const arp = tune.beats === 8 ? [null, null, third, null, fifth, null, third, null] : [null, null, third, null, fifth, null];
    mel.forEach((n, k) => {
      const now = [];
      if (n !== '-' && n !== '.') { let len = 1; while (mel[k + len] === '-') len++; now.push([noteHz(n), len + .9, tune.soft ? .045 : .055, 'sine']); }
      if (k === 0) now.push([noteHz(root), tune.beats * .9, .05, 'triangle']);
      if (tune.beats === 8 && k === 4) now.push([noteHz(root) * 1.5, 3, .03, 'triangle']);
      if (arp[k]) now.push([noteHz(arp[k]), 2.2, .018, 'triangle']);
      out.push(now);
    });
  }
  return out;
}
let song = null, songTimer = null, songBus = null;
var speakerRoom = ''; // 從音響點的歌：記住是哪一間，走出去就停

function stopSong() {
  if (!songTimer) return;
  clearInterval(songTimer); songTimer = null; song = null; speakerRoom = ''; fadeSong(); showPlayer();
}
function fadeSong() { // 收掉還在響的尾音
  if (!songBus) return;
  const bus = songBus; songBus = null;
  bus.gain.setTargetAtTime(.0001, audio.currentTime, .12);
  setTimeout(() => bus.disconnect(), 900);
}
function playSong(i) {
  if (!S.sound) return toast('音效是關的，先到「設定」打開');
  if (music) toggleMusic(); // 不要兩首疊在一起
  speakerRoom = '';
  clearInterval(songTimer); fadeSong();
  song = SONGS[i];
  audio = audio || new (window.AudioContext || window.webkitAudioContext)();
  songBus = audio.createGain(); songBus.connect(audio.destination);
  const steps = songSteps(song), sec = song.step / 1000;
  let n = 0, at = audio.currentTime + .08;
  // 提早排好接下來半秒的音，節拍才不會忽快忽慢
  const feed = () => {
    if (at < audio.currentTime) at = audio.currentTime + .05; // 分頁睡著又醒來，不要一口氣補彈
    while (at < audio.currentTime + .5) {
      for (const [hz, len, vol, type] of steps[n++ % steps.length]) softNote(hz, at - audio.currentTime, len * sec, vol, type, 0, songBus);
      at += sec;
    }
  };
  songTimer = setInterval(feed, 120);
  feed();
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

// 點房間裡的音響：跳出和手機一樣的三首歌
function speakerPanel() {
  const here = room();
  const items = SONGS.map((s, i) => [(song === s ? '♪ ' : '') + s.name, () => { playSong(i); if (song) speakerRoom = here; }]);
  items.push(['停止播放', null, song || music ? false : '現在沒有在放歌']);
  items[items.length - 1][1] = () => { if (music) toggleMusic(); stopSong(); };
  panel('音響', items, song ? `正在播：${song.name}` : '想聽哪一首？');
}

const speakerToggle = toggleMusic;
toggleMusic = () => { if (!music) stopSong(); speakerToggle(); }; // 開喇叭：手機的停掉
const musicUi = ui;
ui = () => {
  musicUi();
  if (mode !== 'phone') closeTune();
};
setInterval(() => {
  if (music && (room() !== 'living' || !['home', 'decor', 'dress', 'phone'].includes(mode))) toggleMusic(); // 走出客廳就停
  if (speakerRoom && (room() !== speakerRoom || !['home', 'decor', 'dress', 'phone'].includes(mode))) stopSong();
  if (song && !S.sound) stopSong();
}, 200);
