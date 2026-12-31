// ---------- 每日任務：一天三件，做完給金幣；三件全做完再加碼；累積每 10 件送大禮 ----------
const TASKS = {
  feed: '餵一次飯', bath: '洗一次澡', poke: '戳戳臉三下', toy: '玩一次玩具',
  work: '完成一件打工', out: '出門走一走', furn: '玩家具三次', chick: '跟小雞說說話',
};
const TASK_NEED = { poke: 3, furn: 3 };
const TASK_GOLD = 20, TASK_ALL = 50, TASK_MILE = 10, TASK_GIFT = 150;
const taskNotes = []; // 等沒在忙的時候才跳通知

function tasks() {
  const day = new Date().toDateString(), t = (S.tasks = S.tasks || { total: 0 });
  if (t.day !== day) {
    const pool = Object.keys(TASKS).filter(k => k !== 'chick' || farm().chicks.length);
    let seed = [...day].reduce((n, c) => n * 31 + c.charCodeAt(0) >>> 0, 7); // 同一天抽到的一樣
    const list = [];
    while (list.length < 3) { seed = seed * 1103515245 + 12345 >>> 0; list.push({ id: pool.splice((seed >>> 16) % pool.length, 1)[0], n: 0 }); }
    Object.assign(t, { day, list, bonus: false });
  }
  return t;
}
const taskDone = x => x.n >= (TASK_NEED[x.id] || 1);
function taskDid(id) {
  if (!S.phone) return; // 有手機才有每日任務
  const t = tasks(), x = t.list.find(i => i.id === id);
  if (!x || taskDone(x)) return;
  x.n++;
  if (taskDone(x)) {
    let gold = TASK_GOLD;
    t.total++;
    taskNotes.push(['任務完成', `${TASKS[id]} +${TASK_GOLD} G`]);
    if (!t.bonus && t.list.every(taskDone)) { t.bonus = true; gold += TASK_ALL; taskNotes.push(['今天全部完成', `加碼 +${TASK_ALL} G`]); }
    if (t.total % TASK_MILE === 0) { gold += TASK_GIFT; S.items.snack++; taskNotes.push([`累積 ${t.total} 件`, `+${TASK_GIFT} G 和點心`]); }
    S.gold += gold; ui();
  }
  save();
}

// 各種動作做成功時記一筆
const taskFeed = feed;
feed = food => { const had = S.items[food]; taskFeed(food); if (S.items[food] < had) taskDid('feed'); };
const taskBath = bath;
bath = () => { const ok = room() === 'bath'; taskBath(); if (ok) taskDid('bath'); };
const taskPoke = poke;
poke = who => { taskPoke(who); taskDid('poke'); };
const taskToy = playToy;
playToy = id => { taskToy(id); taskDid('toy'); };
const taskJob = jobEnd;
jobEnd = (pay, extra) => { taskJob(pay, extra); if (pay) taskDid('work'); };
const taskFurn = furnSay;
furnSay = it => { taskFurn(it); taskDid('furn'); };
const taskChick = talkTo;
talkTo = i => { taskChick(i); taskDid('chick'); };

setInterval(() => {
  if ((mode === 'shop' || mode === 'out') && ($('intro')?.hidden ?? true)) taskDid('out');
  if (taskNotes.length && mode === 'home' && !bankBusy() && $('bank').hidden) { sfx.coin(); const [title, text] = taskNotes.shift(); showNote(title, text, true); }
}, 700);

// 畫面：冰箱門上貼三張便條，下面是集章卡（圖：tools/draw_tasks.py）
const TASK_ICON = { feed: 'ico_bento', bath: 'ico_st_clean', poke: 'ico_st_mood', toy: 'ico_bear', work: 'ico_box', out: 'ico_home', furn: 'ico_sofa', chick: 'ico_chick' };
function openTasks() {
  const t = tasks();
  panel('每日任務', []);
  const body = $('panelBody');
  body.className = 'tasks';
  const make = (parent, tag, cls, text = '') => { const e = document.createElement(tag); e.className = cls; e.textContent = text; parent.append(e); return e; };
  const art = (e, name) => { e.style.backgroundImage = `url(${assetUrl(name + '.png')})`; return e; };
  t.list.forEach((x, i) => {
    const done = taskDone(x), need = TASK_NEED[x.id] || 1, row = art(make(body, 'div', 'task' + (done ? ' done' : '')), 'task_note' + i);
    const pic = make(make(row, 'span', 'center pic'), 'img', '');
    pic.onload = () => { pic.style.width = `calc(${pic.naturalWidth} * var(--u))`; };
    pic.src = assetUrl(TASK_ICON[x.id] + '.png');
    make(row, 'b', 'center', TASKS[x.id] + (need > 1 && !done ? ` ${x.n}/${need}` : ''));
    const end = make(row, 'span', 'center end', done ? '完成' : `+${TASK_GOLD}G`);
    if (done) art(end, 'task_seal');
  });
  make(body, 'div', 'center taskSum', t.bonus ? '今天的加碼拿到了～' : `三件全做完再 +${TASK_ALL} G`);
  const card = art(make(body, 'div', 'taskCard'), 'task_card'), got = t.total % TASK_MILE;
  make(card, 'div', 'center', `集滿 ${TASK_MILE} 章送 ${TASK_GIFT} G`);
  const row = make(card, 'div', 'center slots');
  for (let i = 0; i < TASK_MILE; i++) art(make(row, 'i', ''), i < got ? 'task_mark' : i === TASK_MILE - 1 ? 'task_gift' : 'task_slot');
}
