// 丸丸站著沒事時的小動作：點頭、歪頭看、匍匐前進；睡眠低的時候打瞌睡。圖和步驟：tools/make_part_actions.py
// 大白的零件還沒畫，先只有丸丸。任何別的事開始（走路、被抓、用家具、睡覺）就馬上停。
const MOVE_GAP = [12000, 26000], DOZE_GAP = 9000, CRAWL_SHIFT = 8; // CRAWL_SHIFT：最後一步身體在圖裡往前的格數
let move = null, moveNext = 0;

function canMove(who, now) {
  const a = actor[who];
  return who === 'maru' && mode === 'home' && !S.asleep && !isChubby() && S.chars[who].room === room() && !isAway(who)
    && !a.climb && !a.use && !a.jump && !a.vdir && !a.then && a.target === null && !a.until
    && ['idle', 'hungry', 'sick'].includes(a.act) && !(held && held.who === who) && !pokeMode && !handFx && !duoArt();
}

// 匍匐要有地方爬：不出畫面、不穿家具、不撞到另一隻。回傳方向（-1 左、1 右），沒地方就是 0
function crawlDir(who) {
  const a = actor[who], mate = who === 'maru' ? 'daibai' : 'maru', r = S.chars[who].room, far = MOVES.crawl.at(-1)[2] + CRAWL_SHIFT;
  const near = S.chars[mate].room === r && !isAway(mate) ? actor[mate].x : null;
  const ok = dir => {
    const end = a.x + dir * far;
    return end >= 24 && end <= 104 && clearLane(r, a.depth || 0, a.x, end)
      && (near === null || Math.sign(near - a.x) !== dir || Math.abs(end - near) >= 44);
  };
  const list = [-1, 1].filter(ok);
  return list.length ? list[Math.floor(Math.random() * list.length)] : 0;
}

function playMove(name, who = 'maru', now = performance.now()) {
  const dir = name === 'crawl' ? crawlDir(who) : -1;
  if (!dir) return false;
  move = { name, who, dir, start: now, x0: actor[who].x, room: S.chars[who].room };
  moveSay(name, who);
  return true;
}

function pickMove(who, now) {
  if (talking(who) || convo || pairChat) return false; // 話還沒講完、正在聊天：先不做動作
  if (S.chars[who].sleep < STATUS_LOW) return playMove('doze', who, now);
  const n = Math.random();
  if (n < .2 && playMove('crawl', who, now)) return true;
  return playMove('nod', who, now); // 歪頭看（tilt）待機不播，動畫留著（使用者 2027-01-01）
}

function endMove(now) {
  const gap = S.chars[move.who].sleep < STATUS_LOW ? DOZE_GAP : MOVE_GAP[0] + Math.random() * (MOVE_GAP[1] - MOVE_GAP[0]);
  move = null; moveNext = now + gap;
}


drawActor.around(drawNoMove => (who, now) => {
  if (who !== 'maru') return drawNoMove(who, now);
  const a = actor[who], free = canMove(who, now);
  if (move && (!free || move.room !== S.chars[who].room)) endMove(now);
  if (!move) {
    if (!moveNext) moveNext = now + 6000;
    if (free && now >= moveNext) pickMove(who, now);
    if (!move) return drawNoMove(who, now);
  }
  const strip = img('maru_moves.png');
  if (!strip.complete || !strip.naturalWidth) return drawNoMove(who, now);
  const steps = MOVES[move.name];
  let t = now - move.start, k = 0;
  while (k < steps.length && t >= steps[k][1]) t -= steps[k++][1];
  if (k >= steps.length) {
    if (move.name === 'crawl') a.x = move.x0 + move.dir * (steps.at(-1)[2] + CRAWL_SHIFT);
    endMove(now);
    return drawNoMove(who, now);
  }
  const [cell, , shift, hx, hy] = steps[k], flip = move.name === 'crawl' && move.dir > 0; // 零件畫的是朝左
  a.next = now + 3000; // 做動作時不要開始散步
  nextPairChat = now + 9000; // 也先不要開始聊天
  if (move.name === 'crawl') a.x = move.x0 + move.dir * shift;
  const feet = FLOOR - Math.round(a.depth || 0), top = feet - 58 - popLift, x = Math.round(a.x);
  drawShadow(who, x, feet - 58 + FOOT[who], top + bottomOf(strip, cell * 64, 0));
  // 零件動作：先看這一格頭朝哪、偏左還偏右，配件用換裝飾房該朝向的位置再跟著頭移（使用者 2027-01-01）
  const view = move.name === 'crawl' ? (flip ? 'right' : 'left') : 'front';
  drawSprite(who, 0, x - 32, top, flip, { image: strip, sx: cell * 64, nod: hy, hx: flip ? -hx : hx, view, prone: move.name === 'crawl' });
  if (move.name === 'doze') headBubble(bubbleX(who), FLOOR - 68 - Math.round(a.depth || 0) + (Math.floor(now / 300) % 2), 'ico_st_sleep');
});

// ---------- 台詞跟著正在做的事（使用者 2026-12-31：趴著的時候不要突然說好香） ----------
const talking = who => [saying, selfSay].some(s => s.who === who && Date.now() < s.until);
// 做小動作時說一句跟動作有關的；不一定每次都說
function moveSay(name, who) {
  if (hushed() || acting() || talking(who) || Math.random() > .35) return;
  const text = freshLine(who, [MOVE_LINES[name]]);
  if (!text) return;
  const line = { who, text, until: Date.now() + 2600 };
  if (who === S.active) Object.assign(selfSay, line, { script: false, next: line.until + 6000 });
  else Object.assign(saying, line, { next: line.until + 6000 });
  remember(who, text);
}
// 其他時候：做事中只說那件事的話，沒有合適的就安靜

pickLine.around(anyPick => who => {
  const a = actor[who];
  if (move && move.who === who) return null;
  if (mode !== 'home') return anyPick(who);
  if (a.climb) return null;
  const use = a.target === null && a.use?.kind;
  const list = use === 'seat' ? ACT_LINES.sit : use === 'shelf' ? FURN_LINES.book : use === 'water' ? FURN_LINES.plant
    : use === 'fridge' ? FURN_LINES.fridge : ACT_LINES[a.act] || (a.act === 'sitside' ? ACT_LINES.watch : null);
  if (list) return Math.random() < .7 ? freshLine(who, [list[who]]) : null;
  return ['idle', 'walk', 'hungry', 'sick'].includes(a.act) ? anyPick(who) : null;
});
