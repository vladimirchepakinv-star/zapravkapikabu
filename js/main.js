'use strict';
// Экран, камера, управление, отрисовка, интерфейс, звук, реклама и сохранения.

const $ = id => document.getElementById(id);
const glc = $('gl'), ov = $('ov'), oc = ov.getContext('2d');
let R, worldMesh = null, worldLoc = -1, W = 1, H = 1, DPR = 1, started = false, booted = false, t = 0, card = null, NY = false;
const buildAnim = {};
const cam = { x: 0, z: -2, panT: 0, panX: 0, panZ: 0 };
const quality = { dpr: 1.5, slow: 0 };
function showBootError(title, err) {
  const detail = err && (err.stack || err.message) ? (err.stack || err.message) : String(err || 'неизвестная ошибка');
  console.error('[AZS boot]', title, err);
  const el = $('load');
  if (el) { el.classList.remove('off'); el.innerHTML = `${title}<small>${String(detail).replace(/[&<>]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;'}[c])).slice(0, 900)}</small>`; }
}

function layout() {
  DPR = Math.max(1, Math.min(window.devicePixelRatio || 1, quality.dpr));
  W = innerWidth; H = innerHeight;
  glc.width = Math.round(W * DPR); glc.height = Math.round(H * DPR);
  ov.width = Math.round(W * DPR); ov.height = Math.round(H * DPR);
  if (R) { R.cssW = W; R.cssH = H; }
}
addEventListener('resize', layout);
glc.addEventListener('webglcontextlost', e => {
  e.preventDefault();
  const el = $('load'); if (el) { el.classList.remove('off'); el.innerHTML = 'Графика перезапускается<small>Браузер временно остановил WebGL. Перезагрузите страницу.</small>'; }
});

/* ================= управление ================= */
const keys = {};
addEventListener('keydown', e => { if (e.target && e.target.tagName === 'INPUT') { if (e.code === 'Enter' && window.onNameEnter) window.onNameEnter(); return; } keys[e.code] = true; if (e.code.startsWith('Arrow') || e.code === 'Space') e.preventDefault(); Snd.resume(); });
addEventListener('keyup', e => { keys[e.code] = false; });
const joy = { on: false, id: null, x0: 0, y0: 0, x: 0, y: 0 };
ov.style.pointerEvents = 'none';
glc.addEventListener('pointerdown', e => {
  Snd.resume();
  if (!started || card) return;
  joy.on = true; joy.id = e.pointerId; joy.x0 = joy.x = e.clientX; joy.y0 = joy.y = e.clientY;
  try { glc.setPointerCapture(e.pointerId); } catch (err) { }
});
glc.addEventListener('pointermove', e => { if (joy.on && e.pointerId === joy.id) { joy.x = e.clientX; joy.y = e.clientY; } });
const joyEnd = e => { if (e.pointerId === joy.id) { joy.on = false; joy.id = null; } };
glc.addEventListener('pointerup', joyEnd); glc.addEventListener('pointercancel', joyEnd);
function input() {
  let x = 0, z = 0;
  if (keys.KeyA || keys.ArrowLeft) x -= 1; if (keys.KeyD || keys.ArrowRight) x += 1;
  if (keys.KeyW || keys.ArrowUp) z -= 1; if (keys.KeyS || keys.ArrowDown) z += 1;
  if (joy.on) {
    const dx = joy.x - joy.x0, dy = joy.y - joy.y0, d = Math.hypot(dx, dy), R0 = 56;
    if (d > 6) { const k = Math.min(1, d / R0); x = dx / d * k; z = dy / d * k; }
    if (d > R0) { joy.x0 += dx / d * (d - R0); joy.y0 += dy / d * (d - R0); }
  }
  const m = Math.hypot(x, z); if (m > 1) { x /= m; z /= m; }
  return [x, z];
}

/* ================= интерфейс ================= */
const toastQ = []; let toastBusy = false;
function toast(s) { toastQ.push(s); if (toastQ.length > 3) toastQ.shift(); if (!toastBusy) nextToast(); }
function nextToast() { const el = $('toast'), s = toastQ.shift(); if (!s) { toastBusy = false; return; } toastBusy = true; el.textContent = s; el.classList.add('on'); setTimeout(() => { el.classList.remove('on'); setTimeout(nextToast, 220); }, 1900); }
function paintToggles() { }
const buzz = ms => { try { if (navigator.vibrate && Game.s.sound) navigator.vibrate(ms); } catch (e) { } };
$('b-play').onclick = () => {
  Snd.resume(); Snd.startMusic(); Snd.setMusic(Game.s.music);
  $('title').classList.add('off'); document.body.classList.remove('intro'); started = true;
  Platform.started();
  Analytics.start();
  if (Game.s.name) checkDay(); else { toast('🚗 Машины уже едут — постройте магазин, чтобы открыть заправку!'); }
};
$('b-set').onclick = () => { Snd.resume(); openSettings(); };
$('b-staff').onclick = () => { Snd.resume(); openStaff(); };
// лифт отеля: выбор этажа
let liftOpen = false;
function checkLift() {
  const G = Game, P = G.player;
  if (!started || G.floors() < 2) return;
  const d = dist(P.x, P.z, ...ELEV.zone);
  if (d > 1.3) { liftOpen = false; return; }
  if (liftOpen || card || d > 0.8 || P.moving) return;
  liftOpen = true;
  const btns = Array.from({ length: G.floors() }, (_, f) => { const dirty = G.rooms().filter(r => r.floor === f && G.s.hotel[r.i]).length; return `<button class="btn ${f === (P.floor || 0) ? 'ad' : ''}" data-fl="${f}" style="margin:4px">${f + 1} этаж${dirty ? ' · 🛏️' + dirty : ''}</button>`; }).join('');
  showCard(`<h2>🛗 Лифт</h2><p>Сейчас вы на ${(P.floor || 0) + 1} этаже. Куда поедем?</p><div>${btns}</div>`, null, null, null, 'Остаться');
  document.querySelectorAll('[data-fl]').forEach(b => b.onclick = () => { P.floor = +b.dataset.fl; closeCard(); Snd.tick && Snd.tick(880); toast('🏨 ' + (P.floor + 1) + ' этаж'); });
}
$('b-pass').onclick = () => { Snd.resume(); openPass('pass'); };
// путевой лист месяца и достижения
function openPass(tab) {
  const G = Game, s = G.s;
  const tabs = `<div class="tabs pt"><button data-t="pass" class="${tab === 'pass' ? 'on' : ''}">🗺️ Путевой лист</button><button data-t="ach" class="${tab === 'ach' ? 'on' : ''}">🏅 Достижения${G.achReady() ? ' (' + G.achReady() + ')' : ''}</button></div>`;
  let body = '', okLabel = 'Закрыть', onOk = null;
  if (tab === 'pass') {
    const ps = G.passState();
    const tiles = Array.from({ length: PASS_N }, (_, i) => { const r = PASS_REW(i); return `<div class="${i < ps.got ? 'got' : i < ps.step ? 'ready' : 'lock'}" title="${r.name}">${r.ico}<b>${i + 1}</b></div>`; }).join('');
    body = `<h2>Путевой лист: ${ps.month}</h2><p>Заправляйте машины и обслуживайте покупателей — каждый гость даёт очко, задание дня даёт 15. Награды обновляются 1-го числа.</p>
      <div class="ptop"><span>Шаг ${Math.min(ps.step + 1, PASS_N)} из ${PASS_N}</span><span>до конца месяца ${ps.daysLeft} дн.</span></div>
      <div class="pbar"><i style="width:${ps.step >= PASS_N ? 100 : Math.round(ps.pts / ps.need * 100)}%"></i></div>
      ${ps.step < PASS_N ? `<p style="margin-top:-6px">До следующей награды: ${ps.need - ps.pts} очк. — ${PASS_REW(ps.step).name}</p>` : '<p>Месяц пройден полностью! 🏆</p>'}
      <div class="pgrid">${tiles}</div>`;
    if (ps.ready > 0) { okLabel = `Забрать награды (${ps.ready})`; onOk = () => { const got = []; let r; while ((r = G.claimPass())) got.push(r.ico + ' ' + (r.m ? fmtShort(G.passMoney(r)) : r.name)); toast('🗺️ ' + got.slice(0, 3).join(' · ') + (got.length > 3 ? ' …' : '')); Snd.buy(); persist(true); }; }
  } else {
    const rows = G.achList().map(x => `<div class="up ${x.done || x.got ? '' : 'lock'}"><div class="ic">${x.a.ico}</div><div class="tx"><b>${x.a.name}</b>${x.a.text}${x.got ? '' : `<div class="abar"><i style="width:${Math.round(x.v / x.a.goal * 100)}%"></i></div>`}</div>${x.got ? '<span class="ok">✓ +2%</span>' : x.done ? `<button data-a="${x.a.id}">+${fmtShort(G.achReward(x.a))}</button>` : `<span class="ok" style="color:#8a969c">${fmtShort(x.v)}/${fmtShort(x.a.goal)}</span>`}</div>`).join('');
    body = `<h2>Достижения</h2><p>Каждое полученное достижение навсегда добавляет +2% к доходу. Сейчас: +${Object.keys(s.ach).length * 2}%</p><div class="staff">${rows}</div>`;
  }
  showCard(tabs + body, onOk, null, null, okLabel);
  document.querySelectorAll('[data-t]').forEach(b => b.onclick = () => openPass(b.dataset.t));
  document.querySelectorAll('[data-a]').forEach(b => b.onclick = () => { const v = G.claimAch(b.dataset.a); if (v) { toast('🏅 +' + fmt(v)); Snd.buy(); persist(true); openPass('ach'); } });
}
// меню персонала: нанять можно, как только готово рабочее место
function openStaff() {
  const G = Game, s = G.s;
  const rows = STAFF.map(st => {
    const hired = !!s.built[st.id], open = !!s.built[st.need], c = G.staffCost(st);
    const right = hired ? '<span class="ok">✓ Работает</span>' : open ? `<button data-h="${st.id}" ${s.money < c ? 'disabled' : ''}>Нанять ${fmtShort(c)}</button>` : '<span class="ok" style="color:#8a969c">🔒</span>';
    return `<div class="up ${open || hired ? '' : 'lock'}"><div class="ic">${st.ico}</div><div class="tx"><b>${st.name}</b>${open || hired ? st.text : 'Нужно построить: ' + st.needName}</div>${right}</div>`;
  }).join('');
  showCard(`<h2>Персонал</h2><p>Сотрудники работают сами — даже пока вас нет в игре.</p><div class="staff">${rows}</div>`, null, null, null, 'Закрыть');
  document.querySelectorAll('[data-h]').forEach(b => b.onclick = () => { if (G.hireStaff(b.dataset.h)) { Snd.buy(); persist(true); openStaff(); } });
}
$('b-wheel').onclick = () => { Snd.resume(); openWheel(); };
$('b-col').onclick = () => { Snd.resume(); openCollection(); };
$('loc').style.pointerEvents = 'auto'; $('loc').onclick = () => askName(false);
function locText() { const th = Game.theme(), s = Game.s; return (s.name ? '«' + s.name + '» · ' : '') + 'Постоянная заправка · ' + th.name + ' · цикл ' + ((s.prestige || 0) + 1); }

