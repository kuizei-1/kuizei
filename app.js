// ===== 数据存储 =====
const STORE_KEY = 'reminderAppData';
function empty(){ return { reminders:[], habits:[], birthdays:[] }; }
function loadData(){
  try { return JSON.parse(localStorage.getItem(STORE_KEY)) || empty(); }
  catch(e){ return empty(); }
}
let data = loadData();
function saveData(){ localStorage.setItem(STORE_KEY, JSON.stringify(data)); }

const $ = id => document.getElementById(id);
const todayStr = () => new Date().toISOString().slice(0,10);
function esc(s){ return String(s).replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c])); }

// ===== 今日农历 =====
function renderTodayLunar(){
  const el = $('todayLunar');
  if (typeof Lunar === 'undefined'){
    el.textContent = new Date().toLocaleDateString('zh-CN');
    return;
  }
  const lunar = Lunar.fromDate(new Date());
  el.textContent = `农历 ${lunar.getMonthInChinese()}月${lunar.getDayInChinese()} · ${lunar.getYearShengXiao()}年`;
}

// ===== 今日提醒 =====
function renderReminders(){
  const ul = $('reminderList'); ul.innerHTML = '';
  data.reminders.forEach(r => {
    const li = document.createElement('li'); li.className = 'item' + (r.done ? ' done' : '');
    const left = document.createElement('div'); left.className = 'left';
    left.innerHTML = `<span class="text">${esc(r.text)}</span>` + (r.time ? `<span class="time">⏰ ${r.time}</span>` : '');
    const btnDone = document.createElement('button');
    btnDone.textContent = r.done ? '↩' : '✓';
    btnDone.onclick = () => { r.done = !r.done; saveData(); renderReminders(); };
    const btnDel = document.createElement('button'); btnDel.textContent = '🗑';
    btnDel.onclick = () => { data.reminders = data.reminders.filter(x => x.id !== r.id); saveData(); renderReminders(); };
    const right = document.createElement('div'); right.className = 'right'; right.append(btnDone, btnDel);
    li.append(left, right); ul.append(li);
  });
}
$('reminderForm').onsubmit = e => {
  e.preventDefault();
  data.reminders.push({ id: Date.now(), text: $('reminderText').value, time: $('reminderTime').value, done: false });
  saveData(); renderReminders(); e.target.reset();
};

// ===== 习惯打卡 =====
function streak(records){
  let n = 0; const d = new Date();
  while (records[d.toISOString().slice(0,10)]){
    n++; d.setDate(d.getDate() - 1);
  }
  return n;
}
function renderHabits(){
  const ul = $('habitList'); ul.innerHTML = '';
  data.habits.forEach(h => {
    const today = todayStr();
    const done = !!h.records[today];
    const li = document.createElement('li'); li.className = 'item';
    const left = document.createElement('div'); left.className = 'left';
    left.innerHTML = `<span class="text">${esc(h.name)}</span><span class="time">🔥 连续 ${streak(h.records)} 天</span>`;
    const btnCheck = document.createElement('button');
    btnCheck.textContent = done ? '✅' : '◯';
    btnCheck.onclick = () => { if (done) delete h.records[today]; else h.records[today] = true; saveData(); renderHabits(); };
    const btnDel = document.createElement('button'); btnDel.textContent = '🗑';
    btnDel.onclick = () => { data.habits = data.habits.filter(x => x.id !== h.id); saveData(); renderHabits(); };
    const right = document.createElement('div'); right.className = 'right'; right.append(btnCheck, btnDel);
    li.append(left, right); ul.append(li);
  });
}
$('habitForm').onsubmit = e => {
  e.preventDefault();
  data.habits.push({ id: Date.now(), name: $('habitName').value, records: {} });
  saveData(); renderHabits(); e.target.reset();
};

// ===== 生日 & 农历 =====
function nextBirthday(month, day){
  const now = new Date();
  const y = now.getFullYear();
  let next = new Date(y, month - 1, day);
  const today = new Date(y, now.getMonth(), now.getDate());
  if (next < today) next = new Date(y + 1, month - 1, day);
  const diff = Math.round((next - today) / 86400000);
  return { diff };
}
function renderBirthdays(){
  const ul = $('birthdayList'); ul.innerHTML = '';
  data.birthdays.forEach(b => {
    const [y, m, d] = b.date.split('-').map(Number);
    const nb = nextBirthday(m, d);
    let lunarInfo = '';
    if (typeof Lunar !== 'undefined'){
      const L = Lunar.fromYmd(y, m, d);
      lunarInfo = ` · 农历${L.getMonthInChinese()}月${L.getDayInChinese()} · ${L.getYearShengXiao()}`;
    }
    const li = document.createElement('li'); li.className = 'item';
    const left = document.createElement('div'); left.className = 'left';
    left.innerHTML = `<span class="text">${esc(b.name)}</span><span class="time">${nb.diff === 0 ? '🎉 就是今天!' : nb.diff + ' 天后'}${lunarInfo}</span>`;
    const btnDel = document.createElement('button'); btnDel.textContent = '🗑';
    btnDel.onclick = () => { data.birthdays = data.birthdays.filter(x => x.id !== b.id); saveData(); renderBirthdays(); };
    const right = document.createElement('div'); right.className = 'right'; right.append(btnDel);
    li.append(left, right); ul.append(li);
  });
}
$('birthdayForm').onsubmit = e => {
  e.preventDefault();
  data.birthdays.push({ id: Date.now(), name: $('birthdayName').value, date: $('birthdayDate').value });
  saveData(); renderBirthdays(); e.target.reset();
};

// ===== 导出 / 导入 =====
$('exportBtn').onclick = () => {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'reminder-backup-' + todayStr() + '.json';
  a.click();
};
$('importBtn').onclick = () => $('importFile').click();
$('importFile').onchange = e => {
  const f = e.target.files[0]; if (!f) return;
  const reader = new FileReader();
  reader.onload = () => {
    try {
      const imp = JSON.parse(reader.result);
      data = { reminders: imp.reminders || [], habits: imp.habits || [], birthdays: imp.birthdays || [] };
      saveData(); renderAll(); alert('导入成功！');
    } catch(err){ alert('文件格式不对'); }
  };
  reader.readAsText(f);
};

// ===== 通知 =====
$('notifyBtn').onclick = async () => {
  if (!('Notification' in window)){ alert('此浏览器不支持通知'); return; }
  const p = await Notification.requestPermission();
  alert(p === 'granted' ? '已开启，到点会弹通知' : '未授权，通知不会弹');
};
setInterval(() => {
  if (Notification.permission !== 'granted') return;
  const now = new Date();
  const hhmm = `${String(now.getHours()).padStart(2,'0')}:${String(now.getMinutes()).padStart(2,'0')}`;
  data.reminders.forEach(r => {
    if (r.time === hhmm && !r.notifiedToday){
      new Notification('⏰ 提醒', { body: r.text });
      r.notifiedToday = true; saveData();
    }
  });
}, 60000);

// ===== 启动 =====
function renderAll(){ renderTodayLunar(); renderReminders(); renderHabits(); renderBirthdays(); }
renderAll();
if ('serviceWorker' in navigator){
  window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
}
