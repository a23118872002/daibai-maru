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
  if (taskNotes.length && mode === 'home' && !bankBusy() && $('bank').hidden) { sfx.coin(); const [title, text] = taskNotes.shift(); S.phone ? showNote(title, text, true) : toast(`${title}　${text}`); }
}, 700);

function openTasks() {
  const t = tasks();
  panel('每日任務', []);
  const body = $('panelBody');
  body.className = 'tasks';
  const make = (parent, tag, cls, text = '') => { const e = document.createElement(tag); e.className = cls; e.textContent = text; parent.append(e); return e; };
  for (const x of t.list) {
    const done = taskDone(x), need = TASK_NEED[x.id] || 1, row = make(body, 'div', 'center task' + (done ? ' done' : ''));
    make(row, 'b', '', TASKS[x.id]);
    make(row, 'span', '', done ? '完成囉！' : `${x.n}/${need}　+${TASK_GOLD} G`);
  }
  make(body, 'div', 'center taskSum', t.bonus ? '今天的加碼拿到了～' : `三件全做完再 +${TASK_ALL} G`);
  make(body, 'div', 'center taskSum', `累積 ${t.total} 件　再 ${TASK_MILE - t.total % TASK_MILE} 件送大禮`);
}