// название заправки
function askName(first, then) {
  const cur = Game.s.name || '';
  const html = `<h2>${first ? 'Ваша заправка' : 'Новое название'}</h2><p>${first ? 'Как назовёте свою заправку? Это название увидят другие игроки в рейтинге.' : 'Название видно в рейтинге игроков.'}</p>
    <input class="name" id="nm" maxlength="20" placeholder="Например, Полный бак" value="${cur.replace(/"/g, '&quot;')}" autocomplete="off"><div class="err" id="nm-err"></div>
    <div class="row" style="margin-bottom:10px"><button class="btn ghost" id="nm-rnd">🎲 Придумать</button></div>`;
  showCard(html, null, null, null, 'Готово');
  const inp = $('nm'), ok = $('c-ok');
  setTimeout(() => { try { inp.focus(); } catch (e) { } }, 50);
  $('nm-rnd').onclick = () => { inp.value = pick(NAME_IDEAS); $('nm-err').textContent = ''; };
  const submit = () => {
    const r = checkStationName(inp.value);
    if (r.err) { $('nm-err').textContent = r.err; Snd.tick(300); return; }
    Game.s.name = r.name; window.onNameEnter = null; closeCard(); persist(true); Analytics.event('station_named', { name: r.name, first: !!first });
    $('loc').textContent = locText(); Online.submit(onlineId(), Platform.name || '', Game.s.name, Game.s.total, true);
    if (first) toast('Добро пожаловать на «' + r.name + '»!');
    then && then();
  };
  ok.onclick = submit; window.onNameEnter = submit;
}
function onlineId() { return Game.s.uid; }
// настройки
function openSettings() {
  const s = Game.s;
  const html = `<h2>Настройки</h2><div class="list">
    <div class="qi"><div class="tx">🔊 Звуки и вибрация</div><button id="st-snd">${s.sound ? 'Вкл' : 'Выкл'}</button></div>
    <div class="qi"><div class="tx">♫ Музыка</div><button id="st-mus">${s.music ? 'Вкл' : 'Выкл'}</button></div>
    <div class="qi"><div class="tx">⛽ Название: «${esc(s.name || '—')}»</div><button id="st-name">Изменить</button></div>
    ${Platform.sdk ? (Platform.authorized() ? '<div class="qi"><div class="tx">☁️ Прогресс сохраняется в аккаунте Пикабу</div></div>' : '<div class="qi"><div class="tx">☁️ Войдите, чтобы прогресс сохранялся на всех устройствах</div><button id="st-login">Войти</button></div>') : ''}</div>`;
  showCard(html, null, null, null, 'Закрыть');
  $('st-snd').onclick = () => { s.sound = !s.sound; Snd.setOn(s.sound); persist(false); openSettings(); };
  $('st-mus').onclick = () => { s.music = !s.music; Snd.setMusic(s.music); persist(false); openSettings(); };
  $('st-name').onclick = () => askName(false);
  if ($('st-login')) $('st-login').onclick = async () => { closeCard(); await Platform.login(); };
}
// коллекция машин
function openCollection() {
  const s = Game.s, n = COLLECTION.filter(c => s.col[c.k]).length;
  const html = `<h2>Коллекция машин</h2><p>Заправьте каждую машину хотя бы раз. За новую — награда, за редкую — большая.</p><p><b>${n} из ${COLLECTION.length}</b></p>
    <div class="col">${COLLECTION.map(c => `<div class="${s.col[c.k] ? '' : 'no'} ${c.rare ? 'r' + c.rare : ''}"><i>${s.col[c.k] ? c.ico : '❓'}</i>${s.col[c.k] ? c.n : (c.rare ? 'Редкая' : '???')}</div>`).join('')}</div>`;
  showCard(html, null, null, null, 'Закрыть');
  s.seenCol = n;
}
// колесо удачи
let wheelBusy = false;
function drawWheel(cv, ang) {
  const c = cv.getContext('2d'), W = cv.width, r = W / 2 - 8, n = WHEEL.length;
  c.clearRect(0, 0, W, W); c.save(); c.translate(W / 2, W / 2);
  c.fillStyle = '#2e2420'; c.beginPath(); c.arc(0, 0, r + 6, 0, 7); c.fill();
  for (let i = 0; i < n; i++) {
    const a0 = ang + i / n * Math.PI * 2 - Math.PI / 2 - Math.PI / n, a1 = a0 + Math.PI * 2 / n;
    c.fillStyle = WHEEL[i].c; c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, r, a0, a1); c.closePath(); c.fill();
    c.strokeStyle = 'rgba(255,255,255,.6)'; c.lineWidth = 2; c.stroke();
    const mid = (a0 + a1) / 2, left = Math.cos(mid) < 0;
    c.save(); c.rotate(left ? mid + Math.PI : mid); c.fillStyle = '#fff'; c.font = '900 ' + Math.round(W / 22) + 'px Game,sans-serif'; c.textAlign = left ? 'left' : 'right'; c.textBaseline = 'middle'; c.fillText(WHEEL[i].n, left ? -(r - 10) : r - 10, 0); c.restore();
  }
  c.fillStyle = '#fff'; c.beginPath(); c.arc(0, 0, W / 12, 0, 7); c.fill();
  c.restore();
  c.fillStyle = '#ffcc3a'; c.strokeStyle = '#2e2420'; c.lineWidth = 3; c.beginPath(); c.moveTo(W / 2 - 14, 2); c.lineTo(W / 2 + 14, 2); c.lineTo(W / 2, 30); c.closePath(); c.fill(); c.stroke();
}
function openWheel() {
  const G = Game, s = G.s, free = G.canSpin(), day = dayKey(Platform.now());
  if (s.wheel.day !== day) { s.wheel.day = day; s.wheel.ads = 0; }
  const left = G.freeSpinIn(), hh = Math.floor(left / 3600e3), mm = Math.ceil(left / 60e3) % 60;
  const adOk = Platform.rewardSupported() && s.wheel.ads < 5;
  const html = `<h2>Колесо удачи</h2><canvas id="wheel" width="600" height="600"></canvas>
    <p id="wh-res">${free ? (s.wheel.extra > 0 ? 'Бесплатных вращений: ' + Math.max(1, s.wheel.extra) : 'Бесплатное вращение готово!') : 'Следующее бесплатное через ' + (hh ? hh + ' ч ' : '') + mm + ' мин'}</p>`;
  showCard(html, null, !free && adOk ? '▶ Крутить за рекламу' : null, async () => { s.wheel.ads++; s.wheel.extra++; openWheel(); doSpin(); }, free ? '🎡 Крутить' : 'Закрыть');
  const cv = $('wheel'); drawWheel(cv, s.wheel.ang || 0);
  if (free) $('c-ok').onclick = () => doSpin();
}
function doSpin() {
  if (wheelBusy || !Game.canSpin()) return;
  wheelBusy = true; Snd.resume();
  const G = Game, s = G.s, i = G.spin(), n = WHEEL.length, cv = $('wheel');
  const ok = $('c-ok'), ad = $('c-ad'); if (ok) ok.disabled = true; if (ad) ad.remove();
  const a0 = s.wheel.ang || 0, target = -i / n * Math.PI * 2, turns = Math.PI * 2 * 5;
  const TAU = Math.PI * 2, a1 = a0 + turns + (((target - a0) % TAU) + TAU) % TAU;
  const t0 = performance.now(), dur = 3600; let lastTick = 0;
  const step = now => {
    const k = Math.min(1, (now - t0) / dur), e = 1 - Math.pow(1 - k, 3), a = a0 + (a1 - a0) * e;
    if (cv && cv.isConnected) drawWheel(cv, a);
    const seg = Math.floor((a + Math.PI / n) / (Math.PI * 2 / n)); if (seg !== lastTick) { lastTick = seg; Snd.tick(700 + (seg % 3) * 120); }
    if (k < 1) return requestAnimationFrame(step);
    s.wheel.ang = a1 % (Math.PI * 2);
    const prize = G.wheelPrize(i); wheelBusy = false; persist(true); Snd.buy(); buzz(40);
    if ($('wh-res')) $('wh-res').innerHTML = '<b style="font-size:22px;color:#2fae6a">' + WHEEL[i].n + '!</b><br>' + prize;
    if (ok) { ok.disabled = false; ok.textContent = 'Отлично'; ok.onclick = () => closeCard(); }
  };
  requestAnimationFrame(step);
}
$('b-quest').onclick = () => { Snd.resume(); openQuests(); };
$('b-grow').onclick = () => { Snd.resume(); openGrow(); };
// бесконечное развитие: куда вкладывать большие деньги
let growTab = 'Заправка';
function openGrow(tab) {
  const G = Game, s = G.s;
  if (tab) growTab = tab;
  if (!GROWTH.some(g => g.cat === growTab && G.growOpen(g))) growTab = GROW_CATS.find(c => GROWTH.some(g => g.cat === c && G.growOpen(g))) || GROW_CATS[0];
  const tabs = `<div class="tabs pt gt">${GROW_CATS.map(c => { const open = GROWTH.some(g => g.cat === c && G.growOpen(g)); return `<button data-gt="${c}" class="${c === growTab ? 'on' : ''}" ${open ? '' : 'disabled'}>${c}${G.canGrow(c) && c !== growTab ? ' •' : ''}</button>`; }).join('')}</div>`;
  const rows = GROWTH.filter(g => g.cat === growTab).map(g => {
    const l = G.growLvl(g.id), open = G.growOpen(g), c = G.growCost(g), nt = g.tiers.find(q => l < q[0]), done = G.growMax(g);
    const eff = g.kind === 'traffic' ? `Машин +${Math.min(100, l * 5)}%` : g.kind === 'hotelFlow' ? `Гостей +${Math.min(100, l * 5)}%` : g.kind === 'kitchen' ? `Готовка быстрее на ${l * 10}%` : `Доход +${Math.round(l * GROW_STEP * 100)}%`;
    const next = nt ? `<div class="gnext">${g.design ? '🎨' : '🎁'} ${g.design ? 'Следующий уровень' : 'На ' + nt[0] + '-м уровне'}: ${nt[1]}</div>` : '';
    const lv = g.max != null ? `ур. ${l} из ${g.max}` : `ур. ${l}`;
    const btn = !open ? '<span class="ok" style="color:#8a969c">🔒</span>' : done ? '<span class="ok">✓ Готово</span>'
      : `<div class="gb"><button data-g="${g.id}" ${s.money < c ? 'disabled' : ''}>${fmtShort(c)}</button>${G.growMaxN(g) > 1 ? `<button class="gm" data-gm="${g.id}">МАКС ×${G.growMaxN(g)}</button>` : ''}</div>`;
    return `<div class="up ${open ? '' : 'lock'} ${g.design ? 'dsg' : ''}"><div class="ic">${g.ico}</div><div class="tx"><b>${g.name} <span class="glv">${lv}</span></b>${open ? eff + (g.text || g.design ? '' : ' · +15% за уровень') + (g.design ? ' · здание становится красивее' : '') + next : 'Откроется позже'}</div>${btn}</div>`;
  }).join('');
  showCard(`<h2>Развитие</h2>${tabs}<div class="staff">${rows}</div>`, null, null, null, 'Закрыть');
  document.querySelectorAll('[data-gt]').forEach(b => b.onclick = () => openGrow(b.dataset.gt));
  document.querySelectorAll('[data-g]').forEach(b => b.onclick = () => { if (G.buyGrow(b.dataset.g)) { Snd.buy(); persist(true); openGrow(); } });
  document.querySelectorAll('[data-gm]').forEach(b => b.onclick = () => { const n = G.buyGrowMax(b.dataset.gm); if (n) { Snd.buy(); toast('📈 +' + n + ' ' + plural(n, 'уровень', 'уровня', 'уровней')); persist(true); openGrow(); } });
}
$('b-top').onclick = () => { Snd.resume(); openTop(); };

