// 復古遊戲風的音效：走過來的腳步聲、說話的嘟嘟聲。跟「設定 → 音效」一起開關
const blip = (freq, delay = 0, dur = .045, vol = .035) => tone(freq, dur, delay, 'square', vol);

// ----- 腳步：只在「走過來」的那一下響「啵、啾、啵、啾」（換房間、上下樓、出門換場景） -----
// 音高快速往上滑的圓圓短音，像小小的彈跳；大白低一點、丸丸高一點
function hop(from, to, delay) {
  if (!S.sound) return;
  tone(from, .001, 0, 'sine', .0001); // 借 tone() 確保音效裝置已經建立
  const o = audio.createOscillator(), g = audio.createGain(), t = audio.currentTime + delay;
  o.type = 'sine';
  o.frequency.setValueAtTime(from, t); o.frequency.exponentialRampToValueAtTime(to, t + .07);
  g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.09, t + .012); g.gain.exponentialRampToValueAtTime(.0001, t + .09);
  o.connect(g).connect(audio.destination); o.start(t); o.stop(t + .1);
}
let lastSteps = 0;
function footsteps() {
  if (performance.now() - lastSteps < 500) return; // 同一次移動只響一輪
  lastSteps = performance.now();
  const base = S.active === 'maru' ? 620 : 470;
  [0, .14, .28, .42].forEach((at, i) => hop(base * (i % 2 ? 1.2 : 1), base * (i % 2 ? 2.1 : 1.6), at));
}
const quietComeIn = comeIn, quietClimb = climb, quietTurn = turn, quietPlace = enterPlace;
comeIn = (...args) => { footsteps(); quietComeIn(...args); };
climb = (...args) => { footsteps(); quietClimb(...args); };
turn = dir => { if (!turning) footsteps(); quietTurn(dir); };
enterPlace = id => { footsteps(); quietPlace(id); };

// ----- 對話：泡泡跳出新的一句話就嘟嘟嘟，每個人音高不同 -----
function talkSound(text, base) {
  const n = Math.min(7, Math.ceil([...text].length / 2));
  for (let i = 0; i < n; i++) blip(base + ((text.charCodeAt(i % text.length) % 5) - 2) * 22, i * .07);
}
const VOICE = { daibai: 420, maru: 560, chick: 1100, clerk: 340 };
const speakers = {
  bubble: () => VOICE[other()], talk: () => VOICE[S.active],
  chickBubble: () => VOICE.chick, say: () => VOICE[S.active], toast: () => VOICE.clerk,
};
for (const [id, pitch] of Object.entries(speakers)) {
  const el = $(id);
  if (!el) continue;
  let last = '';
  new MutationObserver(() => {
    const text = el.hidden ? '' : el.textContent.trim();
    // 提示訊息很多，只有店員招呼和「」裡的台詞才算說話
    const speaks = id !== 'toast' || text.startsWith('「') || (mode === 'shop' && Object.values(SCENES).some(s => s.hello === text));
    if (text && text !== last && speaks) talkSound(text, pitch());
    last = text;
  }).observe(el, { childList: true, characterData: true, subtree: true, attributes: true, attributeFilter: ['hidden'] });
}
// 瀏覽器要等你點過畫面才准出聲
addEventListener('pointerdown', () => { if (audio && audio.state === 'suspended') audio.resume(); });