// рекламные бонусы
let boostT = 90, vipT = 150;
$('bs-speed').onclick = async () => { const ok = await Platform.rewarded(); if (ok) { Game.boost.speed = 60; toast('⚡ Ролики на 60 секунд!'); boostT = 120; } else toast('Реклама сейчас недоступна'); };
$('bs-income').onclick = async () => { const ok = await Platform.rewarded(); if (ok) { Game.boost.income = 90; toast('💰 Двойной доход 90 секунд!'); boostT = 120; } else toast('Реклама сейчас недоступна'); };
$('bs-vip').onclick = async () => { const ok = await Platform.rewarded(); if (ok) { Game.callVip(); toast('🎩 VIP-гость едет! Заправьте его — он щедрый'); vipT = 240; } else toast('Реклама сейчас недоступна'); };
function paintBoosts() {
  const ok = Platform.rewardSupported() && Game.s.total > 150;
  for (const [id, k, lbl] of [['bs-speed', 'speed', '⚡ Ускорение'], ['bs-income', 'income', '×2 Доход']]) {
    const el = $(id), on = Game.boost[k] > 0;
    el.hidden = !(ok && (on || boostT <= 0));
    el.classList.toggle('on', on);
    el.innerHTML = on ? `${lbl} <small>${Math.ceil(Game.boost[k])} с</small>` : `${lbl} <small>▶ реклама</small>`;
  }
  $('bs-vip').hidden = !(ok && vipT <= 0 && Game.pumps().length >= 2 && !Game.cars.some(c => c.vip));
}
// кабинет
let officeOpen = false, officeKey = '', officeTab = 'Вы';
function paintOffice() {
  const show = !!(Game.inOffice && !card);
  if (show !== officeOpen) { officeOpen = show; $('office').classList.toggle('on', show); if (!show) maybeFullscreen(); }
  if (!show) return;
  const key = officeTab + '|' + UPGRADES.map(u => Game.lvl(u.id)).join(',') + '|' + Math.floor(Game.s.money);
  if (key === officeKey) return; officeKey = key;
  const tabs = [...new Set(UPGRADES.map(u => u.tab))];
  $('otabs').innerHTML = tabs.map(x => `<button class="${x === officeTab ? 'on' : ''}" data-t="${x}">${x}</button>`).join('');
  document.querySelectorAll('#otabs button').forEach(b => b.onclick = () => { officeTab = b.dataset.t; officeKey = ''; });
  $('ups').innerHTML = UPGRADES.filter(u => u.tab === officeTab).map(u => {
    const l = Game.lvl(u.id), max = l >= u.max, c = Game.upCost(u), lock = u.need && !Game.s.built[u.need];
    return `<div class="up"><div class="ic">${u.ico}</div><div class="tx"><b>${u.name}</b>${lock ? 'Откроется позже' : u.text}<div class="lv">${Array.from({ length: u.max }, (_, i) => `<i class="${i < l ? 'on' : ''}"></i>`).join('')}</div></div>
      <button data-u="${u.id}" ${max || lock || Game.s.money < c ? 'disabled' : ''}>${max ? 'МАКС' : fmtShort(c)}</button></div>`;
  }).join('');
  document.querySelectorAll('#ups button').forEach(b => b.onclick = () => {
    const u = UPGRADES.find(x => x.id === b.dataset.u), c = Game.upCost(u);
    if (Game.s.money < c || Game.lvl(u.id) >= u.max) return;
    Game.s.money -= c; Game.s.upg[u.id] = Game.lvl(u.id) + 1; Snd.buy(); officeKey = ''; persist(true);
    if (u.id === 'tank') Game.s.tank = Math.min(Game.tankCap(), Game.s.tank + 15);
    toast(u.ico + ' ' + u.name + ': уровень ' + Game.lvl(u.id));
  });
}
let lastFull = 0;
async function maybeFullscreen() { if (performance.now() - lastFull > 180000 && Game.s.total > 300) { lastFull = performance.now(); await Platform.fullscreen(); } }
// карточки
function showCard(html, onOk, adLabel, onAd, okLabel) {
  card = true; $('card').innerHTML = html + `<div class="row">${adLabel ? `<button class="btn ad" id="c-ad">${adLabel}</button>` : ''}<button class="btn" id="c-ok">${okLabel || 'Продолжить'}</button></div>`;
  $('veil').classList.add('on'); joy.on = false;
  $('c-ok').onclick = () => { closeCard(); onOk && onOk(); };
  if (adLabel) $('c-ad').onclick = async () => { const ok = await Platform.rewarded(); if (ok) { closeCard(); onAd && onAd(); } else toast('Реклама сейчас недоступна'); };
}
function closeCard() { card = null; $('veil').classList.remove('on'); window.onNameEnter = null; if (cardQ.length) setTimeout(() => { if (!card && cardQ.length) cardQ.shift()(); }, 250); }
const cardQ = [];
function queueCard(fn) { if (card) cardQ.push(fn); else fn(); }

// задания дня
function openQuests() {
  const q = Game.s.q; if (!q) return;
  const html = `<h2>Задания дня</h2><p>Обновляются каждый день. Выполнено всего: ${Game.s.qDone}</p><div class="list">${q.list.map((x, i) => {
    const Q = QUESTS.find(y => y.id === x.id), k = Math.min(1, x.p / x.need);
    return `<div class="qi ${x.claimed ? 'done' : ''}"><div class="tx">${Q.text(x.need)}<div class="pb"><i style="width:${k * 100}%"></i></div></div><button data-q="${i}" ${!x.done || x.claimed ? 'disabled' : ''}>${x.claimed ? '✓' : '+' + fmtShort(x.reward)}</button></div>`;
  }).join('')}</div><p style="font-size:13px">За 5, 15 и 30 заданий — новая форма.</p>`;
  showCard(html, null, null, null, 'Закрыть');
  document.querySelectorAll('[data-q]').forEach(b => b.onclick = () => { const r = Game.claimQuest(Game.s.q.list[+b.dataset.q]); if (r) { Snd.buy(); toast('+' + fmt(r)); persist(true); openQuests(); } });
}
// гардероб
// рейтинг заправок трассы
// рейтинг реальных игроков
const esc = t => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
async function openTop(weekly) {
  const s = Game.s, id = onlineId();
  const head = `<h2>Рейтинг игроков</h2><div class="row"><button class="btn ${weekly ? 'ghost' : ''}" id="top-all">За всё время</button><button class="btn ${weekly ? '' : 'ghost'}" id="top-week">Эта неделя</button></div><p>${weekly ? 'Недельный сезон: результат обнулится в следующий понедельник (UTC).' : 'Чем больше заработала заправка за всё время, тем выше она в списке.'}</p>`;
  const bindTabs = () => { if ($('top-all')) $('top-all').onclick=()=>openTop(false); if ($('top-week')) $('top-week').onclick=()=>openTop(true); };
  Analytics.event('leaderboard_open', { mode: weekly ? 'weekly' : 'all_time' });
  const meRow = (rank) => `<div class="lb me"><b>${rank || '—'}</b><span>${esc(s.name || 'Ваша заправка')}<small>это вы</small></span>${fmtShort(s.total)}</div>`;
  if (!Online.ok()) { showCard(head + `<div class="list">${meRow('')}</div><p style="font-size:13px">Рейтинг игроков скоро откроется.</p>`, null, null, null, 'Закрыть'); bindTabs(); return; }
  showCard(head + `<div class="list"><div class="lb">Загрузка…</div></div>`, null, null, null, 'Закрыть'); bindTabs();
  try {
    if (s.name) { await Online.submit(id, Platform.name || '', s.name, s.total, true); await Online.weeklySubmit(id, Platform.name || '', s.name, s.weekScore || 0); }
    const rows = weekly ? await Online.weeklyTop(30) : await Online.top(50);
    if (!card) return;
    let mine = rows.findIndex(r => r.id === id);
    const list = rows.map((r, i) => `<div class="lb ${r.id === id ? 'me' : ''}"><b>${i + 1}</b><span>${esc(r.station)}<small>${esc(r.name || 'игрок')}</small></span>${fmtShort(r.score)}</div>`).join('');
    const extra = mine < 0 && !weekly ? '<div class="lb" style="justify-content:center">…</div>' + meRow(await Online.rank(s.total)) : '';
    showCard(head + `<div class="list">${list || '<div class="lb">Пока пусто — будьте первым!</div>'}${extra}</div><p style="font-size:12px">${weekly ? 'Топ-30 текущего недельного сезона. Лиги и награды подключаются отдельным этапом.' : 'Общий рейтинг за всё время.'}</p>`, null, null, null, 'Закрыть'); bindTabs();
  } catch (e) {
    if (card) { showCard(head + `<div class="list">${meRow('')}</div><p style="font-size:13px">${weekly ? 'Недельный рейтинг ещё не настроен в Supabase. Выполните обновлённый leaderboard.sql.' : 'Не удалось загрузить рейтинг. Проверьте интернет.'}</p>`, null, null, null, 'Закрыть'); bindTabs(); }
  }
}
// календарь подарков
let today = 0;
function checkDay() {
  const day = dayKey(Platform.now());
  if (day === today) return; today = day;
  const r = Game.newDay(day), sk = Game.touchStreak();
  NY = isNewYear(Platform.now());
  if (r.gift) {
    const n = Game.s.cal.n % 7;
    const nx = CALENDAR[(n + 1) % 7], nxt = nx.spin ? 'деньги и вращения колеса 🎡' : nx.boost ? 'ускорение дохода ⚡' : 'деньги 💰';
    const st = Game.s.streak, bonus = Game.streakBonus();
    const sline = sk && sk.lost ? `Серия из ${sk.lost} дн. прервалась — начинаем заново. Заходите каждый день, и бонус к доходу вернётся.` : `🔥 Вы заходите ${st.n} ${plural(st.n, 'день', 'дня', 'дней')} подряд — доход +${bonus}%. Пропустите день, и серия сгорит.`;
    const html = `<h2>Подарок за вход</h2><div class="streakbox">${sline}</div><div class="cal">${CALENDAR.map((g, i) => `<div class="${i < n ? 'got' : i === n ? 'now' : ''}"><i>${g.spin ? '🎡' : g.boost ? '⚡' : '💰'}</i>День ${i + 1}</div>`).join('')}</div><p>Завтра: ${nxt}</p>`;
    showCard(html, () => { const v = Game.claimGift(day, false); toast('🎁 +' + fmt(v)); Snd.buy(); persist(true); }, '▶ Забрать ×2', () => { const v = Game.claimGift(day, true); toast('🎁 +' + fmt(v)); Snd.buy(); persist(true); }, 'Забрать');
  }
}

/* ================= сохранения ================= */
let saveT = 0, flushT = 0;
function persist(flush) { if (!Game.s) return; Game.s.last = Platform.now(); Platform.save(Game.s); if (flush) Platform.flush(); }
Platform.flushSoon = () => persist(true);

/* ================= отрисовка ================= */
const WHITE = [1, 1, 1];
function drawPerson(p) {
  if (p.hide) return;
  if (p.sit) return drawSitting(p);
  const ph = p.t * 10.5, mv = p.moving ? 1 : 0, carry = p.carry.length > 0;
  const skate = p.role === 'player' && Game.boost.speed > 0;
  const bob = mv ? (skate ? 0.12 : Math.abs(Math.sin(ph)) * 0.06) : Math.sin(p.t * 2.2) * 0.008;
  const base = M4.mul(M4.trs(p.x, bob, p.z, p.ry), M4.RX(mv ? (skate ? 0.15 : 0.06) : 0));
  const c = p.col;
  const part = (mesh, m) => R.draw({ mesh, m, paint: c.paint, pants: c.pants, skin: c.skin, hair: c.hair, acc: c.acc });
  part(Models.body[p.look.kind] || Models.body.m, base);
  const sw = skate ? Math.sin(ph * 0.5) * 0.35 * mv : Math.sin(ph) * 0.6 * mv;
  part(Models.leg, M4.mul(base, M4.mul(M4.T(-0.11, 0.8, 0), M4.RX(sw))));
  part(Models.leg, M4.mul(base, M4.mul(M4.T(0.11, 0.8, 0), M4.RX(-sw))));
  if (skate) R.draw({ mesh: Models.skates, m: M4.mul(base, M4.mul(M4.T(0, -0.05, 0.04), M4.S(0.7, 0.55, 0.75))), noShadow: true });
  const clean = p.cleaning ? Math.sin(p.t * 14) * 0.4 : 0;
  const armA = carry ? -1.25 : p.cleaning ? -0.9 + clean : -sw * 0.9 + Math.sin(p.t * 2.2) * 0.03;
  const armB = carry ? -1.25 : p.cleaning ? -0.9 - clean : sw * 0.9 - Math.sin(p.t * 2.2) * 0.03;
  part(Models.arm, M4.mul(base, M4.mul(M4.mul(M4.T(-0.31, 1.33, 0), M4.RZ(-0.1)), M4.RX(armA))));
  part(Models.arm, M4.mul(base, M4.mul(M4.mul(M4.T(0.31, 1.33, 0), M4.RZ(0.1)), M4.RX(armB))));
  let y = 0.92;
  const sway = mv ? Math.sin(ph * 0.5) * 0.02 : 0;
  const big = p.role === 'player' || p.job === 'load' || p.job === 'cook' ? 1.35 : 1;
  p.carry.forEach((it, i) => {
    const h = (it === 'water' ? 0.33 : it === 'hotdog' ? 0.14 : it === 'coffee' ? 0.22 : it === 'candy' ? 0.2 : 0.31) * big;
    R.draw({ mesh: Models.item[it], m: M4.mul(base, M4.mul(M4.T(sway * i * big, y, 0.52 + Math.abs(sway) * i * 0.3), M4.S(big))) });
    y += h;
  });
  if (p.extra) R.draw({ mesh: Models.cup, m: M4.mul(base, M4.T(0.31, 0.72, 0.12)) });
}
// сидит за столиком кафе и ест
function drawSitting(p) {
  const c = p.col, base = M4.trs(p.x, -0.36, p.z, p.ry);
  const part = (mesh, m) => R.draw({ mesh, m, paint: c.paint, pants: c.pants, skin: c.skin, hair: c.hair, acc: c.acc });
  part(Models.body[p.look.kind] || Models.body.m, base);
  for (const sx of [-0.11, 0.11]) part(Models.leg, M4.mul(base, M4.mul(M4.T(sx, 0.8, 0), M4.RX(-1.45))));
  const bite = Math.max(0, Math.sin(p.t * 2.6)) * 0.6;
  part(Models.arm, M4.mul(base, M4.mul(M4.mul(M4.T(-0.31, 1.33, 0), M4.RZ(-0.1)), M4.RX(-0.9))));
  part(Models.arm, M4.mul(base, M4.mul(M4.mul(M4.T(0.31, 1.33, 0), M4.RZ(0.1)), M4.RX(-0.9 - bite))));
}
// время суток по настоящим часам игрока: небо, общий свет, фонари и фары
let dayK = 1, dayLT = -1;
function updateDaylight() {
  const now = new Date(Platform.now()); if (Math.abs(now - dayLT) < 5000) return; dayLT = +now;
  dayK = daylight(now);
  const tw = Math.max(0, 1 - Math.abs(dayK - 0.45) / 0.45);   // закат и рассвет — тёплый свет
  R.ambK = [lerp(0.52, 1, dayK), lerp(0.56, 1, dayK) * (1 - tw * 0.05), lerp(0.82, 1, dayK) * (1 - tw * 0.15)];
  R.sunK = [lerp(0.10, 1, dayK), lerp(0.12, 1, dayK) * (1 - tw * 0.18), lerp(0.25, 1, dayK) * (1 - tw * 0.4)];
}
function skyNow() { const sky = Game.theme().sky, n = [0.06, 0.09, 0.19]; const c = [0, 1, 2].map(i => lerp(n[i], sky[i], dayK)); R.fogC = c; return c; }
function drawNightLights() {
  const k = 1 - dayK; if (k < 0.05) return;
  const warm = [1, 0.86, 0.55];
  for (const x of [-20, 20]) {   // фонари: светящаяся лампа и пятно света на земле
    R.draw({ mesh: Models.quad, m: M4.mul(M4.T(x, 0.035, L.shopZ0 - 0.3), M4.S(7, 1, 7)), tint: warm, alpha: 0.28 * k, add: [0.25 * k, 0.2 * k, 0.1 * k], noShadow: true });
  }
  const s = Game.s, room = (x0, x1, z0, z1) => R.draw({ mesh: Models.quad, m: M4.mul(M4.T((x0 + x1) / 2, 0.03, (z0 + z1) / 2), M4.S(x1 - x0 - 0.4, 1, z1 - z0 - 0.4)), tint: [1, 0.93, 0.78], alpha: 0.18 * k, add: [0.22 * k, 0.2 * k, 0.14 * k], noShadow: true });
  if (s.built.shop) room(L.shopX0, L.shopX1, L.shopZ0, L.shopZ1);   // в зданиях горит свет
  if (s.built.cafe) room(CAFE.x0, CAFE.x1, CAFE.z0, CAFE.z1);
  if (s.built.hotel) room(HOTEL.x0, HOTEL.x1, HOTEL.z0, HOTEL.z1);
  for (const i of Game.pumps()) R.draw({ mesh: Models.quad, m: M4.mul(M4.T(PUMP_X[i], 0.03, L.pumpZ - 0.6), M4.S(4.2, 1, 5.4)), tint: [1, 0.95, 0.8], alpha: 0.22 * k, add: [0.3 * k, 0.28 * k, 0.22 * k], noShadow: true });
  for (const c of Game.cars.concat(Game.traffic, Game.serviceCars)) {   // фары
    const len = c.len || 4.4;
    R.draw({ mesh: Models.quad, m: M4.mul(M4.trs(c.x, 0.04, c.z, c.ry), M4.mul(M4.T(0, 0, len / 2 + 1.6), M4.S(1.9, 1, 2.8))), tint: [1, 0.96, 0.75], alpha: 0.32 * k, add: [0.35 * k, 0.33 * k, 0.22 * k], noShadow: true });
  }
}
function popScale(id) {
  const b = buildAnim[id]; if (b == null) return 1;
  const k = (t - b) / 0.55; if (k >= 1) { delete buildAnim[id]; return 1; }
  return Math.max(0.01, 1 + Math.sin(k * Math.PI * 1.5) * 0.25 * (1 - k) - (1 - Math.min(1, k * 3)) * 0.9);
}
function drawStatic(mesh, x, z, ry, id) { const s = id ? popScale(id) : 1; R.draw({ mesh, m: M4.mul(M4.trs(x, 0, z, ry), M4.S(s, s, s)) }); }
function drawWorld() {
  const G = Game, s = G.s, th = G.theme();
  const wk = G.theme().id + '|' + (s.built.ren1 ? 1 : 0) + '|' + L.shopZ1 + '|' + L.shopX0 + '|' + (s.built.shop ? 1 : 0) + (s.built.cafe ? 1 : 0) + (s.built.hotel ? 1 : 0) + (s.built.wash ? 1 : 0) + (s.built.tire ? 1 : 0) + (s.built.ev ? 1 : 0) + '|' + HOTEL.x1 + '|' + G.rooms().length + '|' + G.floors() + '|' + JSON.stringify(G.decorTiers());
  if (worldLoc !== wk) { if (worldMesh && R.free) R.free(worldMesh); worldMesh = R.mesh(Models.world(L, th, { ren: s.built.ren1 ? 1 : 0, shop: s.built.shop ? 1 : 0, cafe: s.built.cafe ? 1 : 0, hotel: s.built.hotel ? 1 : 0, wash: s.built.wash ? 1 : 0, tire: s.built.tire ? 1 : 0, ev: s.built.ev ? 1 : 0, dec: Object.assign(G.decorTiers(), { rooms: Math.min(4, G.rooms().length), floors: G.floors() }), sty: { fuel: G.growLvl('df'), shop: G.growLvl('ds'), cafe: G.growLvl('dc'), hotel: G.growLvl('dh'), serv: G.growLvl('dv') } })); worldLoc = wk; R.fogC = th.sky; $('loc').textContent = locText(); }
  R.draw({ mesh: worldMesh, m: M4.I() });
  const pm = Models.pumps[G.pumpLvl()];
  for (const i of G.pumps()) drawStatic(pm, PUMP_X[i], L.pumpZ, 0, 'p' + i);
  // кафе
  for (const tb of G.tables()) {
    drawStatic(Models.cafeTable, tb.x, tb.z, 0, tb.i < 2 ? 'cafe' : 'cafe2');
    if (s.cafe[tb.i] > 0) R.draw({ mesh: Models.plates, m: M4.mul(M4.trs(tb.x, 0, tb.z, tb.i), M4.S(1, 1, s.cafe[tb.i] > 1 ? 1 : 0.6)) });
  }
  if (s.built.ren2) {
    const gl = 0.25 + Math.sin(t * 3) * 0.08;
    drawStatic(Models.neon, NEON.x, NEON.z, 0, 'ren2');
    R.draw({ mesh: Models.neonGlow, m: M4.T(NEON.x, 0, NEON.z), add: [gl, gl, gl], noShadow: true });
    R.draw({ mesh: Models.canopyLed, m: M4.I(), add: [gl, gl, gl], noShadow: true });
  }
  const SC = G.shelfCap();
  for (const sh of G.shelves()) {
    const sc = popScale(sh.id), m = M4.mul(M4.trs(sh.x, 0, sh.z, 0), M4.S(sc));
    R.draw({ mesh: Models.shelf, m });
    const n = Math.min(SC, 14, s.stock[sh.id] || 0);
    if (n) R.draw({ mesh: Models.shelfItems[sh.type][n], m });
  }
  for (const p of G.pallets()) drawStatic(Models.pallet[p.type], p.x, p.z, 0);
  if (s.built.reg) drawStatic(Models.register, REG.x, REG.z, 0, 'reg');
  for (const k of ['coffee', 'grill']) if (s.built[k]) {
    const M = MACH[k]; drawStatic(Models[k], M.x, M.z, Math.PI, k === 'grill' ? 'cafe' : k);
    const n = Math.min(6, s.mach[k]); if (n) R.draw({ mesh: Models.trayItems[M.item][n], m: M4.trs(M.x, 0.92, M.z - 0.18, Math.PI) });
  }
  if (s.built.grill) {
    drawStatic(Models.display, DISPLAY.x, DISPLAY.z, 0, 'cafe');
    for (const it of ['hotdog', 'coffee']) { const n = Math.min(6, s.disp[it]); if (n) R.draw({ mesh: Models.dispItems[it][n], m: M4.trs(DISPLAY.x, 0, DISPLAY.z, 0) }); }
  }
  // отель: кровати, застеленные или смятые
  const vf = G.player.floor || 0;
  for (const r of G.rooms()) {
    if (r.floor !== vf) continue;
    const busy = G.guests[r.i] && G.guests[r.i].state === 'sleep';
    drawStatic(s.hotel[r.i] ? Models.bedDirty : busy ? Models.bedBusy : Models.bed, r.x, r.z, 0, r.i < 2 ? 'hotel' : 'room' + (r.i + 1));
  }
  if (s.built.office) drawStatic(Models.office, OFFICE.x, OFFICE.z, Math.PI, 'office');
  if (s.built.wc) {
    drawStatic(Models.wc, WC.x, WC.z, 0, 'wc');
    for (let i = 0; i < 2; i++) if (s.wc[i] >= 2) R.draw({ mesh: Models.wcDirt, m: M4.trs(WC.cabins[i][0], 0, WC.cabins[i][1] - 0.2, i), noShadow: true });
  }
  drawStatic(Models.tankHatch, L.tank[0], L.tank[1], 0);
  { const k = clamp(s.tank / G.tankCap(), 0, 1); R.draw({ mesh: Models.quad, m: M4.mul(M4.mul(M4.trs(L.tank[0], 0.27 + 0.69 * k, L.tank[1] - 1.49, 0), M4.RX(Math.PI / 2)), M4.S(0.42, 1, 1.38 * k + 0.01)), tint: k < 0.3 ? [1, 0.35, 0.3] : [1, 0.8, 0.25], add: [0.15, 0.1, 0], noShadow: true }); }
  R.draw({ mesh: Models.bin, m: M4.trs(10.6, 0, -0.4, 0) });
  if (NY) { drawStatic(Models.nyTree, 21.6, -1.6, 0); R.draw({ mesh: Models.garland, m: M4.T(0, 0.4, L.pumpZ - 4.0), noShadow: true, add: [0.25, 0.25, 0.2] }); }
  for (const k in G.piles) {
    const pl = G.piles[k]; if (pl.v <= 0.01) continue;
    const n = Math.max(1, Math.min(12, Math.ceil(pl.v / (4 * G.mult))));
    R.draw({ mesh: Models.billStack[n], m: M4.trs(pl.x, 0.02, pl.z, 0.2) });
  }
  for (const d of G.drops) R.draw({ mesh: Models.dropBill, m: M4.trs(d.x, 0.15 + Math.abs(Math.sin(d.t * 3)) * 0.25, d.z, d.t * 2), add: [0.1, 0.2, 0.1] });
  for (const tr of G.trash) R.draw({ mesh: Models.trashM[tr.k], m: M4.trs(tr.x, 0.02, tr.z, tr.ry) });
  for (const sn of G.snow) R.draw({ mesh: Models.snowPile, m: M4.mul(M4.trs(sn.x, 0, sn.z, sn.x), M4.S(sn.s * (0.35 + 0.65 * sn.hp))) });
  if (G.bag) R.draw({ mesh: Models.bag, m: M4.trs(G.bag.x, 0.05 + Math.abs(Math.sin(t * 3)) * 0.15, G.bag.z, t * 0.8), add: [0.12, 0.08, 0] });
  if (G.skates) R.draw({ mesh: Models.skates, m: M4.mul(M4.trs(G.skates.x, 0.1 + Math.abs(Math.sin(t * 3)) * 0.25, G.skates.z, t * 1.5), M4.S(1.4)), add: [0.15, 0.1, 0] });
  // машины
  for (const c of G.cars.concat(G.traffic, G.serviceCars)) {
    const sp = c.speed != null ? c.speed : c.sp;
    R.draw({ mesh: Models.cars[c.kind] || Models.cars.sedan, m: M4.trs(c.x, Math.sin(c.bob * 9) * 0.012 * Math.min(1, sp / 4), c.z, c.ry), paint: c.color });
    // шланг от колонки к машине
    if (c.state === 'wait' && c.fueler) {
      const px = PUMP_X[c.pump] - 0.45, py = 1.0, pz = L.pumpZ - 0.25, cx = c.x - 0.6, cy = 0.85, cz = c.z + 0.95;
      for (let i = 0; i <= 10; i++) { const k = i / 10; R.draw({ mesh: Models.hose, m: M4.T(lerp(px, cx, k), lerp(py, cy, k) - Math.sin(k * Math.PI) * 0.45, lerp(pz, cz, k)), noShadow: true }); }
    }
    if (c.kind === 'tanker' && c.state === 'refill') {
      for (let i = 0; i <= 12; i++) { const k = i / 12; R.draw({ mesh: Models.hose, m: M4.T(lerp(c.x - 2, L.tank[0], k), lerp(0.8, 0.15, k) - Math.sin(k * Math.PI) * 0.3, lerp(c.z + 1.1, L.tank[1], k)), noShadow: true }); }
    }
  }
  const inH = p => p.x > HOTEL.x0 - 0.2 && p.x < HOTEL.x1 + 0.2 && p.z > HOTEL.z0 - 0.2 && p.z < HOTEL.z1 + 0.2;
  for (const p of G.people) { if (p.liftT > 0 || (p.role !== 'player' && (p.floor || 0) !== (G.player.floor || 0) && inH(p))) continue; drawPerson(p); }
  if ((G.player.floor || 0) > 0) R.draw({ mesh: Models.quad, m: M4.mul(M4.trs((HOTEL.x0 + HOTEL.x1) / 2, 0.035, (HOTEL.wallZ + HOTEL.z1) / 2, 0), M4.S(HOTEL.x1 - HOTEL.x0 - 0.3, 1, HOTEL.z1 - HOTEL.wallZ - 0.2)), tint: G.player.floor === 1 ? [0.35, 0.6, 1] : [0.75, 0.45, 1], add: [0.05, 0.08, 0.15], alpha: 0.26, noShadow: true });

  // плашки
  for (const u of G.pads()) {
    if ((u.floor || 0) !== (G.player.floor || 0)) continue;
    const [x, z] = u.pos, cost = G.cost(u), paid = s.paid[u.id] || 0, k = paid / cost;
    const pulse = 1 + Math.sin(t * 4) * 0.02;
    const can = s.money >= cost - paid, pc = can ? [0.2, 0.95, 0.55] : u.big ? [1, 0.72, 0.12] : u.area ? [0.25, 0.65, 1] : [0.95, 0.97, 1];
    const pa = [pc[0] * 0.4, pc[1] * 0.4, pc[2] * 0.4], pp = can ? 1 + Math.sin(t * 6) * 0.04 : pulse;
    R.draw({ mesh: Models.quad, m: M4.mul(M4.trs(x, 0.04, z, 0), M4.S(u.w * pp, 1, u.d * pp)), tint: pc, add: pa, alpha: can ? 0.42 : 0.26, noShadow: true });
    if (k > 0) R.draw({ mesh: Models.quad, m: M4.mul(M4.trs(x - u.w / 2 * (1 - k), 0.05, z, 0), M4.S(u.w * k, 1, u.d)), tint: [0.2, 0.95, 0.5], add: [0.1, 0.35, 0.2], alpha: 0.75, noShadow: true });
    R.draw({ mesh: Models.padFrame, m: M4.mul(M4.trs(x, 0.06, z, 0), M4.S(u.w * pp, 1, u.d * pp)), noShadow: true, tint: pc, add: pa });
  }
  // зоны работы
  const ring = (x, z, act, col) => {   // светящийся круг: заливка, яркий обод и волна
    const c = col || [1, 0.78, 0.12], add = act ? [c[0] * 0.45, c[1] * 0.45, c[2] * 0.45] : [c[0] * 0.15, c[1] * 0.15, c[2] * 0.15];
    const pul = act ? 1 + Math.sin(t * 5 + x) * 0.04 : 1, sc = 0.74 * pul;
    R.draw({ mesh: Models.ringFill, m: M4.mul(M4.trs(x, 0.045, z, 0), M4.S(sc)), tint: c, add, alpha: act ? 0.3 : 0.1, noShadow: true });
    R.draw({ mesh: Models.ring, m: M4.mul(M4.trs(x, 0.055, z, 0), M4.S(sc)), tint: c, add, alpha: act ? 1 : 0.5, noShadow: true });
    if (act) { const k = (t * 0.8 + x * 0.07) % 1; R.draw({ mesh: Models.ringThin, m: M4.mul(M4.trs(x, 0.06, z, 0), M4.S(sc * (1 + k * 0.55))), tint: c, add: [c[0] * 0.6, c[1] * 0.6, c[2] * 0.6], alpha: 0.75 * (1 - k), noShadow: true }); }
  };
  if (s.built.office) ring(...OFFICE.zone, true, [1, 0.62, 0.1]);
  if (G.floors() > 1) ring(...ELEV.zone, true, [1, 0.85, 0.2]);
  for (const i of G.pumps()) { const [x, z] = SERVE(i), c = G.carAt(i); ring(x, z, c && c.state === 'wait'); }
  if (s.built.reg) ring(...REG.serve, G.queue().length > 0);
  for (const p of G.pallets()) ring(p.x, p.z + 1.05, true, [0.2, 0.72, 1]);
  for (const [k, M] of Object.entries(MACH)) if (s.built[k]) ring(...M.zone, s.mach[k] > 0, [1, 0.42, 0.18]);
  if (s.built.grill) ring(...DISPLAY.zone, s.disp.hotdog + s.disp.coffee < 4, [1, 0.42, 0.18]);
  if (s.built.wc) for (let i = 0; i < 2; i++) ring(...WC.clean[i], s.wc[i] >= 2, [0.72, 0.35, 1]);
  if (!s.built.tankc) ring(...L.tank, s.tank < G.tankCap() * 0.3 && !s.tankerComing, [1, 0.25, 0.25]);
  // стрелка у ног
  const P = G.player, gd = G.guide();
  G._guide = gd;
  if (gd) {
    const dx = gd.at[0] - P.x, dz = gd.at[1] - P.z, d = Math.hypot(dx, dz);
    if (false) R.draw({ mesh: Models.arrow, m: M4.mul(M4.trs(P.x + dx / d * 1.25, 0.07, P.z + dz / d * 1.25, Math.atan2(dx, dz)), M4.S(1.1)), tint: [1, 0.85, 0.2], alpha: 0.9, noShadow: true });
  }
  const [px, pz] = [P.x, P.z];
  for (const f of G.fx) {
    if (f.kind === 'bill') { const k = Math.min(1, f.t / 0.35); R.draw({ mesh: Models.bill, m: M4.trs(lerp(f.x0, px, k), 0.3 + Math.sin(k * Math.PI) * 1.4 + k * 1.1, lerp(f.z0, pz, k), k * 6), noShadow: true }); }
    if (f.kind === 'billTo') { const k = Math.min(1, f.t / 0.35); R.draw({ mesh: Models.bill, m: M4.trs(lerp(px, f.x1, k), 1.3 + Math.sin(k * Math.PI) * 1.2 - k * 1.2, lerp(pz, f.z1, k), k * 6), noShadow: true }); }
    if (f.kind === 'fly') { const k = Math.min(1, f.t / 0.3); R.draw({ mesh: Models.item[f.item], m: M4.trs(lerp(f.x0, f.x1, k), lerp(f.y0, f.y1, k) + Math.sin(k * Math.PI) * 0.8, lerp(f.z0, f.z1, k), 0), noShadow: true }); }
    if (f.kind === 'serviceSpark') { const k = f.t / .42; R.draw({ mesh: Models.quad, m: M4.mul(M4.trs(f.x, f.y + k * .5, f.z, t * 5), M4.S(.08 + k * .12)), tint: [0.45, 0.85, 1], alpha: 1 - k, noShadow: true }); }
    if (f.kind === 'seasonParticle' && f.season === 'rain') { R.draw({ mesh: Models.quad, m: M4.mul(M4.mul(M4.T(f.x, f.y, f.z), M4.RX(Math.PI / 2)), M4.S(0.03, 1, 0.55)), tint: [0.75, 0.82, 0.95], alpha: 0.55, noShadow: true }); continue; }
    if (f.kind === 'seasonParticle') { const k = Math.max(0, 1 - f.t / f.life), winter = f.season === 'winter', autumn = f.season === 'autumn'; R.draw({ mesh: Models.quad, m: M4.mul(M4.trs(f.x, f.y, f.z, f.spin), M4.S(winter ? .055 : .075, winter ? .055 : .035)), tint: winter ? [0.88,0.94,1] : autumn ? [0.88,0.48,0.16] : f.season === 'spring' ? [1,0.72,0.82] : [0.94,0.86,0.42], alpha: k * .8, noShadow: true }); }
  }
}

/* ================= подписи поверх сцены ================= */
function overlay() {
  const c = oc, G = Game, s = G.s;
  c.setTransform(DPR, 0, 0, DPR, 0, 0); c.clearRect(0, 0, W, H);
  c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round';
  const pr = (x, y, z) => R.project(x, y, z);
  const txt = (s, x, y, size, col, stroke) => { c.font = `900 ${size}px Game,sans-serif`; c.lineWidth = stroke || 5; c.strokeStyle = 'rgba(30,30,40,.85)'; c.strokeText(s, x, y); c.fillStyle = col || '#fff'; c.fillText(s, x, y); };
  const ringP = (x, y, r, k, col) => { c.lineWidth = 6; c.strokeStyle = 'rgba(0,0,0,.35)'; c.beginPath(); c.arc(x, y, r, 0, 7); c.stroke(); c.strokeStyle = col; c.beginPath(); c.arc(x, y, r, -Math.PI / 2, -Math.PI / 2 + k * Math.PI * 2); c.stroke(); };
  const bubble = (x, y, ico, col) => { c.fillStyle = '#fff'; c.beginPath(); c.arc(x, y, 17, 0, 7); c.fill(); c.lineWidth = 3; c.strokeStyle = col || '#e8463a'; c.stroke(); c.font = '18px sans-serif'; c.fillText(ico, x, y + 1); };
  const offs = [];   // что требует внимания за краем экрана
  const offScr = (sx, sy) => sx < 20 || sx > W - 20 || sy < 70 || sy > Math.min(H - 60, uiRects().dockT - 8);
  const mark = (x, y, z, ico) => { const [sx, sy] = pr(x, y, z); if (offScr(sx, sy)) offs.push([sx, sy, ico]); };
  const placed = [];   // подписи плашек не налезают друг на друга
  for (const u of G.pads()) {
    if ((u.floor || 0) !== (G.player.floor || 0)) continue;
    let [x, y] = pr(u.pos[0], 0.1, u.pos[1]); const rest = G.cost(u) - (s.paid[u.id] || 0);
    if (offScr(x, y)) { if (s.money >= rest) mark(u.pos[0], 0.5, u.pos[1], '🔨'); continue; }   // за краем — только значок у края, без подписи
    c.font = '900 15px Game,sans-serif'; const lw = Math.max(c.measureText(G.padName(u)).width, 90) + 12;
    for (let k = 0; k < 4; k++) { const hit = placed.find(p => Math.abs(p[0] - x) < (p[2] + lw) / 2 && Math.abs(p[1] - y) < 50); if (!hit) break; y = hit[1] + (y >= hit[1] ? 52 : -52); }
    placed.push([x, y, lw]);
    txt(G.padName(u), x, y - 16, 15, '#fff', 4);
    c.font = '900 22px Game,sans-serif'; const w = c.measureText(fmtShort(rest)).width + 40;
    c.fillStyle = s.money >= rest ? 'rgba(47,174,106,.95)' : 'rgba(40,40,50,.8)'; rrect(c, x - w / 2, y - 2, w, 30, 15); c.fill();
    c.fillStyle = '#6fd68a'; c.fillRect(x - w / 2 + 10, y + 7, 16, 11); c.fillStyle = '#fff'; c.fillText(fmtShort(rest), x + 10, y + 13);
    if (s.money >= rest) mark(u.pos[0], 0.5, u.pos[1], '🔨');
  }
  for (const car of G.serviceCars) {
    if (car.state !== 'servicing') continue;
    const [x, y] = pr(car.x, 3.2, car.z);
    bubble(x, y, car.service === 'wash' ? '🚿' : car.service === 'tire' ? '🛞' : '⚡', '#2fae6a');
  }
  for (const car of G.cars) {
    if (car.state !== 'wait') continue;
    const [x, y] = pr(car.x, 2.4, car.z);
    if (car.dry) bubble(x, y, '⛽', '#e8463a');
    else { if (car.fuel > 0) ringP(x, y, 16, car.fuel, '#ffcc3a'); c.font = '20px sans-serif'; c.fillText(car.vip ? '🎩' : car.kind === 'taxi' ? '🚕' : '⛽', x, y + 1); }
    if (car.wait > 25 && !car.fueler) { c.fillStyle = 'rgba(232,70,58,.9)'; c.beginPath(); c.arc(x + 18, y - 14, 7, 0, 7); c.fill(); txt('!', x + 18, y - 13, 12, '#fff', 0.1); }
    if (!car.fueler) mark(car.x, 1, car.z, '⛽');
  }
  for (const p of G.people) {
    if (p.hide) continue;
    if (p.role === 'cust' && p.bubble) { const [x, y] = pr(p.x, 2.55, p.z); bubble(x, y, p.bubble === 'wc' ? '🧻' : GOODS[p.bubble].ico); }
    if (p.role === 'cust' && p.qi === 0 && p.state === 'queue' && p.ct > 0) { const [x, y] = pr(p.x, 2.5, p.z); ringP(x, y, 13, Math.min(1, p.ct / (0.45 + p.got.filter(Boolean).length * 0.3)), '#2fae6a'); }
  }
  if (G.queue().length && !G.regServer()) mark(REG.x, 1, REG.z, '🛒');
  for (const sh of G.shelves()) {
    const n = s.stock[sh.id] || 0, [x, y] = pr(sh.x, 1.95, sh.z);
    if (n === 0) { txt('ПУСТО', x, y, 14, '#ff6a5a', 4); mark(sh.x, 1, sh.z, GOODS[sh.type].ico); }
    else if (dist(G.player.x, G.player.z, sh.x, sh.z) < 4) txt(n + '/' + G.shelfCap(), x, y, 14, '#fff', 4);
  }
  if (s.built.wc) for (let i = 0; i < 2; i++) if (s.wc[i] >= 3) { const [x, y] = pr(WC.cabins[i][0], 2.2, WC.cabins[i][1]); bubble(x, y, '🧽', '#8a6ad0'); mark(WC.cabins[i][0], 1, WC.cabins[i][1], '🧽'); }
  if (s.built.grill) for (const it of ['hotdog', 'coffee']) if ((it === 'hotdog' || s.built.coffee) && s.disp[it] === 0) { const [x, y] = pr(DISPLAY.x + (it === 'hotdog' ? -0.45 : 0.45), 2.0, DISPLAY.z); bubble(x, y, it === 'hotdog' ? '🌭' : '☕'); }
  const vfl = G.player.floor || 0, other = G.rooms().filter(r => r.floor !== vfl && s.hotel[r.i]).length;
  if (G.floors() > 1) {   // табличка этажа и лифт
    const [lx, ly] = pr(HOTEL.x0 + 2.2, 2.4, HOTEL.z0 + 1.2); txt('🏨 ' + (vfl + 1) + ' этаж', lx, ly, 17, '#ffd34a', 5);
    const [ex, ey] = pr(ELEV.x, 2.9, ELEV.z); txt('ЛИФТ', ex, ey, 13, '#ffffff', 4);
    if (other) { bubble(ex + 34, ey - 6, '🛏️', '#8a6ad0'); txt(String(other), ex + 50, ey - 20, 13, '#ff6a5a', 4); mark(ELEV.x, 1, ELEV.z, '🛏️'); }
  }
  for (const r of G.rooms()) {
    if (r.floor !== vfl) continue;
    if (s.hotel[r.i]) { const [x, y] = pr(r.x, 1.8, r.z); bubble(x, y, '🛏️', '#8a6ad0'); mark(r.x, 1, r.z, '🛏️'); }
    else if (G.guests[r.i] && G.guests[r.i].state === 'sleep') { const [x, y] = pr(r.x, 1.4 + Math.sin(t * 2) * 0.1, r.z - 0.4); txt('💤', x, y, 20, '#fff', 0.1); }
  }
  for (const tb of G.tables()) if (s.cafe[tb.i] >= 2) { const [x, y] = pr(tb.x, 2.9, tb.z); bubble(x, y, '🍽️', '#f2a91c'); mark(tb.x, 1, tb.z, '🍽️'); }
  if (s.tank <= 0 && !s.tankerComing) { const [x, y] = pr(L.tank[0], 2.4, L.tank[1]); bubble(x, y, '⛽'); mark(L.tank[0], 1, L.tank[1], '⛽'); }
  if (G.skates) { const [x, y] = pr(G.skates.x, 1.4, G.skates.z); txt('Ролики!', x, y, 14, '#ffcc3a', 4); }
  if (G.bag) { const [x, y] = pr(G.bag.x, 1.3, G.bag.z); txt('Сумка!', x, y, 14, '#ffcc3a', 4); mark(G.bag.x, 0.5, G.bag.z, '👜'); }
  if (s.name) { const [x, y] = pr(L.inX - 5, 6.3, L.roadZ + 6); txt('«' + s.name + '»', x, y, 16, '#ffffff', 5); }
  const P = G.player;
  if (P.carry.length >= G.cap()) { const [x, y] = pr(P.x, 1.0 + P.carry.length * 0.43 + 0.4, P.z); txt('МАКС', x + 40, y + 10, 15, '#ffcc3a', 4); }
  for (const f of G.fx) if (f.kind === 'pop') {
    const [x, y] = pr(f.x, f.y + f.t * 1.4, f.z); c.globalAlpha = Math.min(1, (1.2 - f.t) * 3);
    if (f.text.length <= 2 && !/\d/.test(f.text)) { c.font = '26px sans-serif'; c.fillText(f.text, x + 34, y - 6); } else txt(f.text, x, y, 20, f.col || '#fff', 5);
    c.globalAlpha = 1;
  }
  const gd = G._guide;
  if (gd && started) {
    const [x, y] = pr(gd.at[0], 1.6, gd.at[1]), b = Math.abs(Math.sin(t * 4)) * 10;
    if (x > 0 && x < W && y > 0 && y < H) {
      c.fillStyle = '#ffcc3a'; c.strokeStyle = 'rgba(30,30,40,.8)'; c.lineWidth = 3;
      c.beginPath(); c.moveTo(x, y + 8 - b); c.lineTo(x - 13, y - 10 - b); c.lineTo(x - 5, y - 10 - b); c.lineTo(x - 5, y - 24 - b); c.lineTo(x + 5, y - 24 - b); c.lineTo(x + 5, y - 10 - b); c.lineTo(x + 13, y - 10 - b); c.closePath(); c.stroke(); c.fill();
    }
  }
  // стрелки на краю экрана
  function uiRects() {
    if (uiRects.c && uiRects.f++ < 30) return uiRects.c;
    const g = id => document.getElementById(id).getBoundingClientRect();
    const st = g('stat'), tk = g('tank'), dk = g('btns'), mo = g('money'), we = g('week-event');
    uiRects.f = 0;
    return (uiRects.c = { statR: st.right, statB: st.bottom, tankW: W - tk.left, tankB: tk.bottom, topB: Math.max(mo.bottom, we.top < H / 2 ? we.bottom : 0), dockT: Math.min(dk.top, g('hint').textContent ? g('hint').top : H) });
  }
  if (started) {
    const used = [];
    for (const [sx, sy, ico] of offs) {
      const cx = W / 2, cy = H / 2, dx = sx - cx, dy = sy - cy, k = Math.min((W / 2 - 34) / Math.abs(dx || 1), (H / 2 - 70) / Math.abs(dy || 1));
      let ex = cx + dx * k, ey = cy + dy * k;
      // не залезать на панели интерфейса
      const ur = uiRects();
      ex = Math.max(34, Math.min(W - 34, ex));
      const top = ex < ur.statR + 30 ? ur.statB + 28 : ex > W - ur.tankW - 30 ? ur.tankB + 28 : ur.topB + 28;
      ey = Math.max(top, Math.min(ur.dockT - 30, ey));
      if (used.some(([ux, uy]) => Math.hypot(ux - ex, uy - ey) < 40)) continue; used.push([ex, ey]);
      const a = Math.atan2(dy, dx), pul = 1 + Math.sin(t * 6) * 0.06;
      c.save(); c.translate(ex, ey); c.scale(pul, pul);
      c.fillStyle = 'rgba(255,255,255,.95)'; c.beginPath(); c.arc(0, 0, 19, 0, 7); c.fill();
      c.fillStyle = '#ffcc3a'; c.beginPath(); c.moveTo(Math.cos(a) * 30, Math.sin(a) * 30); c.lineTo(Math.cos(a + 0.5) * 19, Math.sin(a + 0.5) * 19); c.lineTo(Math.cos(a - 0.5) * 19, Math.sin(a - 0.5) * 19); c.fill();
      c.font = '18px sans-serif'; c.fillStyle = '#000'; c.fillText(ico, 0, 1); c.restore();
    }
  }
  for (const f of buildDust) {
    c.globalAlpha = Math.max(0, 1 - f.age / f.life) * .75; c.fillStyle = '#d6b58a'; c.beginPath(); c.arc(f.x, f.y, f.r * (1 + f.age), 0, Math.PI * 2); c.fill();
  }
  c.globalAlpha = 1;
  for (const f of confetti) {
    f.vy += 600 * f.dt; f.x += f.vx * f.dt; f.y += f.vy * f.dt; f.a += f.va * f.dt;
    c.save(); c.translate(f.x, f.y); c.rotate(f.a); c.fillStyle = f.col; c.globalAlpha = Math.max(0, 1 - f.age / 1.6); c.fillRect(-4, -6, 8, 12); c.restore();
  }
  c.globalAlpha = 1;
  if (joy.on) {
    c.fillStyle = 'rgba(255,255,255,.25)'; c.strokeStyle = 'rgba(255,255,255,.7)'; c.lineWidth = 3;
    c.beginPath(); c.arc(joy.x0, joy.y0, 56, 0, 7); c.fill(); c.stroke();
    const dx = joy.x - joy.x0, dy = joy.y - joy.y0, d = Math.min(56, Math.hypot(dx, dy)), a = Math.atan2(dy, dx);
    c.fillStyle = 'rgba(255,255,255,.9)'; c.beginPath(); c.arc(joy.x0 + Math.cos(a) * d, joy.y0 + Math.sin(a) * d, 24, 0, 7); c.fill();
  }
}
function rrect(c, x, y, w, h, r) { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }
let confetti = [], buildDust = [];
function burst(x, y) { for (let i = 0; i < 40; i++) confetti.push({ x, y, vx: (Math.random() - 0.5) * 600, vy: -250 - Math.random() * 450, a: Math.random() * 6, va: (Math.random() - 0.5) * 12, col: ['#ffcc3a', '#ff6a6a', '#5ad1ff', '#8dff7a', '#ff8fd8'][i % 5], age: 0, dt: 0 }); }
function dustBurst(x, y) {
  for (let i = 0; i < 22; i++) {
    const a = Math.random() * Math.PI * 2, speed = 28 + Math.random() * 105;
    buildDust.push({ x, y, vx: Math.cos(a) * speed, vy: Math.sin(a) * speed - 16, r: 2 + Math.random() * 4, age: 0, life: .42 + Math.random() * .28 });
  }
}
function pulseMoney() {
  const el = $('money'); el.classList.remove('pulse');
  // restart the short CSS animation without delaying the game loop
  void el.offsetWidth; el.classList.add('pulse');
}

/* ================= события ================= */
let coinT = 0, coinN = 0;
function events(dt) {
  coinT -= dt;
  while (Game.events.length) {
    const e = Game.events.shift();
    if (e.kind === 'coin') { if (coinT <= 0) { coinN = (coinN + 1) % 8; Snd.coin(coinN); pulseMoney(); coinT = 0.07; } }
    else if (e.kind === 'pick') Snd.tick(660 + Game.player.carry.length * 40);
    else if (e.kind === 'drop') Snd.tick(990);
    else if (e.kind === 'fuel') Snd.ding();
    else if (e.kind === 'serviceDone') { Snd.ding(); Analytics.event('service_completed', { service: e.service, value: e.value, cycle: Game.s.loc }); }
    else if (e.kind === 'sale') Snd.combo(2);
    else if (e.kind === 'clean' || e.kind === 'trash') Snd.tick(1200);
    else if (e.kind === 'honk') { const [x, y] = R.project(e.c.x, 1, e.c.z); if (x > -50 && x < W + 50) Snd.honk(); }
    else if (e.kind === 'built') {
      buildAnim[e.u.id] = t; Analytics.event('building_built', { building: e.u.id, cycle: Game.s.loc, total: Math.round(Game.s.total) });
      if (!Game.s.name) queueCard(() => askName(true, () => { checkDay(); Analytics.start(); })); Snd.build();
      const [x, y] = R.project(e.u.pos[0], 1, e.u.pos[1]); burst(x, y); dustBurst(x, y + 24);
      if (e.u.id === 'pu1' || e.u.id === 'pu2' || e.u.mod === 'fuel') for (const i of Game.pumps()) buildAnim['p' + i] = t + i * 0.08;
      if (e.u.up) toast('✨ ' + e.u.name + ': ' + e.u.up.toLowerCase());
      else if (e.u.staff) toast('Нанят: ' + e.u.name.toLowerCase());
      else if (e.u.id !== 'next') toast('Открыто: ' + Game.padName(e.u));
      if (e.u.id === 'office') toast('Встаньте у стола, чтобы улучшать заправку');
      if (e.u.id === 'wc') toast('Туалет пачкается — не забывайте убирать');
      if (e.u.id === 'grill') toast('Носите хот-доги с гриля на витрину у входа');
      if (e.u.id === 'tankc') toast('Бензовоз теперь приезжает сам');
      if (e.u.id === 'cafe') toast('🍔 Кафе открыто! Носите хот-доги с гриля на витрину, убирайте столики');
      if (e.u.id === 'hotel') toast('🛏️ Отель открыт! После гостей застилайте кровати');
      if (e.u.id === 'wash') toast('🚿 Автомойка открыта! Клиенты приезжают на мойку');
      if (e.u.id === 'tire') toast('🛞 Шиномонтаж открыт! Машины приезжают на обслуживание');
      if (e.u.id === 'ev') toast('⚡ Электрозарядка открыта! Электромобили приезжают заряжаться');
      if (e.u.id === 'shop') toast('🏪 Магазин открыт! Ставьте полки и раскладывайте товар');
      if (e.u.id === 'shop' || e.u.id === 'shop2' || e.u.id === 'ext' || e.u.id === 'cafe' || e.u.id === 'hotel') { const B = e.u.id === 'cafe' ? CAFE : e.u.id === 'hotel' ? HOTEL : { x0: L.shopX0, x1: L.shopX1, z0: L.shopZ0, z1: L.shopZ1 }; const [bx, by] = R.project((B.x0 + B.x1) / 2, 0.5, (B.z0 + B.z1) / 2); burst(bx, by); burst(bx - 120, by + 40); burst(bx + 120, by - 30); Snd.combo(8); }
      buzz([18, 30, 18]);
      persist(true);
    } else if (e.kind === 'levelUp') {
      Snd.combo(7); buzz([30, 40, 30]);
      queueCard(() => showCard(`<h2>Уровень ${e.level}!</h2><p>Ваша заправка растёт. Награда владельцу:</p><div class="big">+${fmt(e.reward)}</div>${e.level % 3 === 0 ? '<p>🎡 И бесплатное вращение колеса удачи!</p>' : ''}`,
        () => { Game.s.money += e.reward; persist(true); }, '▶ Забрать ×3', () => { Game.s.money += e.reward * 3; persist(true); toast('+' + fmt(e.reward * 3)); }, 'Забрать'));
    } else if (e.kind === 'newCar') {
      Snd.combo(5); buzz(30);
      toast((e.c.rare ? '✨ Редкая машина: ' : '🚗 Новая машина: ') + e.c.n + ' · +' + fmtShort(e.v));
    } else if (e.kind === 'hired') { toast('👥 Нанят: ' + e.st.name.toLowerCase()); buzz(30);
    } else if (e.kind === 'bag') { toast('👜 Забытая сумка: +' + fmtShort(e.v)); Snd.combo(3); }
    else if (e.kind === 'nextLoc') {
      showCard(`<h2>Новый уровень бизнеса!</h2><p>Ваша заправка продолжает работать. Никакого переезда и сброса построек — вы расширяете сеть, повышаете доход и развиваете тот же комплекс.</p><p>🔧 На площадке появятся новые модернизации: колонки, магазин, кафе, отель и сервисы — каждая +20% к их доходу.</p><p>⭐ Постоянный бонус престижа: +10% к доходу. Следующий цикл: ${Game.s.prestige + 2}.</p>`, async () => {
        Game.nextLocation(); Analytics.event('network_milestone', { stars: Game.s.prestige, cycle: Game.s.loc }); persist(true); await Platform.fullscreen();
      });
    } else if (e.kind === 'networkMilestone') {
      toast(`⭐ Престиж ${e.rank}! +${fmtShort(e.reward)} · заправка развивается дальше`); Snd.combo(7); persist(true);
    } else if (e.kind === 'questDone') { toast('📋 Задание выполнено!'); Snd.combo(4); }
    else if (e.kind === 'grow') { if (e.tier) { toast('✨ Новое оснащение: ' + e.tier); burst(W / 2, H * 0.4); Snd.combo && Snd.combo(4); } else toast(e.g.ico + ' ' + e.g.name + ': уровень ' + e.lvl); }
    else if (e.kind === 'rush') { toast('🔥 Час пик! Машин вдвое больше, доход ×1,5'); Snd.combo(5); }
    else if (e.kind === 'tanker') toast('🚛 Бензовоз выехал');
    else if (e.kind === 'tankFull') toast('⛽ Резервуар полон');
    else if (e.kind === 'bus') toast('🚌 Приехал автобус — встречайте покупателей!');
    else if (e.kind === 'vipPaid') { toast('🎩 VIP рассыпал деньги — собирайте!'); Snd.combo(6); }
    else if (e.kind === 'skates') {
      if (Platform.rewardSupported()) showCard('<h2>Ролики!</h2><p>Посмотрите рекламу — 90 секунд будете носиться в 1,6 раза быстрее и носить на 4 товара больше.</p>', () => { Game.skates = null; }, '▶ Надеть ролики', () => { Game.skates = null; Game.boost.speed = 90; toast('⚡ Вжух!'); }, 'Не надо');
      else Game.skates = null;
    }
  }
}

/* ================= цикл ================= */
let last = performance.now(), dayT = 0;
requestAnimationFrame(frame);
function frame(now) {
  requestAnimationFrame(frame);
  const raw = (now - last) / 1000, dt = Math.min(0.05, raw); last = now;
  if (!booted) return;
  t += dt;
  if (started && !document.hidden && raw < 0.25) {
    quality.slow = raw > 0.028 ? quality.slow + raw : Math.max(0, quality.slow - raw * 0.5);
    if (quality.slow > 2.5) { quality.slow = 0; if (quality.dpr > 1) { quality.dpr = quality.dpr > 1.5 ? 1.5 : 1; layout(); } else if (R.shSize > 1024) R.setShadowSize(1024); else R.shOn = false; }
  }
  const [ix, iz] = started && !card && !Platform.blocked ? input() : [0, 0];
  if (!card && !Platform.blocked) {
    Game.update(dt, ix, iz);
    events(dt);
    saveT += dt; if (saveT > 5) { saveT = 0; persist(false); }
    flushT += dt; if (flushT > 30) { flushT = 0; Platform.flush(); }
    if (started) { boostT -= dt; vipT -= dt; dayT += dt; if (dayT > 60) { dayT = 0; checkDay(); } }
  }
  for (const f of confetti) { f.dt = dt; f.age += dt; }
  confetti = confetti.filter(f => f.age < 1.6);
  for (const f of buildDust) { f.age += dt; f.x += f.vx * dt; f.y += f.vy * dt; f.vx *= Math.pow(.08, dt); f.vy += 150 * dt; }
  buildDust = buildDust.filter(f => f.age < f.life);
  const P = Game.player, asp = W / H;
  let fx = P.x, fz = P.z;
  if (cam.panT > 0) { cam.panT -= dt; fx = cam.panX; fz = cam.panZ; }
  cam.x = lerp(cam.x, clamp(fx, -29, 31), Math.min(1, dt * (cam.panT > 0 ? 3 : 5)));
  cam.z = lerp(cam.z, clamp(fz, W / H < 0.8 ? -8.5 : -13, Math.max(Game.s.built.ext ? 9.5 : 6, Game.s.built.hotel ? 11 : 0) - (W / H < 0.8 ? 1.5 : 0)), Math.min(1, dt * (cam.panT > 0 ? 3 : 5)));
  const d = window.camD || ((asp < 0.6 ? 46 : asp < 0.8 ? 40 : asp < 1.2 ? 33 : 28) + (H < 500 && asp > 1.2 ? 4 : 0)), pitch = 0.95;
  const tgt = [cam.x, 0, cam.z + (asp < 0.8 ? 0 : 0.5)], eye = [tgt[0], Math.sin(pitch) * d, tgt[2] + Math.cos(pitch) * d];
  try {
    R.camera(eye, tgt, 0.62, asp);
    R.light([tgt[0], 0, tgt[2] - 2], asp < 0.8 ? 24 : 28);
    updateDaylight();
    drawWorld();
    drawNightLights();
    R.render(skyNow());
    overlay();
    if (started) { hud(); checkLift(); }
  } catch (err) {
    if (!window.__azsRenderErrorShown) { window.__azsRenderErrorShown = true; showBootError('Ошибка отрисовки сцены', err); }
  }
}
let lastHud = '';
function hud() {
  const G = Game, s = G.s, g = G._guide;
  const key = [G.weeklyEvent().id, Math.floor(Platform.now() / 60000), s.level, s.xp, G.canSpin(), Object.keys(s.col).length, Math.floor(s.money), g ? g.why : '', Math.ceil(G.boost.speed), Math.ceil(G.boost.income), boostT <= 0, vipT <= 0, s.rating.toFixed(1), G.progress(), Math.round(s.tank), G.rush > 0, s.q && s.q.list.filter(x => x.done && !x.claimed).length, Object.keys(s.outfits).length, !!G.cars.some(c => c.vip), s.cars + s.served, Object.keys(s.ach).length, s.pass.got, JSON.stringify(s.grow)].join('|');
  paintOffice();
  if (key === lastHud) return; lastHud = key;
  $('m-val').textContent = fmt(s.money);
  $('hint').textContent = g && !officeOpen ? g.why : '';
  $('rate').textContent = '★ ' + s.rating.toFixed(1).replace('.', ',') + ' отзывы';
  const season = G.weeklyEvent();
  const weekEl = $('week-event');
  if (weekEl) {
    const now = new Date(Platform.now()), hh = String(now.getHours()).padStart(2, '0') + ':' + String(now.getMinutes()).padStart(2, '0');
    const phase = dayK < 0.15 ? '🌙' : dayK < 0.9 ? '🌅' : '☀️', tr = G.trafficMul();
    weekEl.textContent = season.short + (season.mult > 1 ? ' · +' + Math.round((season.mult - 1) * 100) + '%' : '') + ' · ' + phase + ' ' + hh + (tr >= 1.3 ? ' · час пик' : tr < 0.7 ? ' · ночь, машин мало' : '');
    weekEl.title = season.desc;
    const evKey = season.id + '|' + dayKey(Platform.now());
    if (started && s.evSeen !== evKey && season.id !== 'weekday') { s.evSeen = evKey; toast(season.short + ': ' + season.desc); }
  }
  const pr = G.progress(), nb = G.unlocks().filter(u => s.built[u.id]).length;
  $('pg-n').textContent = 'Развитие ' + nb + '/' + G.unlocks().length; $('pg-b').style.width = (pr * 100) + '%';
  $('pg-s').textContent = '★★★'.slice(0, Math.floor(pr * 3 + 0.001)) + '☆☆☆'.slice(0, 3 - Math.floor(pr * 3 + 0.001));
  const tk = s.tank / G.tankCap(); $('tank-g').style.width = (tk * 100) + '%'; $('tank').classList.toggle('low', tk < 0.25);
  $('rushb').hidden = !(G.rush > 0);
  const qn = s.q ? s.q.list.filter(x => x.done && !x.claimed).length : 0; $('q-badge').hidden = !qn; $('q-badge').textContent = qn;
  $('g-badge').hidden = !G.canGrow();
  $('lv-n').textContent = s.level; $('lv-b').style.width = Math.min(100, s.xp / xpNeed(s.level) * 100) + '%';
  $('wh-badge').hidden = !G.canSpin();
  const hireable = STAFF.filter(st => G.canHire(st) && s.money >= G.staffCost(st)).length;
  $('s-badge').hidden = !hireable; $('s-badge').textContent = hireable;
  const ps = G.passState(), pRdy = ps.ready + G.achReady();
  $('p-badge').hidden = !pRdy; $('p-badge').textContent = pRdy;
  if (ps.step > (window._pStep ?? ps.step)) toast('🗺️ Путевой лист: открыт шаг ' + ps.step + ' — ' + PASS_REW(ps.step - 1).name);
  window._pStep = ps.step;
  const ar = G.achReady(); if (ar > (window._aR ?? ar)) toast('🏅 Новое достижение — заберите награду в «Сезоне»'); window._aR = ar;
  $('streak').hidden = !(s.streak && s.streak.n > 1); $('streak').textContent = '🔥 ' + (s.streak ? s.streak.n : 1) + ' дн. +' + G.streakBonus() + '%';
  $('c-badge').hidden = !(Object.keys(s.col).length > (s.seenCol || 0));
  Online.submit(onlineId(), Platform.name || '', s.name, s.total);
  if (s.name) Online.weeklySubmit(onlineId(), Platform.name || '', s.name, s.weekScore || 0);
  paintBoosts();
}

/* ================= запуск ================= */
(async () => {
  const fonts = document.fonts && document.fonts.ready ? Promise.race([document.fonts.ready, new Promise(r => setTimeout(r, 2500))]) : Promise.resolve();
  try { R = new Renderer(glc); }
  catch (e) { showBootError('Не удалось создать WebGL-контекст', e); return; }
  const mobile = /Android|iPhone|iPad|Mobile/i.test(navigator.userAgent);
  if (mobile) { quality.dpr = 1.25; }
  layout();
  try { Models.init(R); } catch (e) { showBootError('Не удалось создать игровые модели', e); return; }
  // SDK площадки не должен блокировать запуск одиночной игры.
  try { await Promise.race([Platform.init(fonts), new Promise(resolve => setTimeout(resolve, 9000))]); }
  catch (e) { console.warn('Платформенный SDK недоступен, запускаем локальный режим:', e); }
  Game.load(Platform.load());
  // вход в аккаунт Пикабу: берём облачный прогресс, если он дальше локального
  Platform.onAuth = () => {
    let c = null; try { c = Platform.sdk.storage.get('save'); } catch (e) { }
    if (c && c.v === 2 && (c.total || 0) > Game.s.total + 1) { Game.load(c); worldLoc = -1; toast('☁️ Прогресс загружен из аккаунта'); }
    else { persist(true); toast('☁️ Прогресс сохранён в аккаунте'); }
  };
  let saveErr = false;
  Platform.onSaveError = () => { if (!saveErr) { saveErr = true; toast('Не удалось сохранить в облако — прогресс сохранён на устройстве'); } };
  if (!Game.s.first) Game.s.first = Platform.now();
  Snd.setOn(Game.s.sound); Snd.musicOn = Game.s.music; paintToggles();
  NY = isNewYear(Platform.now());
  cam.x = Game.player.x; cam.z = Game.player.z;
  const away = Game.s.last ? (Platform.now() - Game.s.last) / 1000 : 0, sum = Game.offline(away);
  if (sum > 0) {
    const h = Math.floor(away / 3600), m = Math.floor(away / 60) % 60;
    const ps = Game.passState();
    showCard(`<h2>С возвращением!</h2><p>Заправка работала ${h ? h + ' ч ' : ''}${m} мин без вас и заработала:</p><div class="big">+${fmt(sum)}</div><p>🗺️ Путевой лист: шаг ${Math.min(ps.step + 1, PASS_N)} из ${PASS_N}${ps.ready ? ` · наград ждёт: ${ps.ready}` : ''}</p><p style="font-size:13px">Наймите заправщиков и кассира и купите «Ночную смену» в кабинете — без вас будет капать больше.</p>`,
      () => { Game.s.money += sum; persist(true); }, '▶ Забрать ×2', () => { Game.s.money += sum * 2; persist(true); toast('+' + fmt(sum * 2)); });
  }
  $('b-play').textContent = Game.s.total > 0 ? 'Продолжить' : 'Играть';
  if (Game.s.name) { $('t-name').hidden = false; $('t-name').textContent = 'АЗС «' + Game.s.name + '»'; }
  booted = true;
  $('load').classList.add('off');
  Analytics.init();
  window.addEventListener('beforeunload', () => { Analytics.end('pagehide'); persist(true); });
  document.addEventListener('visibilitychange', () => { if (document.hidden) Analytics.end('hidden'); else if (started) Analytics.start(); });
})();
