'use strict';
// Логика: машины, покупатели, игрок со стопкой, деньги, плашки, сотрудники, туалет, мусор,
// гриль и кофе, резервуар и бензовоз, автобус, VIP, рейтинг, задания, подарки, одежда.

const rgb = h => hexRGB(h);

const Game = {
  s: null, time: 0, events: [], fx: [],
  cars: [], people: [], traffic: [], serviceCars: [], serviceSpawnT: 5, piles: {}, staff: [], trash: [], snow: [], drops: [],
  spawnT: 1, trafT: 0, boost: { speed: 0, income: 0 }, rush: 0, rushT: 240, skates: null, skatesT: 90,
  busT: 40, tanker: null, serviceT: 0,

  fresh() {
    return {
      v: 2, loc: 0, money: 0, total: 0, built: { p0: true }, paid: {}, upg: {}, stock: {}, piles: {}, tut: {},
      sound: true, music: true, last: 0, served: 0, cars: 0, rating: 3.6, tank: 25, mach: { grill: 0, coffee: 0 }, disp: { hotdog: 0, coffee: 0 },
      wc: [0, 0], cafe: [0, 0, 0, 0], hotel: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], q: null, grow: {}, name: '', uid: '', xp: 0, level: 1, col: {}, wheel: { next: 0, extra: 1, ads: 0, day: 0 }, qDone: 0, cal: { day: 0, n: 0 }, outfit: 'base', outfits: { base: 1 }, first: 0, best: 0, locTotal: 0, prestige: 0, weekScore: 0, weekKey: '', streak: { n: 0, t: 0, best: 0 }, pass: { key: 0, base: 0, bonus: 0, got: 0, cups: 0 }, ach: {},
    };
  },
  load(d) {
    const s = Object.assign(this.fresh(), d && d.v === 2 ? d : {});
    for (const k of ['built', 'paid', 'upg', 'stock', 'piles', 'tut', 'outfits']) s[k] = s[k] || {};
    s.mach = Object.assign({ grill: 0, coffee: 0 }, s.mach); s.disp = Object.assign({ hotdog: 0, coffee: 0 }, s.disp);
    s.built.p0 = true; s.outfits.base = 1;
    if (!Array.isArray(s.cafe) || s.cafe.length < 4) s.cafe = [0, 0, 0, 0];
    const wd = new Date(); const ws = new Date(Date.UTC(wd.getUTCFullYear(), wd.getUTCMonth(), wd.getUTCDate() - ((wd.getUTCDay()+6)%7))).toISOString().slice(0,10);
    if (s.weekKey !== ws) { s.weekKey = ws; s.weekScore = 0; }
    s.col = s.col || {}; s.wheel = Object.assign({ next: 0, extra: 1, ads: 0, day: 0 }, s.wheel);
    if (!s.uid) s.uid = 'g' + Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
    if (s.built.reg && !s.built.shop) { s.built.shop = true; s.built.shop2 = true; }   // старые сохранения: магазин уже был
    if (s.built.grill && !s.built.cafe) s.built.cafe = true;
    if (s.built.cafe) s.built.grill = true;
    if (!Array.isArray(s.hotel)) s.hotel = []; while (s.hotel.length < 12) s.hotel.push(0);
    if (s.built.hwing) { s.built.floor2 = true; delete s.built.hwing; }   // старое «крыло» стало вторым этажом
    s.grow = s.grow || {};
    for (const k in s.piles) s.money += s.piles[k] || 0;   // раньше деньги копились в стопках
    s.piles = {};
    s.streak = Object.assign({ n: 0, t: 0, best: 0 }, s.streak); s.pass = Object.assign({ key: 0, base: 0, bonus: 0, got: 0, cups: 0 }, s.pass); s.ach = s.ach || {};
    this.s = s;
    this.reset();
  },
  reset() {
    this.cars = []; this.people = []; this.staff = []; this.serviceCars = []; this.serviceSpawnT = 4; this.fx = []; this.piles = {}; this.trash = []; this.snow = []; this.drops = [];
    this.tanker = null; this.serviceT = 0; this.seasonSeen = this.season(); this.seasonFxT = 0; this.s.tankerComing = false; this.seats = {}; this.spots = {}; this.guests = {}; this.hotT = 6;
    this.layout();
    const o = this.outfit();
    this.player = this.person({ x: L.doorX, z: -3.2, role: 'player', look: { kind: 'worker', shirt: o.shirt, pants: o.pants, skin: '#f6d2b0', hair: '#6a4426', acc: o.acc, hairStyle: 'short' } });
    for (const id of ['cash', 'att1', 'att2', 'load', 'cook', 'clean', 'maid']) if (this.s.built[id]) this.hire(id);
    this.bag = null; this.bagT = 60;
    this.spawnT = 0.5;
  },
  // пристройка меняет размер магазина
  layout() { hotelWing(!!this.s.built.hwing); L.shopZ1 = this.s.built.ext ? 13.5 : this.s.built.shop2 ? 9.5 : 6.0; L.shopX0 = this.s.built.shop2 ? -9 : -6; },
  // базовая награда растёт вместе с заправкой
  rewardBase() { return FUEL_PRICE * this.mult * (1 + 7 * this.progress()); },
  qlen() { return L.shopZ1 > 7 ? QUEUE.length : 4; },
  // опыт владельца и уровни
  addXp(n) {
    const s = this.s; s.xp += n;
    while (s.xp >= xpNeed(s.level)) {
      s.xp -= xpNeed(s.level); s.level++;
      const reward = Math.round(this.rewardBase() * 1.5 * (1 + s.level * 0.1));
      if (s.level % 3 === 0) s.wheel.extra++;
      if (s.level >= 10) this.unlockOutfit('boss');
      this.events.push({ kind: 'levelUp', level: s.level, reward });
    }
  },
  // коллекция машин
  collect(kind) {
    const s = this.s; if (s.col[kind] || !COLLECTION.some(c => c.k === kind)) return;
    s.col[kind] = 1;
    const c = COLLECTION.find(x => x.k === kind), v = Math.round(this.rewardBase() * 1.5 * (1 + (c.rare || 0) * 3));
    s.money += v;
    this.events.push({ kind: 'newCar', c, v });
  },
  // колесо удачи
  freeSpinIn() { return Math.max(0, this.s.wheel.next - Platform.now()); },
  canSpin() { return this.s.wheel.extra > 0 || this.freeSpinIn() <= 0; },
  spin() {
    const w = this.s.wheel;
    if (w.extra > 0) w.extra--; else w.next = Platform.now() + WHEEL_FREE_H * 3600e3;
    return this.wheelIndex();
  },
  wheelIndex() { const wts = [24, 14, 12, 12, 24, 8, 4, 2]; let r = Math.random() * wts.reduce((a, b) => a + b); for (let i = 0; i < wts.length; i++) { r -= wts[i]; if (r <= 0) return i; } return 0; },
  wheelPrize(i) {
    const W = WHEEL[i], s = this.s;
    if (W.t === 'money') { const v = Math.round(this.rewardBase() * 0.6 * W.k); s.money += v; return '+' + fmt(v); }
    if (W.t === 'speed') { this.boost.speed = 90; return 'Ролики на 90 секунд'; }
    if (W.t === 'income') { this.boost.income = 120; return 'Двойной доход на 2 минуты'; }
    if (W.t === 'vip') { this.callVip(); return 'VIP-гость уже едет'; }
    const locked = OUTFITS.filter(o => !s.outfits[o.id] && o.id !== 'santa');
    if (locked.length) { const o = pick(locked); this.unlockOutfit(o.id); return 'Новая форма: ' + o.name; }
    const v = Math.round(this.rewardBase() * 6); s.money += v; return '+' + fmt(v);
  },
  pumpLvl() { return (this.s.built.pu1 ? 1 : 0) + (this.s.built.pu2 ? 1 : 0); },
  renLvl() { return (this.s.built.ren1 ? 1 : 0) + (this.s.built.ren2 ? 1 : 0); },
  outfit() { return OUTFITS.find(o => o.id === this.s.outfit) || OUTFITS[0]; },
  setOutfit(id) {
    if (!this.s.outfits[id]) return;
    this.s.outfit = id; const o = this.outfit(), P = this.player;
    Object.assign(P.look, { shirt: o.shirt, pants: o.pants, acc: o.acc });
    P.col = this.colors(P.look);
  },
  unlockOutfit(id) { },   // гардероб убран
  // Мягкое масштабирование сохраняет рост экономики, но не разгоняет числа до бесконечности слишком быстро.
  get mult() { const n = Math.max(0, this.s.loc || 0); return Math.pow(1.35, Math.min(n, 80)) * Math.pow(1.08, Math.max(0, n - 80)); },
  get costMult() { const n = Math.max(0, this.s.loc || 0); return Math.pow(1.28, Math.min(n, 80)) * Math.pow(1.06, Math.max(0, n - 80)); },
  season() { const m = new Date(Platform.now ? Platform.now() : Date.now()).getMonth(); return m <= 1 || m === 11 ? 'winter' : m <= 4 ? 'spring' : m <= 7 ? 'summer' : 'autumn'; },
  locCfg() {
    const season = this.season();
    // не больше 4 разных товаров: на складе 4 поддона
    const goods = season === 'winter' ? ['chips','anti','candy','anti','toy','candy','toy'] : season === 'summer' ? ['water','ice','chips','ice','toy','water','toy'] : season === 'autumn' ? ['chips','oil','chips','oil','toy','water','toy'] : ['chips','water','candy','water','toy','candy','toy'];
    return { goods, snow: season === 'winter', desc: 'Сезонное оформление и ассортимент' };
  },
  theme() { return THEMES.find(t => t.id === this.season()) || THEMES[1]; },
  // События по настоящему календарю (местная дата игрока): праздники, сезоны, выходные
  weeklyEvent() {
    const now = new Date(Platform.now ? Platform.now() : Date.now());
    if (this._evT && now - this._evT < 30000) return this._ev;
    this._evT = now; this._ev = realEvent(now);
    return this._ev;
  },
  // погода на сегодня: одна на весь день, как у всех игроков (по дате), с вероятностями по сезону
  weather() {
    const now = new Date(Platform.now ? Platform.now() : Date.now()), key = now.getFullYear() * 400 + now.getMonth() * 32 + now.getDate();
    const r = hashN(key * 7 + 3), se = this.season();
    if (se === 'winter') return r < 0.55 ? 'snow' : 'clear';
    if (se === 'autumn') return r < 0.45 ? 'rain' : r < 0.6 && now.getMonth() === 10 ? 'snow' : 'cloudy';
    if (se === 'spring') return r < 0.3 ? 'rain' : 'cloudy';
    return r < 0.15 ? 'rain' : 'clear';
  },
  // поток машин по настоящим часам: ночью тихо, утром и вечером час пик
  trafficMul() { return hourTraffic(new Date(Platform.now ? Platform.now() : Date.now())); },
  lvl(id) { return this.s.upg[id] || 0; },
  upCost(u) { return Math.round(u.base * Math.pow(u.k, this.lvl(u.id)) * this.costMult / 5) * 5; },
  cost(u) { return Math.round(u.cost * this.costMult / 5) * 5; },
  padName(u) { return u.shelf != null ? 'Полка: ' + GOODS[this.shelfType(u.shelf)].name.toLowerCase() : u.name; },
  shelfType(i) { return this.locCfg().goods[i]; },
  // доход: топливо и магазин улучшаются раздельно
  income(v, kind) {
    const event = this.weeklyEvent();
    const seasonal = event.kinds.includes('all') || event.kinds.includes(kind) ? event.mult : 1;
    const star = 1 + 0.2 * this.stars(kind);
    if (kind === 'hotel') return v * this.mult * (1 + 0.10 * (this.s.prestige || 0)) * (1 + 0.25 * this.lvl('hprice')) * (this.boost.income > 0 ? 2 : 1) * seasonal * star * this.retK() * this.growK(kind);
    const up = kind === 'fuel' ? this.lvl('fprice') : this.lvl('sprice');
    const prestige = 1 + 0.10 * (this.s.prestige || 0);
    const bld = kind === 'fuel' ? 1 + 0.25 * this.pumpLvl() : 1 + 0.2 * (this.s.built.ren1 ? 1 : 0) + 0.1 * (this.s.built.ext ? 1 : 0);
    return v * this.mult * prestige * (1 + 0.2 * up) * bld * (this.boost.income > 0 ? 2 : 1) * (this.rush > 0 ? 1.5 : 1) * seasonal * star * this.retK() * this.growK(kind);
  },
  cap() { return 5 + 2 * this.lvl('cap') + (this.boost.speed > 0 ? 4 : 0); },
  pspeed() { return 5.0 * (1 + 0.12 * this.lvl('speed')) * (this.boost.speed > 0 ? 1.6 : 1); },
  fuelTime() { return 2.4 * Math.pow(0.8, this.lvl('fuel')) * Math.pow(0.8, this.pumpLvl()); },
  sspeed() { return 1 + 0.15 * this.lvl('staff'); },
  shelfCap() { return 8 + 2 * this.lvl('shelf'); },
  tankCap() { return 25 + 15 * this.lvl('tank'); },
  pumps() { const r = []; for (let i = 0; i < 6; i++) if (this.s.built['p' + i]) r.push(i); return r; },
  shelves() { const r = []; SHELF_POS.forEach((p, i) => { if (this.s.built['sh' + i]) r.push({ id: 'sh' + i, type: this.shelfType(i), x: p[0], z: p[1] }); }); return r; },
  goodsTypes() { return [...new Set(this.locCfg().goods)]; },
  pallets() { const t = this.goodsTypes().slice(0, PALLET_POS.length); return t.map((type, i) => ({ type, x: PALLET_POS[i][0], z: PALLET_POS[i][1] })).filter(p => this.shelves().some(s => s.type === p.type)); },
  shopOpen() { return this.s.built.reg && this.shelves().length > 0; },
  // список открытий текущего цикла: базовые постройки, затем модернизации этого цикла, затем «Развитие сети»
  unlocks() {
    const c = this.s.loc || 0, base = UNLOCKS.filter(u => u.id !== 'next'), next = UNLOCKS.find(u => u.id === 'next');
    if (c < 1) return UNLOCKS;
    const mods = MOD_SPOTS.filter(m => this.s.built[m.need]).map(m => ({ id: 'm' + c + '_' + m.k, name: m.name + ': уровень ' + (this.stars(m.k) + 2), cost: m.cost, pos: m.pos, w: 2.4, d: 1.2, area: true, mod: m.k, up: '+20% к доходу (' + m.name.toLowerCase() + ')' }));
    return [...base, ...mods, next];
  },
  stars(k) { return (this.s.stars && this.s.stars[k]) || 0; },
  progress() { const U = this.unlocks(); const n = U.filter(u => this.s.built[u.id]).length; return n / U.length; },

  pile(id, x, z) { this.piles[id] = { id, x, z, v: 0 }; },
  addMoney(pileId, v, x, z) { this.earn(v, x, z); },
  rate(d) { this.s.rating = clamp(this.s.rating + d * 0.06, 1, 5); },
  quest(id, n) {
    const q = this.s.q; if (!q) return;
    for (const t of q.list) if (t.id === id && !t.done) { t.p = Math.min(t.need, t.p + (n || 1)); if (t.p >= t.need) { t.done = true; this.events.push({ kind: 'questDone', t }); } }
  },

  colors(look) { return { paint: rgb(look.shirt), pants: rgb(look.pants), skin: rgb(look.skin), hair: rgb(look.hair), acc: rgb(look.acc) }; },
  person(o) {
    const p = Object.assign({ x: 0, z: 0, ry: 0, path: [], speed: 2.6, t: Math.random() * 10, carry: [], moving: false, state: 'idle', bubble: null }, o);
    if (!p.look) {
      const fem = Math.random() < 0.45;
      p.look = { kind: fem ? 'f' : pick(['m', 'm', 'cap', 'beard', 'glasses']), shirt: pick(SHIRTS), pants: pick(PANTS), skin: pick(SKINS), hair: pick(HAIRS), acc: pick(SHIRTS) };
    }
    p.col = this.colors(p.look);
    this.people.push(p);
    return p;
  },
  hire(id) {
    const c = { cash: '#2f7bd0', load: '#f2a91c', cook: '#f6f6f6', clean: '#6b4fd0', maid: '#e0607e' }[id] || '#2fae6a';
    const look = { kind: id === 'cook' ? 'chef' : 'worker', shirt: c, pants: '#2b2f3a', skin: pick(SKINS), hair: pick(HAIRS), acc: c };
    const at = (STAFF.find(u => u.id === id) || { home: [0, -4] }).home;
    const p = this.person({ x: at[0], z: at[1], role: 'staff', job: id, look, speed: 3.4 });
    p.home = at.slice();
    this.staff.push(p);
  },

  /* ================= плашки ================= */
  pads() {
    const r = [];
    for (const u of this.unlocks()) { if (this.s.built[u.id]) continue; r.push(u); if (r.length >= 2 || u.big) break; }
    return r;
  },
  build(u) {
    const s = this.s;
    s.built[u.id] = true; delete s.paid[u.id];
    if (u.shelf != null) s.stock[u.id] = 3;
    if (u.id === 'shop') { s.built.reg = true; this.layout(); }
    if (u.id === 'shop2') this.layout();
    this.addXp(4);
    if (u.id === 'cafe') { s.built.grill = true; s.disp.hotdog = 2; }
    if (u.mod) { s.stars = s.stars || {}; s.stars[u.mod] = (s.stars[u.mod] || 0) + 1; }
    if (u.staff) this.hire(u.id);
    if (u.id === 'bus') this.busT = 8;
    if (u.id === 'ext') this.layout();
    if (u.id === 'ren1' || u.id === 'ren2') this.rate(6);
    this.events.push({ kind: 'built', u });
    if (u.id === 'next') this.events.push({ kind: 'nextLoc' });
  },
  nextLocation() {
    // Бесконечный цикл развития на одной карте: ничего не сбрасываем и не переносим игрока.
    const s = this.s;
    s.loc = (s.loc || 0) + 1;
    s.prestige = (s.prestige || 0) + 1;
    s.built.next = false;
    delete s.paid.next;
    for (const k of Object.keys(s.built)) if (/^m\d+_/.test(k)) delete s.built[k];   // модернизации прошлого цикла уже учтены в звёздах
    for (const k of Object.keys(s.paid)) if (/^m\d+_/.test(k)) delete s.paid[k];
    const reward = Math.round(250 * this.mult);
    s.money += reward;
    this.addXp(25);
    this.events.push({ kind: 'networkMilestone', rank: s.prestige, reward });
  },

  /* ================= машины ================= */
  spawnCar(i, kind) {
    const px = PUMP_X[i], rz = L.roadZ + 1.8;
    if (!kind) {
      const r = Math.random(), late = this.progress() > 0.15 || this.s.loc > 0;
      kind = late && r < 0.025 ? 'sport' : late && r < 0.06 ? 'retro' : late && r < 0.095 ? 'camper' : late && r < 0.105 ? 'limo' : r < 0.23 ? 'taxi' : pick(CAR_KINDS);
    }
    const path = [[L.inX - 16, rz], [L.inX - 5, rz], [L.inX - 1, L.laneZ + 0.2], [px - 3.4, L.laneZ], [px - 0.9, L.parkZ - 0.25], [px, L.parkZ]];
    const c = { pump: i, x: L.inX - 16, z: rz, ry: Math.PI / 2, path, speed: 0, vmax: 11, state: 'in', fuel: 0, kind, color: rgb(kind === 'taxi' ? '#ffcc2a' : kind === 'limo' ? '#15161a' : pick(CAR_COLORS)), wait: 0, driver: null, bob: Math.random() * 6, blockT: 0 };
    if (kind === 'limo') { c.vip = true; c.len = 5.2; }
    if (kind === 'camper') c.len = 5.6;
    if (kind === 'sport' || kind === 'retro' || kind === 'camper') c.rare = true;
    this.cars.push(c);
    return c;
  },
  // выезд: сразу по диагонали на полосу, не упираясь в машину у соседней колонки
  carLeave(c, angry) {
    const px = PUMP_X[c.pump], rz = L.roadZ + 1.8;
    c.path = [[px + 1.2, L.parkZ - 1.5], [px + 3.0, L.laneZ], [L.outX, L.laneZ], [L.outX + 4, rz], [80, rz]];
    c.state = 'out'; c.angry = angry;
  },
  carAt(i) { return this.cars.find(c => c.pump === i && c.state !== 'out'); },
  pumpFree(i) { return !this.cars.some(c => c.pump === i && (c.state !== 'out' || dist(c.x, c.z, PUMP_X[i], L.parkZ) < 6)); },
  moveVehicle(c, dt) {
    if (!c.path.length) return;
    const [tx, tz] = c.path[0], d = dist(c.x, c.z, tx, tz), rev = c.path[0][2] === 'rev';
    const fx = (tx - c.x) / (d || 1), fz = (tz - c.z) / (d || 1);
    let block = false;
    const merging = q => q.state === 'out' && q.z > L.laneZ + 0.7 && q.z < L.pumpZ;
    const cm = merging(c);
    for (const o of this.cars.concat(this.traffic)) if (o !== c) {
      const dx = o.x - c.x, dz = o.z - c.z, ahead = dx * fx + dz * fz, side = Math.abs(dx * fz - dz * fx);
      const len = (c.len || 4.4) / 2 + (o.len || 4.4) / 2 + 0.4;
      if (ahead > 0 && ahead < len && side < 1.5 && !(merging(o) && !cm)) block = true;
      if (cm && o.state === 'in' && o.speed > 1.5 && Math.abs(o.z - L.laneZ) < 0.9 && c.x - o.x > -1 && c.x - o.x < 8) block = true;
    }
    // страховка от вечной пробки: если стоим долго — проезжаем
    c.blockT = block ? c.blockT + dt : 0;
    if (c.blockT > 3.5) block = false;
    const last = c.path.length === 1 && (c.state === 'in' || c.state === 'busIn' || c.state === 'tIn');
    const brake = last ? Math.min(1, d / 5) : 1;
    c.speed = block ? Math.max(0, c.speed - dt * 30) : Math.min(c.vmax * Math.max(0.25, brake) * (rev ? 0.35 : 1), c.speed + dt * 9);
    if (d < 0.25 + c.speed * dt) {
      c.x = tx; c.z = tz; c.path.shift();
      if (!c.path.length) c.arrived = true;
    } else {
      if (!rev) {
        const want = Math.atan2(tx - c.x, tz - c.z);
        let da = want - c.ry; while (da > Math.PI) da -= Math.PI * 2; while (da < -Math.PI) da += Math.PI * 2;
        c.ry += da * Math.min(1, dt * 6);
      }
      c.x += fx * c.speed * dt; c.z += fz * c.speed * dt;
    }
  },
  spawnInterval() { return (2.4 + Math.random() * 2.4 - Math.min(1.2, this.pumps().length * 0.15)) / (0.75 + this.s.rating * 0.1) / (this.rush > 0 ? 2 : 1) / (this.s.built.ren2 ? 1.2 : 1) / this.trafficMul() / (this.weeklyEvent().spawn || 1) / (1 + Math.min(1, 0.05 * this.growLvl('gt'))); },
  updateCars(dt) {
    const s = this.s;
    this.spawnT -= dt;
    const free = this.pumps().filter(i => this.pumpFree(i));
    if (this.spawnT <= 0 && free.length) { this.spawnCar(pick(free)); this.spawnT = this.spawnInterval(); }
    for (const c of this.cars) {
      c.bob += dt;
      this.moveVehicle(c, dt);
      if (c.arrived && c.state === 'in') { c.arrived = false; c.state = 'wait'; c.speed = 0; c.ry = Math.PI / 2; c.wait = 0; }
      if (c.kind === 'bus') this.updateBus(c, dt);
      if (c.kind === 'tanker') this.updateTanker(c, dt);
      if (c.state === 'wait') {
        c.wait += dt;
        const [sx, sz] = SERVE(c.pump);
        const who = [this.player, ...this.staff.filter(p => p.job === 'att1' || p.job === 'att2')].find(p => dist(p.x, p.z, sx, sz) < 1.15 && !p.moving);
        c.fueler = null; c.dry = s.tank <= 0;
        if (who && !c.dry) {
          c.fuel += dt / this.fuelTime() * (who.role === 'staff' ? this.sspeed() * 0.85 : 1) * (c.kind === 'taxi' ? 1.3 : 1);
          c.fueler = who; c.wait = Math.min(c.wait, 30);
          if (who === this.player) s.tut.fuel = 1;
        }
        if (c.wait > 16 && !c.honked) { c.honked = true; this.events.push({ kind: 'honk', c }); }
        if (c.fuel >= 1) {
          s.tank = Math.max(0, s.tank - 1);
          let v = this.income(FUEL_PRICE + c.pump * 4, 'fuel');
          const fast = c.wait < 10;
          if (c.kind === 'taxi') v *= fast ? 1.8 : 1.2;
          if (c.kind === 'sport') v *= 3; else if (c.rare) v *= 2;
          this.collect(c.kind); this.addXp(c.rare ? 3 : 1);
          if (s.rating >= 4.5 && Math.random() < 0.25) v *= 1.3;
          this.earn(v, c.x, c.z, 2.2);
          if (fast) { this.rate(0.4); this.quest('fast'); if (Math.random() < 0.3) this.fx.push({ kind: 'pop', x: c.x, y: 3.0, z: c.z, text: '😊', t: 0 }); }
          else if (c.wait > 25) this.rate(-0.5);
          if (c.vip) this.vipTrail(c, v);
          this.events.push({ kind: 'fuel' }); s.cars++; this.quest('fuel');
          c.state = 'paid';
          const r = Math.random();
          if (s.built.wc && r < 0.25) this.driverOut(c, true);
          else if (c.kind !== 'taxi' && this.shopOpen() && r < 0.7) this.driverOut(c, false);
          else this.carLeave(c, false);
        } else if (c.wait > (c.kind === 'taxi' ? 22 : 45)) {
          this.carLeave(c, true); this.rate(-2);
          this.fx.push({ kind: 'pop', x: c.x, y: 2.6, z: c.z, text: '😡', t: 0 });
        }
      }
      if (c.state === 'shop' && c.driver && c.driver.state === 'gone') { c.driver = null; this.carLeave(c, false); }
    }
    this.cars = this.cars.filter(c => c.path.length || (c.state !== 'out' && c.state !== 'gone'));
    // попутный поток
    this.trafT -= dt;
    if (this.trafT <= 0) {
      this.trafT = 1.5 + Math.random() * 3;
      const d = Math.random() < 0.5 ? 1 : -1, z = L.roadZ + (d > 0 ? 1.8 : -1.8);
      const kind = Math.random() < 0.12 ? 'truck' : pick(CAR_KINDS);
      this.traffic.push({ x: d > 0 ? -80 : 80, z, ry: d > 0 ? Math.PI / 2 : -Math.PI / 2, d, sp: 12 + Math.random() * 6, kind, len: kind === 'truck' ? 8 : 4.4, color: rgb(pick(CAR_COLORS)), bob: 0 });
    }
    const all = this.traffic.concat(this.cars);
    for (const c of this.traffic) {
      let v = c.sp;
      for (const o of all) if (o !== c && Math.abs(o.z - c.z) < 1.5) { const ahead = (o.x - c.x) * c.d; if (ahead > 0 && ahead < 5 + (c.len + (o.len || 4.4)) / 2) v = Math.min(v, (o.speed != null ? o.speed : o.v != null ? o.v : o.sp) * 0.9); }
      c.v = lerp(c.v == null ? v : c.v, v, Math.min(1, dt * 4)); c.x += c.d * c.v * dt; c.bob += dt;
    }
    this.traffic = this.traffic.filter(c => Math.abs(c.x) < 85);
  },
  // VIP оставляет дорожку денег
  vipTrail(c, v) {
    for (let i = 0; i < 14; i++) {
      const a = i / 14 * Math.PI * 2, r = 1.2 + (i % 3) * 0.7;
      this.drops.push({ x: clamp(c.x + Math.cos(a) * r * 1.6, -21, 21), z: clamp(L.pumpZ + 1.6 + Math.sin(a) * r * 0.8 + 0.8, L.pumpZ + 0.9, L.shopZ0 - 0.6), v: v * 0.45, t: Math.random() * 6 });
    }
    this.events.push({ kind: 'vipPaid' });
  },
  callVip() {
    const free = this.pumps().filter(i => this.pumpFree(i));
    const i = free.length ? free[0] : this.pumps()[0];
    if (!this.pumpFree(i)) { const c = this.carAt(i); if (c && c.state === 'wait') this.carLeave(c, false); }
    const c = this.spawnCar(i, 'limo');
    return c;
  },

  /* ================= автобус ================= */
  spawnBus() {
    const rz = L.roadZ + 1.8;
    const b = { pump: -1, kind: 'bus', len: 9, x: -80, z: rz, ry: Math.PI / 2, speed: 0, vmax: 9, state: 'busIn', color: rgb(pick(['#2f7bd0', '#e8463a', '#2fae6a', '#f2a91c'])), bob: 0, blockT: 0,
      path: [[L.inX - 8, rz], [L.busX + 0.2, L.laneZ + 0.6], [L.busX, L.busZ - 4], [L.busX, L.busZ]] };
    this.cars.push(b);
  },
  updateBus(b, dt) {
    if (b.state === 'busIn' && b.arrived) {
      b.arrived = false; b.state = 'busStop'; b.speed = 0; b.ry = 0; b.left = 0; b.t = 0;
      const n = 4 + Math.floor(Math.random() * 4);
      b.pax = [];
      for (let i = 0; i < n; i++) {
        const p = this.person({ x: L.busX + 1.4, z: L.busZ + (i - n / 2) * 0.25, role: 'cust', car: b, speed: 3.0 });
        p.delay = i * 0.45; p.state = 'busOut'; b.pax.push(p);
      }
      this.quest('bus'); this.events.push({ kind: 'bus' }); this.collect('bus');
    }
    if (b.state === 'busStop') {
      b.t += dt;
      for (const p of b.pax) if (p.state === 'busOut') { p.delay -= dt; if (p.delay <= 0) this.custStart(p, this.s.built.wc && Math.random() < 0.4); }
      const back = b.pax.every(p => p.state === 'gone');
      if (back || b.t > 75) {
        for (const p of b.pax) p.state = 'gone';
        b.state = 'out';
        b.path = [[L.busX, L.laneZ + 1.2, 'rev'], [L.inX + 4, L.laneZ], [L.outX, L.laneZ], [L.outX + 4, L.roadZ + 1.8], [80, L.roadZ + 1.8]];
      }
    }
  },

  /* ================= резервуар и бензовоз ================= */
  orderTanker() {
    if (this.s.tankerComing) return;
    this.s.tankerComing = true;
    const rz = L.roadZ + 1.8;
    this.cars.push({ pump: -1, kind: 'tanker', len: 7.5, x: -80, z: rz, ry: Math.PI / 2, speed: 0, vmax: 10, state: 'tIn', color: rgb('#f2f2f2'), bob: 0, blockT: 0,
      path: [[L.inX - 8, rz], [L.inX - 1, L.laneZ + 0.2], [L.tankerX, L.laneZ]] });
    this.events.push({ kind: 'tanker' });
  },
  updateTanker(c, dt) {
    if (c.state === 'tIn' && c.arrived) { this.collect('tanker'); c.arrived = false; c.state = 'refill'; c.t = 0; c.speed = 0; c.ry = Math.PI / 2; }
    if (c.state === 'refill') {
      c.t += dt;
      this.s.tank = Math.min(this.tankCap(), this.s.tank + dt * this.tankCap() / 5);
      if (c.t > 5) { this.s.tankerComing = false; c.state = 'out'; c.path = [[L.outX, L.laneZ], [L.outX + 4, L.roadZ + 1.8], [80, L.roadZ + 1.8]]; this.events.push({ kind: 'tankFull' }); }
    }
  },

  /* ================= покупатели ================= */
  // дописать к пути маршрут до точки (через двери, в обход зданий)
  go(p, tx, tz) { const l = p.path.length ? p.path[p.path.length - 1] : [p.x, p.z]; p.path.push(...this.route(l[0], l[1], tx, tz)); },
  driverOut(c, wc) {
    const p = this.person({ x: c.x - 0.4, z: L.parkZ + 1.05, role: 'cust', car: c, speed: 3.2 });
    c.driver = p; c.state = 'shop';
    p.path = [[PUMP_X[c.pump] + 2.1, L.parkZ + 1.1], [PUMP_X[c.pump] + 2.1, L.pumpZ + 1.4]];
    this.custStart(p, wc);
  },
  // план гостя: туалет, магазин, кафе — в любом сочетании
  custStart(p, wc) {
    p.got = []; p.want = []; p.plan = [];
    if (wc && this.s.built.wc) p.plan.push('wc');
    if (this.shopOpen() && (!wc || Math.random() < 0.6)) {
      const types = [...new Set(this.shelves().map(s => s.type))];
      const n = Math.random() < 0.55 ? 1 : 2;
      for (let i = 0; i < n; i++) { let r = Math.random() * types.reduce((a, t) => a + GOODS[t].w, 0); for (const t of types) { r -= GOODS[t].w; if (r <= 0) { p.want.push(t); break; } } }
      if (p.want.length) p.plan.push('shop');
    }
    if (this.s.built.cafe && Math.random() < (p.plan.length ? 0.4 : 0.65)) p.plan.push('cafe');
    this.nextStep(p);
  },
  nextStep(p) {
    const st = p.plan.shift();
    if (st === 'wc') return this.toWc(p);
    if (st === 'shop') return this.enterShop(p);
    if (st === 'cafe') return this.toCafe(p);
    this.custExit(p);
  },
  toWc(p) {
    const k = this.s.wc[0] <= this.s.wc[1] ? 0 : 1, [cx, cz] = WC.cabins[k];
    p.cabin = k; p.state = 'toWc'; p.wait = 0;
    this.go(p, cx, cz - 0.9); p.path.push([cx, cz]);
  },
  afterWc(p) {
    p.state = 'walk'; p.hide = false;
    const [cx, cz] = WC.cabins[p.cabin];
    p.path = [[cx, cz - 1.0]];
    this.nextStep(p);
  },
  enterShop(p) {
    this.go(p, L.doorX, L.shopZ0 - 1.2); p.path.push([L.doorX, L.shopZ0 + 1.6]);
    this.nextShelf(p);
  },
  nextShelf(p) {
    const t = p.want[p.got.length];
    if (!t) return this.toQueue(p);
    const sh = this.shelves().filter(s => s.type === t).sort((a, b) => (this.s.stock[b.id] || 0) - (this.s.stock[a.id] || 0))[0];
    if (!sh) { p.got.push(null); return this.nextShelf(p); }
    p.shelf = sh;
    const zz = sh.z + 1.05;
    p.path.push([L.doorX, zz], [sh.x + (Math.random() - 0.5) * 1.2, zz]);
    p.state = 'toShelf'; p.wait = 0;
  },
  toQueue(p) {
    p.shelf = null; p.state = 'toQueue';
    const last = p.path.length ? p.path[p.path.length - 1] : [p.x, p.z];
    p.path.push([L.doorX + 0.4, last[1]]);
    p.qi = -1;
  },
  queue() { return this.people.filter(p => p.role === 'cust' && p.qi >= 0).sort((a, b) => a.qi - b.qi); },
  regServer() { return [this.player, ...this.staff.filter(s => s.job === 'cash')].find(p => dist(p.x, p.z, ...REG.serve) < 1.1 && !p.moving); },
  leaveQueue(p) {
    const old = p.qi; p.qi = -1;
    if (old >= 0) for (const q of this.people) if (q.role === 'cust' && q.qi > old) { q.qi--; q.path = [QUEUE[Math.min(q.qi, this.qlen() - 1)].slice()]; q.state = 'toQueue'; }
  },
  leaveShop(p) {
    this.leaveQueue(p); p.state = 'walk';
    p.path.push([2.6, 2.45], [L.doorX + 0.6, 0.4], [L.doorX, L.shopZ0 + 0.4], [L.doorX, L.shopZ0 - 1.2]);
    this.nextStep(p);
  },
  // доход сразу на баланс; всплывающая сумма над местом, где заработали
  earn(v, x, z, y) {
    const s = this.s; s.money += v; s.total += v; s.weekScore = (s.weekScore || 0) + v; s.locTotal += v; s.tut.money = 1;
    this.quest('money', v); this.events.push({ kind: 'coin' });
    if (x != null) this.fx.push({ kind: 'pop', x, y: y || 2.2, z, text: '+' + fmtShort(v), t: 0, col: '#2fae6a' });
  },
  updateCustomers(dt) {
    const s = this.s;
    for (const p of this.people) if (p.role === 'cust' && p.state === 'toQueue' && p.qi < 0 && !p.path.length) {
      p.qi = this.people.filter(q => q.role === 'cust' && q.qi >= 0).length;
      p.path = [QUEUE[Math.min(p.qi, this.qlen() - 1)].slice()];
    }
    for (const p of this.people) {
      if (p.role !== 'cust') continue;
      if (p.state === 'toWc' && !p.path.length) {
        if (s.wc[p.cabin] >= 3) { p.bubble = 'wc'; p.wait += dt; if (p.wait > 6) { this.rate(-1); p.bubble = null; this.fx.push({ kind: 'pop', x: p.x, y: 2.5, z: p.z, text: '🤢', t: 0 }); this.afterWc(p); } }
        else { p.state = 'inWc'; p.hide = true; p.wt = 2.2; p.bubble = null; }
      }
      if (p.state === 'inWc') { p.wt -= dt; if (p.wt <= 0) { s.wc[p.cabin]++; this.rate(0.3); this.afterWc(p); } }
      if (p.state === 'toShelf' && !p.path.length) {
        p.wait += dt; p.ry = Math.PI;
        const st = s.stock[p.shelf.id] || 0;
        if (st > 0 && p.wait > 0.35) { s.stock[p.shelf.id] = st - 1; p.got.push(p.shelf.type); p.carry.push(p.shelf.type); p.bubble = null; this.nextShelf(p); }
        else if (st <= 0) {
          p.bubble = p.shelf.type;
          if (p.wait > 14) { p.got.push(null); p.bubble = null; this.rate(-1); this.fx.push({ kind: 'pop', x: p.x, y: 2.5, z: p.z, text: '😞', t: 0 }); this.nextShelf(p); }
        }
      }
      if (p.state === 'toQueue' && !p.path.length && p.qi >= 0) { p.state = 'queue'; p.ct = 0; p.qw = 0; }
      if (p.state === 'queue') {
        p.ry = Math.PI; p.qw += dt;
        if (p.qi === 0) {
          const items = p.got.filter(Boolean);
          if (!items.length) { this.leaveShop(p); continue; }
          if (this.regServer()) {
            p.ct += dt * (this.staff.some(x => x.job === 'cash' && dist(x.x, x.z, ...REG.serve) < 1.1) ? this.sspeed() : 1);
            if (p.ct > 0.45 + items.length * 0.3) {
              const v = this.income(items.reduce((a, t) => a + GOODS[t].price, 0), 'shop');
              this.earn(v, REG.x, REG.z, 2.1); s.served++; this.addXp(1);
              this.events.push({ kind: 'sale' }); this.quest('sell');
              this.rate(p.qw < 10 ? 0.2 : -0.4);
              s.tut.cash = 1;
              this.leaveShop(p);
            }
          }
        }
      }
      if (p.state === 'exit' && !p.path.length) {
        p.state = 'gone';
        if (p.car.kind !== 'walk' && Math.random() < 0.25 && this.trash.length < 10) this.dropTrash(p.x + (Math.random() - 0.5) * 2, p.z + (Math.random() - 0.5) * 1.5);
      }
    }
    this.people = this.people.filter(p => p.state !== 'gone' || p.role !== 'cust');
  },
  /* ================= кафе: стойка, кухня, столики ================= */
  tables() { const n = this.s.built.cafe2 ? 3 : this.s.built.cafe ? 2 : 0; return CAFE.tables.slice(0, n).map(([x, z], i) => ({ i, x, z, clean: [x, CAFE.aisle + 0.3] })); },
  freeSeat() {
    for (const t of this.tables()) {
      if (this.s.cafe[t.i] >= 2) continue;
      for (const k of [0, 1]) { const id = t.i * 2 + k; if (!this.seats[id]) return { t, k, id }; }
    }
    return null;
  },
  toCafe(p) {
    const free = CAFE.spots.findIndex((_, i) => !this.spots[i]);
    if (free < 0) return this.nextStep(p);
    this.spots[free] = p; p.spot = free; p.wait = 0;
    p.food = this.s.built.coffee && Math.random() < 0.45 ? 'coffee' : 'hotdog';
    this.go(p, CAFE.doorX, CAFE.z0 - 1.1); p.path.push([CAFE.doorX, CAFE.z0 + 0.6], CAFE.spots[free].slice());
    p.state = 'toCounter';
  },
  leaveCafe(p, fromSeat) {
    p.state = 'walk';
    if (fromSeat) {
      const t = fromSeat.t, back = fromSeat.k === 1;
      if (back) p.path.push([t.x + 1.55, t.z + 1.0], [t.x + 1.55, CAFE.aisle]); else p.path.push([t.x, CAFE.aisle]);
      p.path.push([CAFE.col, CAFE.aisle], [CAFE.col, 0.6]);
    }
    p.path.push([CAFE.doorX, CAFE.z0 + 0.6], [CAFE.doorX, CAFE.z0 - 1.1]);
    this.nextStep(p);
  },
  updateCafe(dt) {
    const s = this.s;
    for (const id in this.seats) { const q = this.seats[id]; if (q.state !== 'toSeat' && q.state !== 'eat') delete this.seats[id]; }
    for (const i in this.spots) { const q = this.spots[i]; if (q && q.state !== 'toCounter' && q.state !== 'counter') this.spots[i] = null; }
    for (const p of this.people) {
      if (p.role !== 'cust') continue;
      if (p.state === 'toCounter' && !p.path.length) { p.state = 'counter'; p.ry = 0; }
      if (p.state === 'counter') {
        p.wait += dt; p.ry = 0;
        const it = s.disp[p.food] > 0 ? p.food : s.disp.hotdog > 0 ? 'hotdog' : s.disp.coffee > 0 ? 'coffee' : null;
        if (it && p.wait > 0.5) {
          s.disp[it]--; p.bubble = null; this.spots[p.spot] = null;
          if (it === 'coffee') p.extra = 'cup'; else p.carry = ['hotdog'];
          this.earn(this.income(GOODS[it].price * 1.4, 'cafe'), DISPLAY.x, DISPLAY.z, 2.0);
          this.quest('food'); this.addXp(1); this.events.push({ kind: 'sale' });
          const seat = this.freeSeat();
          if (seat) {
            this.seats[seat.id] = p; p.seat = seat;
            const t = seat.t;
            p.path = [[CAFE.col, 0.6], [CAFE.col, CAFE.aisle]];
            if (seat.k === 0) p.path.push([t.x, CAFE.aisle], [t.x, t.z - 1.0]);
            else p.path.push([t.x + 1.55, CAFE.aisle], [t.x + 1.55, t.z + 1.0], [t.x, t.z + 1.0]);
            p.state = 'toSeat';
          } else this.leaveCafe(p);
        } else if (!it) {
          p.bubble = p.food;
          if (p.wait > 15) { p.bubble = null; this.spots[p.spot] = null; this.rate(-1); this.fx.push({ kind: 'pop', x: p.x, y: 2.5, z: p.z, text: '😞', t: 0 }); this.leaveCafe(p); }
        }
      }
      if (p.state === 'toSeat' && !p.path.length) { p.state = 'eat'; p.sit = true; p.et = 5 + Math.random() * 3; p.ry = p.seat.k ? Math.PI : 0; }
      if (p.state === 'eat') {
        p.et -= dt;
        if (p.et <= 0) {
          const seat = p.seat, t = seat.t;
          this.earn(this.income(10, 'cafe'), t.x, t.z, 2.0); this.addXp(1);
          s.cafe[t.i] = Math.min(2, s.cafe[t.i] + 1); this.rate(0.25);
          delete this.seats[seat.id]; p.seat = null; p.sit = false; p.extra = null; p.carry = [];
          this.leaveCafe(p, seat);
        }
      }
    }
  },
  /* ================= отель ================= */
  floors() { const b = this.s.built; return b.floor3 ? 3 : b.floor2 ? 2 : b.hotel ? 1 : 0; },
  rooms() { const b = this.s.built, r = []; if (!b.hotel) return r;
    for (let i = 0; i < 12; i++) { const f = Math.floor(i / 4), id = i < 2 ? 'hotel' : 'room' + (i + 1); if (!b[id] || (f === 1 && !b.floor2) || (f === 2 && !b.floor3)) continue; const x = HOTEL.beds[i % 4]; r.push({ i, x, z: HOTEL.bedZ, floor: f, foot: [x, HOTEL.bedZ - 1.35] }); }
    return r; },
  // путь с подъёмом на лифте: до лифта, смена этажа, дальше по этажу
  liftTo(p, floor, tx, tz) { if ((p.floor || 0) !== floor) { this.go(p, ...ELEV.zone); p.path.push([ELEV.zone[0], ELEV.zone[1], 'fl', floor]); } this.go(p, tx, tz); },
  _roomsOld() { const b = this.s.built; let n = b.hotel ? 2 : 0; for (let k = 3; k <= 8; k++) if (b['room' + k]) n = k; n = Math.min(n, HOTEL.beds.length); return HOTEL.beds.slice(0, n).map((x, i) => ({ i, x, z: HOTEL.bedZ, foot: [x, HOTEL.bedZ - 1.35] })); },
  updateHotel(dt) {
    const s = this.s; if (!s.built.hotel) return;
    for (const i in this.guests) { const q = this.guests[i]; if (q && q.state !== 'toRoom' && q.state !== 'sleep') this.guests[i] = null; }
    this.hotT = (this.hotT == null ? 6 : this.hotT) - dt;
    const frees = this.rooms().filter(r => !s.hotel[r.i] && !this.guests[r.i]), free = frees.length ? frees[Math.floor(Math.random() * frees.length)] : null;
    if (this.hotT <= 0 && free) {
      this.hotT = (16 + Math.random() * 12) / (0.7 + s.rating * 0.1) * 3 / Math.max(3, this.rooms().length) / (1 + Math.min(1, 0.05 * this.growLvl('gh2')));
      const g = this.person({ x: HOTEL_IN[0], z: HOTEL_IN[1], role: 'cust', car: { kind: 'walk' }, speed: 3.0 });
      g.room = free; g.plan = []; g.got = []; g.want = []; this.guests[free.i] = g;
      g.floor = 0; this.liftTo(g, free.floor, ...free.foot); g.state = 'toRoom';
      if (Math.random() < 0.6) g.carry = ['bag'];
    }
    for (const p of this.people) {
      if (p.role !== 'cust' || !p.room) continue;
      if (p.state === 'toRoom' && !p.path.length) {
        p.state = 'sleep'; p.hide = true; p.st = HOTEL.sleep;
        this.earn(this.income(HOTEL.price, 'hotel'), p.room.x, p.room.z, 2.2); this.addXp(2); this.quest('hotel');
        this.events.push({ kind: 'sale' });
      }
      if (p.state === 'sleep') {
        p.st -= dt;
        if (p.st <= 0) {
          p.hide = false; s.hotel[p.room.i] = 1; this.guests[p.room.i] = null; this.rate(0.2);
          p.room = null; p.state = 'exit'; p.path = []; this.liftTo(p, 0, ...HOTEL_IN);
        }
      }
    }
  },
  custExit(p) {
    this.leaveQueue(p); p.state = 'exit';
    const c = p.car;
    if (c.kind === 'walk') return this.go(p, ...HOTEL_IN);
    if (c.kind === 'bus') return this.go(p, L.busX + 1.4, L.busZ - 0.6);
    const px = PUMP_X[c.pump]; this.go(p, px + 2.1, L.pumpZ + 1.4); p.path.push([px + 2.1, L.parkZ + 1.1], [c.x - 0.4, L.parkZ + 1.05]);
  },

  /* ================= мусор, снег ================= */
  dropTrash(x, z) {
    x = clamp(x, -20, 20); z = clamp(z, L.pumpZ + 0.9, L.shopZ0 - 0.5);
    this.trash.push({ x, z, k: Math.floor(Math.random() * 3), ry: Math.random() * 6 });
  },
  updateEnv(dt) {
    const season = this.season();
    if (this.seasonSeen !== season) { this.seasonSeen = season; this.snow = []; this.snowT = 12; this.seasonFxT = 0; }
    const cfg = this.locCfg();
    this.seasonFxT = (this.seasonFxT || 0) - dt;
    const wx = this.weather();
    if (wx === 'rain' && this.seasonFxT <= 0.5) {   // дождь: косые капли
      for (let i = 0; i < 6; i++) this.fx.push({ kind: 'seasonParticle', season: 'rain', x: -24 + Math.random() * 48, y: 6 + Math.random() * 6, z: -16 + Math.random() * 34, vx: -1.5, vy: -16, t: 0, life: 0.7, spin: 0 });
    }
    if (this.seasonFxT <= 0) {
      this.seasonFxT = wx === 'clear' ? 2.5 : season === 'winter' ? 0.72 : season === 'summer' ? 1.5 : 0.68;
      const count = season === 'winter' ? 2 : 1;
      for (let i = 0; i < count; i++) this.fx.push({ kind: 'seasonParticle', season, x: -24 + Math.random() * 48, y: 3 + Math.random() * 7, z: -16 + Math.random() * 34, vx: (Math.random() - .5) * (season === 'winter' ? 0.7 : 1.5), vy: season === 'winter' ? -1.1 - Math.random() : -0.25, t: 0, life: 2.8 + Math.random() * 1.2, spin: Math.random() * 6 });
    }
    for (const f of this.fx) if (f.kind === 'seasonParticle') { f.x += f.vx * dt; f.y += f.vy * dt; f.spin += dt * 2; }
    this.snow = [];   // снег только падает красиво, убирать его не нужно
    // беспорядок снижает рейтинг
    this.messT = (this.messT || 0) + dt;
    if (this.messT > 10) { this.messT = 0; const mess = this.trash.length + this.snow.length * 1.5 + (this.s.wc[0] >= 3) + (this.s.wc[1] >= 3) + this.tables().filter(t => this.s.cafe[t.i] >= 2).length; if (mess > 4) this.rate(-0.4); else if (mess === 0) this.rate(0.1); }
    // ролики за рекламу появляются на площадке
    this.skatesT -= dt;
    if (this.skatesT <= 0 && !this.skates && this.boost.speed <= 0) { this.skatesT = 150 + Math.random() * 90; this.skates = { x: -10 + Math.random() * 20, z: L.pumpZ + 2.2 + Math.random() * 3, t: 0 }; }
    if (this.skates) { this.skates.t += dt; if (this.skates.t > 60) this.skates = null; }
    // забытая сумка: кто-то из гостей оставил — подберите
    this.bagT -= dt;
    if (this.bagT <= 0 && !this.bag) { this.bagT = 110 + Math.random() * 90; this.bag = { x: -14 + Math.random() * 28, z: L.pumpZ + 2.4 + Math.random() * 3, t: 0 }; }
    if (this.bag) { this.bag.t += dt; if (this.bag.t > 50) this.bag = null; }
    // час пик
    this.rushT -= dt;
    if (this.rush > 0) this.rush = Math.max(0, this.rush - dt);
    if (this.rushT <= 0 && this.pumps().length >= 2) { this.rushT = 240 + Math.random() * 180; this.rush = 40; this.events.push({ kind: 'rush' }); }
    // автобус
    if (this.s.built.bus && !this.cars.some(c => c.kind === 'bus')) { this.busT -= dt; if (this.busT <= 0) { this.busT = 70 + Math.random() * 50; this.spawnBus(); } }
    // бензовоз по договору
    if (this.s.built.tankc && this.s.tank < this.tankCap() * 0.3) this.orderTanker();
  },

  /* ================= сотрудники ================= */
  updateStaff(dt) {
    const s = this.s;
    for (const p of this.staff) {
      p.speed = 3.4 * this.sspeed();
      if (p.job === 'cash') { if (!p.path.length && dist(p.x, p.z, ...REG.serve) > 0.3) p.path = [REG.serve.slice()]; if (!p.path.length) p.ry = Math.PI; continue; }
      if (p.job === 'att1' || p.job === 'att2') { this.staffAtt(p); continue; }
      if (p.job === 'load') { this.staffLoad(p, dt); continue; }
      if (p.job === 'cook') { this.staffCook(p, dt); continue; }
      if (p.job === 'clean') { this.staffClean(p, dt); continue; }
      if (p.job === 'maid') { this.staffMaid(p, dt); continue; }
    }
  },
  staffAtt(p) {
    if (p.path.length) return;
    const mine = p.job === 'att1' ? [0, 2, 4, 1, 3, 5] : [1, 3, 5, 0, 2, 4];
    const taken = new Set(this.staff.filter(o => o !== p && o.target != null).map(o => o.target));
    const plIdx = this.pumps().find(i => dist(this.player.x, this.player.z, ...SERVE(i)) < 1.4);
    const cur = p.target != null ? this.carAt(p.target) : null;
    if (cur && cur.state === 'wait' && p.target !== plIdx) { p.ry = Math.PI; return; }
    let best = null;
    for (const i of mine) { const c = this.carAt(i); if (c && c.state === 'wait' && !taken.has(i) && i !== plIdx) { best = i; break; } }
    p.target = best;
    if (best != null) p.path = [SERVE(best)];
    else if (dist(p.x, p.z, ...p.home) > 0.4) p.path = [p.home.slice()];
  },
  staffLoad(p, dt) {
    if (p.path.length) return;
    const cap = 4 + this.lvl('staff') + 2 * this.lvl('scap'), s = this.s, SC = this.shelfCap();
    if (p.mode !== 'deliver') {
      const need = p.goal && (s.stock[p.goal.id] || 0) < SC ? { s: p.goal } : this.shelves().map(x => ({ s: x, n: s.stock[x.id] || 0 })).filter(o => o.n < SC - 1).sort((a, b) => a.n - b.n)[0];
      if (!need) { p.goal = null; if (dist(p.x, p.z, ...p.home) > 0.4) p.path = this.route(p.x, p.z, ...p.home); return; }
      p.goal = need.s;
      const pal = this.pallets().find(x => x.type === need.s.type); if (!pal) return;
      if (dist(p.x, p.z, pal.x, pal.z + 1.05) > 0.4) { p.path = this.route(p.x, p.z, pal.x, pal.z + 1.05); return; }
      p.ldT = (p.ldT || 0) + dt; p.ry = Math.PI;
      const room = SC - (s.stock[need.s.id] || 0);
      if (p.ldT > 0.15) { p.ldT = 0; p.carry.push(need.s.type); }
      if (p.carry.length >= Math.min(cap, room)) { p.mode = 'deliver'; p.path = this.route(p.x, p.z, need.s.x, need.s.z + 1.05); }
    } else {
      const sh = p.goal;
      if (!sh || !p.carry.length) { p.mode = 'fetch'; p.carry.length = 0; p.goal = null; return; }
      if (dist(p.x, p.z, sh.x, sh.z + 1.05) > 0.5) { p.path = this.route(p.x, p.z, sh.x, sh.z + 1.05); return; }
      p.ldT = (p.ldT || 0) + dt; p.ry = Math.PI;
      if (p.ldT > 0.14) {
        p.ldT = 0;
        if ((s.stock[sh.id] || 0) < SC) { s.stock[sh.id] = (s.stock[sh.id] || 0) + 1; p.carry.pop(); } else p.carry.length = 0;
        if (!p.carry.length) { p.mode = 'fetch'; p.goal = null; }
      }
    }
  },
  staffCook(p, dt) {
    if (p.path.length) return;
    const s = this.s, cap = 3 + this.lvl('scap');
    if (p.carry.length) {
      if (dist(p.x, p.z, ...DISPLAY.zone) > 0.4) { p.path = this.route(p.x, p.z, ...DISPLAY.zone); return; }
      p.ldT = (p.ldT || 0) + dt; p.ry = Math.PI;
      if (p.ldT > 0.15) { p.ldT = 0; const it = p.carry[p.carry.length - 1]; if (s.disp[it] < DISPLAY.cap) { s.disp[it]++; p.carry.pop(); } else p.carry.length = 0; }
      return;
    }
    const m = Object.entries(MACH).filter(([k]) => s.built[k] && s.mach[k] > 0 && s.disp[MACH[k].item] < DISPLAY.cap).sort((a, b) => s.disp[a[1].item] - s.disp[b[1].item])[0];
    if (!m) { if (dist(p.x, p.z, ...p.home) > 0.4) p.path = this.route(p.x, p.z, ...p.home); return; }
    const [k, M] = m;
    if (dist(p.x, p.z, ...M.zone) > 0.4) { p.path = this.route(p.x, p.z, ...M.zone); return; }
    p.ldT = (p.ldT || 0) + dt; p.ry = 0;
    if (p.ldT > 0.15) { p.ldT = 0; if (s.mach[k] > 0 && p.carry.length < Math.min(cap, DISPLAY.cap - s.disp[M.item])) { s.mach[k]--; p.carry.push(M.item); } else if (p.carry.length) p.path = this.route(p.x, p.z, ...DISPLAY.zone); }
  },
  // меню персонала
  staffCost(st) { return Math.round(st.cost * this.costMult / 5) * 5; },
  canHire(st) { return !!this.s.built[st.need] && !this.s.built[st.id]; },
  hireStaff(id) {
    const st = STAFF.find(x => x.id === id), c = this.staffCost(st);
    if (!st || !this.canHire(st) || this.s.money < c) return false;
    this.s.money -= c; this.s.built[id] = true; this.hire(id);
    this.events.push({ kind: 'hired', st }); this.addXp(4);
    return true;
  },
  // горничная застилает кровати в отеле
  staffMaid(p, dt) {
    if (p.path.length) return;
    const dirty = this.rooms().filter(q => this.s.hotel[q.i]), r = dirty.find(q => q.floor === (p.floor || 0)) || dirty[0];
    if (!r) { if ((p.floor || 0) !== 0 || dist(p.x, p.z, ...p.home) > 0.4) { p.path = []; this.liftTo(p, 0, ...p.home); } return; }
    if (r.floor !== (p.floor || 0) || dist(p.x, p.z, ...r.foot) > 0.5) { p.path = []; this.liftTo(p, r.floor, ...r.foot); return; }
    this.cleanAt(p, dt * this.sspeed());
  },
  // (не используется) инкассатор
  staffCollect(p, dt) {
    if (p.path.length) return;
    const pl = Object.values(this.piles).filter(x => x.v > 0.5).sort((a, b) => b.v - a.v)[0];
    if (!pl) { if (dist(p.x, p.z, ...p.home) > 0.4) p.path = this.route(p.x, p.z, ...p.home); return; }
    if (dist(p.x, p.z, pl.x, pl.z) > 1.0) { p.path = this.route(p.x, p.z, pl.x, pl.z + 0.8); return; }
    const t = Math.min(pl.v, Math.max(pl.v * dt * 4, 2 * dt * this.mult));
    pl.v -= t; this.s.money += t; this.s.total += t; this.s.weekScore = (this.s.weekScore || 0) + t; this.s.locTotal += t; this.quest('money', t);
  },
  staffClean(p, dt) {
    if (p.path.length) return;
    const s = this.s;
    const dirty = [0, 1].filter(i => s.wc[i] >= 2 && s.built.wc);
    let goal = null;
    const dt2 = this.tables().find(t => s.cafe[t.i] >= 1);
    if (dirty.length) goal = { at: WC.clean[dirty[0]] };
    else if (dt2) goal = { at: dt2.clean };
    else if (this.snow.length) goal = { at: [this.snow[0].x, this.snow[0].z] };
    else if (this.trash.length) { const t = this.trash.slice().sort((a, b) => dist(p.x, p.z, a.x, a.z) - dist(p.x, p.z, b.x, b.z))[0]; goal = { at: [t.x, t.z] }; }
    if (!goal) { if (dist(p.x, p.z, ...p.home) > 0.4) p.path = this.route(p.x, p.z, ...p.home); return; }
    if (dist(p.x, p.z, ...goal.at) > 0.5) { p.path = this.route(p.x, p.z, ...goal.at); return; }
    this.cleanAt(p, dt * 0.8 * this.sspeed());
  },
  // уборка там, где стоит человек: туалет, снег, мусор
  cleanAt(p, dt) {
    const s = this.s;
    for (let i = 0; i < 2; i++) if (s.built.wc && s.wc[i] > 0 && dist(p.x, p.z, ...WC.clean[i]) < 0.9) {
      p.clT = (p.clT || 0) + dt; p.cleaning = true;
      if (p.clT > 1.1) { p.clT = 0; const was = s.wc[i]; s.wc[i] = 0; if (was >= 2) { this.quest('wc'); this.rate(0.3); } this.fx.push({ kind: 'pop', x: WC.cabins[i][0], y: 2.6, z: WC.cabins[i][1], text: '✨', t: 0 }); this.events.push({ kind: 'clean' }); }
      return;
    }
    for (const r of this.rooms()) if (s.hotel[r.i] && r.floor === (p.floor || 0) && dist(p.x, p.z, ...r.foot) < 0.9) {
      p.bdT = (p.bdT || 0) + dt; p.cleaning = true;
      if (p.bdT > 1.0) { p.bdT = 0; s.hotel[r.i] = 0; this.rate(0.2); this.fx.push({ kind: 'pop', x: r.x, y: 1.6, z: r.z, text: '✨', t: 0 }); this.events.push({ kind: 'clean' }); }
      return;
    }
    for (const t of this.tables()) if (s.cafe[t.i] > 0 && dist(p.x, p.z, ...t.clean) < 1.0) {
      p.ctT = (p.ctT || 0) + dt; p.cleaning = true;
      if (p.ctT > 0.8) { p.ctT = 0; s.cafe[t.i] = 0; this.quest('cafe'); this.rate(0.2); this.fx.push({ kind: 'pop', x: t.x, y: 1.8, z: t.z, text: '✨', t: 0 }); this.events.push({ kind: 'clean' }); }
      return;
    }
    for (const sn of this.snow) if (dist(p.x, p.z, sn.x, sn.z) < 0.95) {
      p.cleaning = true; sn.hp -= dt * 1.6;
      if (sn.hp <= 0) { this.snow.splice(this.snow.indexOf(sn), 1); this.rate(0.15); this.events.push({ kind: 'clean' }); if (p === this.player) this.fx.push({ kind: 'pop', x: sn.x, y: 1.2, z: sn.z, text: '✨', t: 0 }); }
      return;
    }
    for (const t of this.trash) if (dist(p.x, p.z, t.x, t.z) < 0.85) {
      this.trash.splice(this.trash.indexOf(t), 1); this.quest('trash'); this.rate(0.08); this.events.push({ kind: 'trash' });
      if (p === this.player) { const v = this.income(2, 'shop'); this.s.money += v; this.s.total += v; this.s.weekScore = (this.s.weekScore || 0) + v; this.s.locTotal += v; }
      return;
    }
    p.cleaning = false; p.clT = 0;
  },

  // маршрут через двери магазина
  // помещения со своими дверями
  areas() {
    const s = this.s, A = [];
    if (s.built.shop) A.push({ id: 'shop', x0: L.shopX0, x1: L.shopX1, z0: L.shopZ0, z1: L.shopZ1, doors: [{ o: [L.doorX, L.shopZ0 - 1.1], i: [L.doorX + 0.25, L.shopZ0 + 0.9] }, { o: [L.shopX1 + 1.3, L.sideZ], i: [L.shopX1 - 0.9, L.sideZ] }] });
    if (s.built.cafe) A.push({ id: 'cafe', x0: CAFE.x0, x1: CAFE.x1, z0: CAFE.z0, z1: CAFE.z1, doors: [{ o: [CAFE.doorX, CAFE.z0 - 1.1], i: [CAFE.doorX, CAFE.z0 + 0.6] }] });
    if (s.built.hotel) A.push({ id: 'hotel', x0: HOTEL.x0, x1: HOTEL.x1, z0: HOTEL.z0, z1: HOTEL.z1, doors: [{ o: [HOTEL.doorX, HOTEL.z0 - 1.1], i: [HOTEL.doorX, HOTEL.z0 + 1.6] }] });
    return A;
  },
  // препятствия снаружи: здания, туалет, будка кабинета
  obstacles() {
    const O = this.areas().map(r => [r.x0 - 0.45, r.x1 + 0.45, r.z0 - 0.45, r.z1 + 0.45]);
    if (this.s.built.wc) O.push([WC.x - 2.75, WC.x + 2.75, WC.z + 0.4 - 2.25, WC.z + 0.4 + 2.25]);
    if (this.s.built.office) O.push([OFFICE.x - 1.85, OFFICE.x + 1.85, OFFICE.z - 0.95, OFFICE.z + 1.75]);
    return O;
  },
  // маршрут по точкам (без стартовой): внутри помещения, через дверь, снаружи в обход
  route(x, z, tx, tz) {
    const A = this.areas(), inA = (q, w) => A.find(r => q > r.x0 && q < r.x1 && w > r.z0 && w < r.z1);
    const ra = inA(x, z), rb = inA(tx, tz);
    if (ra && ra === rb) return this.inRoom(ra, x, z, tx, tz);
    const out = [];
    let sx = x, sz = z;
    if (ra) {
      const d = ra.doors.slice().sort((p, q) => (dist(x, z, ...p.i) + dist(...p.o, tx, tz)) - (dist(x, z, ...q.i) + dist(...q.o, tx, tz)))[0];
      if (dist(x, z, ...d.o) > dist(...d.o, ...d.i)) out.push(...this.inRoom(ra, x, z, ...d.i));   // уже у двери — сразу наружу
      out.push(d.o.slice()); [sx, sz] = d.o;
    }
    let ex = tx, ez = tz, db = null;
    if (rb) { db = rb.doors.slice().sort((p, q) => (dist(sx, sz, ...p.o) + dist(...p.i, tx, tz)) - (dist(sx, sz, ...q.o) + dist(...q.i, tx, tz)))[0]; [ex, ez] = db.o; }
    if (rb && dist(sx, sz, ...db.i) < dist(...db.o, ...db.i)) { out.push(db.i.slice(), ...this.inRoom(rb, ...db.i, tx, tz)); return out; }
    out.push(...this.outPath(sx, sz, ex, ez));
    if (rb) out.push(db.i.slice(), ...this.inRoom(rb, ...db.i, tx, tz));
    return out;
  },
  segHit(ax, az, bx, bz, r) {
    let t0 = 0, t1 = 1; const dx = bx - ax, dz = bz - az;
    const P = [-dx, dx, -dz, dz], Q = [ax - r[0], r[1] - ax, az - r[2], r[3] - az];
    for (let i = 0; i < 4; i++) {
      if (Math.abs(P[i]) < 1e-9) { if (Q[i] < 0) return false; continue; }
      const t = Q[i] / P[i];
      if (P[i] < 0) { if (t > t1) return false; if (t > t0) t0 = t; } else { if (t < t0) return false; if (t < t1) t1 = t; }
    }
    return t1 - t0 > 1e-6;
  },
  // снаружи: прямо, а если мешает здание — через углы (кратчайший путь по углам)
  outPath(x, z, tx, tz) {
    const inR = (q, w, r) => q > r[0] && q < r[1] && w > r[2] && w < r[3];
    const O = this.obstacles().filter(r => !inR(x, z, r) && !inR(tx, tz, r)), clear = (a, b) => !O.some(r => this.segHit(a[0], a[1], b[0], b[1], r));
    if (clear([x, z], [tx, tz])) return [[tx, tz]];
    const N = [[x, z]], inside = q => O.some(r => q[0] > r[0] && q[0] < r[1] && q[1] > r[2] && q[1] < r[3]);
    for (const r of O) for (const q of [[r[0] - 0.25, r[2] - 0.25], [r[1] + 0.25, r[2] - 0.25], [r[0] - 0.25, r[3] + 0.25], [r[1] + 0.25, r[3] + 0.25]]) if (!inside(q)) N.push(q);
    N.push([tx, tz]);
    const n = N.length, D = new Array(n).fill(1e9), prev = new Array(n).fill(-1), done = new Array(n).fill(false);
    D[0] = 0;
    for (;;) {
      let u = -1; for (let i = 0; i < n; i++) if (!done[i] && (u < 0 || D[i] < D[u])) u = i;
      if (u < 0 || D[u] >= 1e9 || u === n - 1) break;
      done[u] = true;
      for (let v = 0; v < n; v++) if (!done[v]) { const w = D[u] + dist(...N[u], ...N[v]); if (w < D[v] && clear(N[u], N[v])) { D[v] = w; prev[v] = u; } }
    }
    if (prev[n - 1] < 0) return [[tx, tz]];
    const r = []; for (let v = n - 1; v > 0; v = prev[v]) r.unshift(N[v].slice());
    return r;
  },
  inRoom(r, x, z, tx, tz) {
    if (r.id === 'shop') return this.shopIn(x, z, tx, tz);
    if (r.id === 'cafe') {   // зал → проход у правой стены → кухня или столики
      const front = q => q < 1.3;
      const lane = q => q > 4.8 ? CAFE.aisle : q > 2.3 ? 3.0 : 0.6, res = [];
      if ((front(z) && front(tz)) || lane(z) === lane(tz)) return [[tx, tz]];
      if (Math.abs(x - CAFE.col) > 0.3 && lane(z) !== lane(tz)) res.push([x, lane(z)], [CAFE.col, lane(z)], [CAFE.col, lane(tz)]);
      else if (lane(z) !== lane(tz)) res.push([CAFE.col, lane(tz)]);
      res.push([tx, lane(tz)], [tx, tz]);
      return res;
    }
    // отель: коридор вдоль входа, номера за ним
    const cz = HOTEL.z0 + 2.2, res = [];   // середина широкого лобби
    if ((z > HOTEL.wallZ) === (tz > HOTEL.wallZ) && (z <= HOTEL.wallZ || Math.abs(x - tx) < 0.8)) return [[tx, tz]];
    if (Math.abs(x - tx) > 0.5) { if (z > HOTEL.wallZ) res.push([x, cz]); if (tz > HOTEL.wallZ) res.push([tx, cz]); }
    res.push([tx, tz]);
    return res;
  },
  shopIn(x, z, tx, tz) {
    const r = [], cx = L.doorX + 0.25;
    const hit = (x0, z0, x1, z1) => this.shelves().some(sh => { for (let k = 0; k <= 20; k++) { const px = lerp(x0, x1, k / 20), pz = lerp(z0, z1, k / 20); if (Math.abs(px - sh.x) < 1.4 && Math.abs(pz - sh.z) < 0.85) return true; } return false; });
    if (hit(x, z, tx, tz)) {
      const aisles = [0.55, 4.3, 8.2, 12.0].filter(q => q < L.shopZ1 - 0.4).sort((p, q) => Math.abs(p - (z + tz) / 2) - Math.abs(q - (z + tz) / 2));
      const az = aisles.find(q => !hit(x, z, x, q) && !hit(x, q, tx, q) && !hit(tx, q, tx, tz)) ?? aisles.find(q => !hit(x, q, tx, q));
      if (az != null) { r.push([x, az], [tx, az], [tx, tz]); return r; }
    }
    if (Math.abs(z - tz) > 0.6 && Math.min(x, tx) < -1.2 && Math.abs(x - cx) < 0.6) r.push([cx, tz]);
    r.push([tx, tz]);
    return r;
  },

  /* ================= игрок ================= */
  movePlayer(dt, ix, iz) {
    const P = this.player, m = Math.hypot(ix, iz);
    P.moving = m > 0.1;
    if (P.moving) {
      const sp = this.pspeed() * Math.min(1, m);
      const want = Math.atan2(ix, iz);
      let da = want - P.ry; while (da > Math.PI) da -= Math.PI * 2; while (da < -Math.PI) da += Math.PI * 2;
      P.ry += da * Math.min(1, dt * 14);
      [P.x, P.z] = this.collide(P.x + ix / m * sp * dt, P.z + iz / m * sp * dt, 0.38);
    }
  },
  solids() {
    const S = [], box = (x, z, w, d) => S.push([x - w / 2, x + w / 2, z - d / 2, z + d / 2]);
    const t = 0.3, x0 = L.shopX0, x1 = L.shopX1, z0 = L.shopZ0, z1 = L.shopZ1;
    box((x0 + L.doorX - 1.3) / 2, z0, L.doorX - 1.3 - x0 + t, t); box((L.doorX + 1.3 + x1) / 2, z0, x1 - L.doorX - 1.3 + t, t);
    box((x0 + x1) / 2, z1, x1 - x0 + t, t); box(x0, (z0 + z1) / 2, t, z1 - z0);
    box(x1, (z0 + L.sideZ - 1) / 2, t, L.sideZ - 1 - z0); box(x1, (L.sideZ + 1 + z1) / 2, t, z1 - L.sideZ - 1);
    if (!this.s.built.shop) S.length = 0;
    if (this.s.built.cafe) {   // стены кафе с дверью, стойка, кухня
      const c0 = CAFE.x0, c1 = CAFE.x1, cz0 = CAFE.z0, cz1 = CAFE.z1;
      box((c0 + CAFE.doorX - 1.3) / 2, cz0, CAFE.doorX - 1.3 - c0 + t, t); box((CAFE.doorX + 1.3 + c1) / 2, cz0, c1 - CAFE.doorX - 1.3 + t, t);
      box((c0 + c1) / 2, cz1, c1 - c0 + t, t); box(c0, (cz0 + cz1) / 2, t, cz1 - cz0); box(c1, (cz0 + cz1) / 2, t, cz1 - cz0);
      box(-18.55, 3.0, 0.6, 3.2);   // рабочий стол кухни у стены
      // отдельная кухня: стены, раздача через витрину, дверь для персонала сбоку
      const K = KITCHEN; box((CAFE.x0 + K.winL) / 2, K.z0, K.winL - CAFE.x0, t); box((K.winR + K.x1) / 2, K.z0, K.x1 - K.winR, t);
      box((CAFE.x0 + K.x1) / 2, K.z1, K.x1 - CAFE.x0, t); box(K.x1, (K.z0 + K.doorZ0) / 2, t, K.doorZ0 - K.z0); box(K.x1, (K.doorZ1 + K.z1) / 2, t, K.z1 - K.doorZ1);
    }
    if (this.s.built.hotel) {   // отель: стены, перегородки номеров, кровати
      const h0 = HOTEL.x0, h1 = HOTEL.x1, hz0 = HOTEL.z0, hz1 = HOTEL.z1, w = HOTEL.wallZ;
      box((h0 + HOTEL.doorX - 1.3) / 2, hz0, HOTEL.doorX - 1.3 - h0 + t, t); box((HOTEL.doorX + 1.3 + h1) / 2, hz0, h1 - HOTEL.doorX - 1.3 + t, t);
      box((h0 + h1) / 2, hz1, h1 - h0 + t, t); box(h0, (hz0 + hz1) / 2, t, hz1 - hz0); box(h1, (hz0 + hz1) / 2, t, hz1 - hz0);
      const nb = HOTEL.beds.length;
      for (let i = 0; i < nb - 1; i++) { const px = (HOTEL.beds[i] + HOTEL.beds[i + 1]) / 2; box(px, (w + hz1) / 2, t, hz1 - w); }
      for (let i = 0; i < nb; i++) { const bx = HOTEL.beds[i], l = i ? (HOTEL.beds[i - 1] + bx) / 2 : h0, r = i < nb - 1 ? (HOTEL.beds[i + 1] + bx) / 2 : h1; box((l + bx - 0.7) / 2, w, bx - 0.7 - l, t); box((bx + 0.7 + r) / 2, w, r - bx - 0.7, t); }
      for (const r of this.rooms()) box(r.x, r.z, 1.3, 2.1);
    }
    const dc = this.decorTiers();   // оснащение из «Развития»
    if (dc.gs >= 1) box(7.3, 1.3, 0.9, 1.3);
    if (dc.gs >= 2) box(8.35, 9.2, 0.8, 4.8);
    if (dc.gs >= 3) box(6.3, 10.4, 1.2, 2.4);
    if (dc.gs >= 4) box(-4.7, 13.05, 8.0, 0.8);
    if (dc.gc >= 1) box(-18.45, 6.0, 0.8, 1.6);
    if (dc.gc >= 2) { box(-18.4, 8.9, 0.8, 0.6); box(-9.6, 9.1, 0.6, 0.6); box(-17.2, -0.95, 0.6, 0.6); }
    if (dc.gk >= 2) box(-17.35, 4.15, 1.2, 0.7);
    if (dc.gk >= 3) box(-11.85, 4.25, 0.8, 0.8);
    if (this.s.built.hotel) box(11.9, 9.9, 1.6, 0.55);   // стойка ресепшена
    if (dc.gh2 >= 1) box(19.6, 10.0, 1.8, 0.6);
    if (this.floors() > 1) { box(ELEV.x + 0.2, ELEV.z - 0.3, 1.2, 1.3); box(HOTEL.x1 - 0.6, 12.0, 0.9, 1.7); }
    if (dc.gh3 >= 1) box(HOTEL.x1 + 3.7, 13.2, 5.0, 5.4);
    if (dc.gf >= 2) for (const x of [-10.2, -0.2, 10.6]) box(x, L.pumpZ + 0.9, 0.6, 0.6);
    for (const i of this.pumps()) box(PUMP_X[i], L.pumpZ, 2.8, 1.4);
    for (const x of [-16, -5.2, 5.2, 16]) box(x, L.pumpZ, 0.6, 0.6);
    for (const sh of this.shelves()) box(sh.x, sh.z, 2.4, 0.85);
    if (this.s.built.reg) box(REG.x, REG.z, 2.6, 0.9);
    for (const k of ['coffee', 'grill']) if (this.s.built[k]) box(MACH[k].x, MACH[k].z, 1.3, 0.7);
    if (this.s.built.grill) box(DISPLAY.x, DISPLAY.z, 1.8, 0.7);
    if (this.s.built.office) box(OFFICE.x, OFFICE.z + 0.35, 2.8, 1.9);
    if (this.s.built.wc) box(WC.x, WC.z + 0.4, 4.6, 3.6);
    for (const t of this.tables()) box(t.x, t.z, 1.5, 2.3);
    if (this.s.built.ren2) box(NEON.x, NEON.z, 0.7, 0.7);
    box(L.tank[0], L.tank[1] - 1.6, 1.0, 0.5);
    for (const p of this.pallets()) box(p.x, p.z, 1.5, 1.3);
    for (const c of this.cars) if (c.state !== 'in' && c.state !== 'out' && c.state !== 'busIn' && c.state !== 'tIn') {
      if (c.kind === 'bus') box(c.x, c.z, 2.4, 9); else box(c.x, c.z, (c.len || 4.3), 1.9);
    }
    return S;
  },
  collide(x, z, r) {
    x = clamp(x, -36, 41); z = clamp(z, L.roadZ + 4.6, Math.max(L.shopZ1 + 3.4, this.s.built.hotel ? HOTEL.z1 + 1.0 : 0));
    { const P = this.player; if ((P.floor || 0) && z < HOTEL.z0 + 0.2) P.floor = 0; }   // вышел из отеля — снова первый этаж
    for (const [a0, a1, b0, b1] of this._solids) {
      const cx = clamp(x, a0, a1), cz = clamp(z, b0, b1), dx = x - cx, dz = z - cz, d = Math.hypot(dx, dz);
      if (d < r) {
        if (d > 1e-4) { x = cx + dx / d * r; z = cz + dz / d * r; }
        else { const pushes = [[a0 - r - x, 0], [a1 + r - x, 0], [0, b0 - r - z], [0, b1 + r - z]].sort((p, q) => Math.hypot(...p) - Math.hypot(...q)); x += pushes[0][0]; z += pushes[0][1]; }
      }
    }
    return [x, z];
  },
  interact(dt) {
    const P = this.player, s = this.s;
    // склад
    for (const pal of this.pallets()) {
      if (dist(P.x, P.z, pal.x, pal.z + 1.05) < 1.0) {
        P.ldT = (P.ldT || 0) + dt;
        if (P.ldT > 0.11 && P.carry.length < this.cap()) { P.ldT = 0; P.carry.push(pal.type); this.events.push({ kind: 'pick' }); s.tut.pick = 1; }
      }
    }
    // гриль и кофе
    for (const [k, M] of Object.entries(MACH)) if (s.built[k] && dist(P.x, P.z, ...M.zone) < 0.95) {
      P.mkT = (P.mkT || 0) + dt;
      if (P.mkT > 0.13 && s.mach[k] > 0 && P.carry.length < this.cap()) { P.mkT = 0; s.mach[k]--; P.carry.push(M.item); this.events.push({ kind: 'pick' }); s.tut.food = 1; }
    }
    // витрина
    if (s.built.grill && dist(P.x, P.z, ...DISPLAY.zone) < 1.0) {
      P.dsT = (P.dsT || 0) + dt;
      for (const it of ['hotdog', 'coffee']) {
        const k = P.carry.lastIndexOf(it);
        if (k >= 0 && s.disp[it] < DISPLAY.cap && P.dsT > 0.1) { P.dsT = 0; P.carry.splice(k, 1); s.disp[it]++; this.events.push({ kind: 'drop' }); this.quest('stock'); }
      }
    }
    // полки
    const SC = this.shelfCap();
    for (const sh of this.shelves()) {
      if (dist(P.x, P.z, sh.x, sh.z + 1.05) < 1.25 || (Math.abs(P.x - sh.x) < 1.3 && Math.abs(P.z - (sh.z + 0.9)) < 0.6)) {
        const k = P.carry.lastIndexOf(sh.type);
        P.dpT = (P.dpT || 0) + dt;
        if (k >= 0 && (s.stock[sh.id] || 0) < SC && P.dpT > 0.1) {
          P.dpT = 0; P.carry.splice(k, 1); s.stock[sh.id] = (s.stock[sh.id] || 0) + 1;
          this.fx.push({ kind: 'fly', item: sh.type, x0: P.x, y0: 1.5, z0: P.z, x1: sh.x + (Math.random() - 0.5) * 1.6, y1: 0.9, z1: sh.z, t: 0 });
          this.events.push({ kind: 'drop' }); s.tut.drop = 1; this.quest('stock');
        }
      }
    }
    // выбросить ненужное в урну у склада
    if (P.carry.length && dist(P.x, P.z, 10.6, 0.4) < 0.9) { P.thT = (P.thT || 0) + dt; if (P.thT > 0.12) { P.thT = 0; P.carry.pop(); } }
    // деньги в стопках и на земле
    const take = (v) => { s.money += v; s.total += v; s.weekScore = (s.weekScore || 0) + v; s.locTotal += v; this.quest('money', v); };
    for (const k in this.piles) {
      const pl = this.piles[k];
      if (pl.v > 0 && dist(P.x, P.z, pl.x, pl.z) < 1.5) {
        const t = Math.max(pl.v * Math.min(1, dt * 7), Math.min(pl.v, 1));
        pl.v -= t; take(t);
        if (pl.v < 0.5) { take(pl.v); pl.v = 0; }
        P.cfT = (P.cfT || 0) + dt;
        if (P.cfT > 0.05) { P.cfT = 0; this.fx.push({ kind: 'bill', x0: pl.x, z0: pl.z, t: 0 }); this.events.push({ kind: 'coin' }); }
        s.tut.money = 1;
      }
    }
    for (let i = this.drops.length - 1; i >= 0; i--) { const d = this.drops[i]; if (dist(P.x, P.z, d.x, d.z) < 1.0) { take(d.v); this.drops.splice(i, 1); this.fx.push({ kind: 'bill', x0: d.x, z0: d.z, t: 0 }); this.events.push({ kind: 'coin' }); } }
    // уборка
    this.cleanAt(P, dt);
    // резервуар: заказать бензовоз вручную
    if (!s.built.tankc && dist(P.x, P.z, ...L.tank) < 1.1 && !s.tankerComing && s.tank < this.tankCap() * 0.8) { P.tkT = (P.tkT || 0) + dt; if (P.tkT > 0.6) { P.tkT = 0; this.orderTanker(); } }
    // сумка
    if (this.bag && dist(P.x, P.z, this.bag.x, this.bag.z) < 1.0) {
      const v = Math.round(this.rewardBase() * (1 + Math.random()));
      take(v); this.fx.push({ kind: 'pop', x: this.bag.x, y: 1.4, z: this.bag.z, text: '+' + fmtShort(v), t: 0, col: '#ffcc3a' });
      this.events.push({ kind: 'bag', v }); this.bag = null;
    }
    // ролики
    if (this.skates && dist(P.x, P.z, this.skates.x, this.skates.z) < 1.0 && !this.skates.offered) { this.skates.offered = true; this.events.push({ kind: 'skates' }); }
    // плашки
    for (const u of this.pads()) {
      if ((u.floor || 0) !== (P.floor || 0)) continue;
      const [x, z] = u.pos;
      if ((Math.abs(P.x - x) < u.w / 2 + 0.2 && Math.abs(P.z - z) < u.d / 2 + 0.2 && !P.moving) || (Math.abs(P.x - x) < u.w / 2 && Math.abs(P.z - z) < u.d / 2)) {
        const cost = this.cost(u), paid = s.paid[u.id] || 0;
        if (s.money > 0.01 && paid < cost) {
          const step = Math.min(s.money, cost - paid, Math.max(cost * dt * 0.9, dt * 40));
          s.money -= step; s.paid[u.id] = paid + step;
          P.pfT = (P.pfT || 0) + dt;
          if (P.pfT > 0.06) { P.pfT = 0; this.fx.push({ kind: 'billTo', x1: x, z1: z, t: 0 }); }
          if (s.paid[u.id] >= cost - 0.5) this.build(u);
        }
      }
    }
    this.inOffice = !!(s.built.office && dist(P.x, P.z, ...OFFICE.zone) < 1.0 && !P.moving);
  },

  // Сервисные клиенты приезжают на отдельные площадки, обслуживаются и уезжают.
  // Это не декорация: завершённый заказ приносит выручку, опыт и визуальную награду.
  serviceRoute(id) {
    const S = SERVICES[id], side = S.x > 0 ? 1 : -1, rz = L.roadZ + 1.8;
    return { at: [S.x, S.z], from: [S.x + side * 14, rz],
      path: [[S.x + side * 3, rz], [S.x, -12.5], [S.x, S.z]],
      leave: [[S.x, -12.5, 'rev'], [S.x + side * 4, rz], [side * 82, rz]] };
  },
  spawnServiceCar(id) {
    const route = this.serviceRoute(id);
    const kind = id === 'wash' ? 'hatch' : id === 'tire' ? 'suv' : 'sedan';
    const color = id === 'ev' ? rgb(pick(['#28b9a2', '#54c7e8', '#dcecf2'])) : rgb(pick(CAR_COLORS));
    this.serviceCars.push({ service: id, x: route.from[0], z: route.from[1], ry: route.from[0] > 0 ? -Math.PI / 2 : Math.PI / 2,
      path: route.path.map(p => p.slice()), leavePath: route.leave.map(p => p.slice()), speed: 6.8, kind, color,
      state: 'arriving', wait: 0, serviceTime: id === 'wash' ? 5.2 : id === 'tire' ? 6.4 : 7.2, bob: Math.random() * 6 });
  },
  updateServiceCars(dt) {
    const active = ['wash', 'tire', 'ev'].filter(id => this.s.built[id]);
    this.serviceSpawnT -= dt;
    if (active.length && this.serviceSpawnT <= 0 && this.serviceCars.length < 2) {
      const available = active.filter(id => !this.serviceCars.some(c => c.service === id));
      if (available.length) this.spawnServiceCar(pick(available));
      this.serviceSpawnT = 10 + Math.random() * 7;
    }
    for (const c of this.serviceCars) {
      c.bob += dt;
      if (c.state === 'servicing') {
        c.wait += dt;
        if (c.service === 'wash' && Math.random() < dt * 5) this.fx.push({ kind: 'serviceSpark', x: c.x + (Math.random() - .5) * 2.5, y: 1.0 + Math.random() * 1.8, z: c.z + (Math.random() - .5) * 1.6, t: 0, col: '#75d9ff' });
        if (c.wait >= c.serviceTime) {
          const base = c.service === 'wash' ? 54 : c.service === 'tire' ? 82 : 108;
          const value = Math.max(1, Math.round(this.income(base, 'service') * 0.62 * (c.service === 'tire' && this.weeklyEvent().id === 'tires' ? 1.6 / 1.2 : 1)));
          this.earn(value, c.x, c.z, 2.5); this.addXp(2);
          this.fx.push({ kind: 'pop', x: c.x, y: 3.0, z: c.z, text: c.service === 'wash' ? '✨ + ' + fmtShort(value) : c.service === 'tire' ? '🛞 +' + fmtShort(value) : '⚡ +' + fmtShort(value), t: 0, col: '#6fd68a' });
          this.events.push({ kind: 'serviceDone', service: c.service, value });
          c.state = 'leaving'; c.path = c.leavePath.map(p => p.slice());
        }
      } else if (c.path.length) {
        const [tx, tz, rev] = c.path[0], dx = tx - c.x, dz = tz - c.z, d = Math.hypot(dx, dz) || 1, step = c.speed * dt * (rev ? 0.5 : 1);
        const want = rev ? Math.atan2(-dx, -dz) : Math.atan2(dx, dz); let da = want - c.ry;
        while (da > Math.PI) da -= Math.PI * 2; while (da < -Math.PI) da += Math.PI * 2;
        c.ry += da * Math.min(1, dt * 7);
        if (d <= step + .08) { c.x = tx; c.z = tz; c.path.shift(); }
        else { c.x += dx / d * step; c.z += dz / d * step; }
        if (!c.path.length && c.state === 'arriving') { c.state = 'servicing'; c.wait = 0; }
      }
    }
    this.serviceCars = this.serviceCars.filter(c => c.state !== 'leaving' || c.path.length > 0);
  },

  /* ================= общий шаг ================= */
  update(dt, ix, iz) {
    const s = this.s;
    const now = new Date(), wd = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - ((now.getUTCDay()+6)%7))).toISOString().slice(0,10);
    if (s.weekKey !== wd) { s.weekKey = wd; s.weekScore = 0; }
    this.time += dt;
    this.updateServiceCars(dt);
    for (const k of ['speed', 'income']) this.boost[k] = Math.max(0, this.boost[k] - dt);
    s.rating += (3.5 - s.rating) * Math.min(1, dt * 0.012);   // рейтинг медленно возвращается к середине
    // гриль и кофемашина готовят сами
    for (const [k, M] of Object.entries(MACH)) if (s.built[k] && s.mach[k] < M.cap) { M.t = (M.t || 0) + dt * Math.pow(1.25, this.lvl('mach')) * (1 + 0.1 * this.growLvl('gk')); if (M.t > M.rate) { M.t = 0; s.mach[k]++; } }
    this._solids = this.solids();
    this.movePlayer(dt, ix, iz);
    this.interact(dt);
    this.updateCars(dt);
    this.updateCustomers(dt);
    this.updateCafe(dt);
    this.updateHotel(dt);
    this.updateStaff(dt);
    this.updateEnv(dt);
    for (const p of this.people) {
      p.t += dt;
      if (p.role === 'player') continue;
      if (p.path.length) {
        if (p.liftT > 0) { p.liftT -= dt; p.moving = false; continue; }
        if (p.path[0][2] === 'fl' && dist(p.x, p.z, p.path[0][0], p.path[0][1]) < 0.05) { p.floor = p.path[0][3]; p.path.shift(); p.liftT = 0.8; continue; }
        const [tx, tz] = p.path[0], d = dist(p.x, p.z, tx, tz), st = p.speed * dt;
        p.moving = true;
        const want = Math.atan2(tx - p.x, tz - p.z);
        let da = want - p.ry; while (da > Math.PI) da -= Math.PI * 2; while (da < -Math.PI) da += Math.PI * 2;
        p.ry += da * Math.min(1, dt * 10);
        if (d <= st) { p.x = tx; p.z = tz; p.path.shift(); } else { p.x += (tx - p.x) / d * st; p.z += (tz - p.z) / d * st; }
      } else p.moving = false;
    }
    for (const f of this.fx) f.t += dt;
    this.fx = this.fx.filter(f => f.t < (f.kind === 'pop' ? 1.2 : f.kind === 'serviceSpark' ? 0.42 : f.kind === 'seasonParticle' ? f.life : 0.6));
    for (const d of this.drops) d.t += dt;
    s.best = Math.max(s.best || 0, s.total);
  },

  /* ================= задания и подарки ================= */
  newDay(day) {
    const s = this.s;
    if (!s.q || s.q.day !== day) {
      const pool = QUESTS.filter(q => !q.need || s.built[q.need]);
      const list = [];
      while (list.length < 3 && pool.length) {
        const q = pool.splice(Math.floor(Math.random() * pool.length), 1)[0];
        const tier = Math.min(2, Math.floor(this.progress() * 3) + (s.loc > 0 ? 1 : 0));
        let need = q.n[tier]; if (q.money) need = Math.round(need * this.mult);
        list.push({ id: q.id, need, p: 0, done: false, claimed: false, reward: Math.round(this.income(FUEL_PRICE, 'fuel') * 8 * q.r * (1 + tier)) });
      }
      s.q = { day, list };
    }
    const c = s.cal;
    // Первый вход — знакомство с игрой. Календарь подарков начинается со второго дня.
    if (!c.day) { c.day = day; return { gift: false, firstDay: true }; }
    if (c.day !== day) return { gift: true, n: c.n };
    return { gift: false };
  },
  claimGift(day, double) {
    const c = this.s.cal, g = CALENDAR[c.n % 7];
    let money = Math.round(this.income(FUEL_PRICE, 'fuel') * 6 * g.m) * (double ? 2 : 1);
    this.s.money += money;
    if (g.spin) this.s.wheel.extra += g.spin;
    if (g.boost) this.boost.income = 120;
    c.n++; c.day = day;
    return money;
  },
  claimQuest(t) {
    if (!t.done || t.claimed) return 0;
    t.claimed = true; this.s.money += t.reward; this.s.qDone++; this.addXp(5); if (this.s.pass) this.s.pass.bonus += 15;
    const n = this.s.qDone;
    if (n >= 5) this.unlockOutfit('green'); if (n >= 15) this.unlockOutfit('night'); if (n >= 30) this.unlockOutfit('chef');
    return t.reward;
  },
  // рейтинг заправок трассы: соперники растут со временем, игрок — по своей выручке
  leaderboard() {
    const s = this.s, days = Math.max(0, (Platform.now() - (s.first || Platform.now())) / 864e5);
    const base = 9000 * Math.pow(1 + days, 1.35) + days * 25000;
    const rows = RIVALS.map(([name, k], i) => ({ name, v: Math.round(base * k * (1 + (i % 3) * 0.07)) }));
    rows.push({ name: Platform.name ? 'Вы (' + Platform.name + ')' : 'Ваша заправка', v: Math.round(s.total), me: true });
    rows.sort((a, b) => b.v - a.v);
    return rows;
  },

  // ===== бесконечное развитие =====
  growMaxN(g) { let m = this.s.money, l = this.growLvl(g.id), n = 0; const lim = g.max != null ? Math.max(0, g.max - l) : 500; while (n < lim) { const c = Math.round(g.base * Math.pow(g.k || GROW_K, l + n) * this.costMult / 5) * 5; if (m < c) break; m -= c; n++; } return n; },
  buyGrowMax(id) { const g = GROWTH.find(x => x.id === id); let n = 0; while (n < 500) { const before = this.events.length; if (!this.buyGrow(id)) break; n++; if (n > 1) { const e = this.events[this.events.length - 1]; if (e && e.kind === 'grow' && !e.tier) this.events.splice(before, 1); } } return n; },
  decorTiers() { const d = {}; for (const g of GROWTH) d[g.id] = growTier(g, this.growLvl(g.id)); return d; },
  growLvl(id) { return (this.s.grow && this.s.grow[id]) || 0; },
  growK(kind) { let k = 1; for (const g of GROWTH) if (g.kind === kind) k *= 1 + GROW_STEP * this.growLvl(g.id); return k; },
  growCost(g) { return Math.round(g.base * Math.pow(g.k || GROW_K, this.growLvl(g.id)) * this.costMult / 5) * 5; },
  growMax(g) { return g.max != null && this.growLvl(g.id) >= g.max; },
  growOpen(g) { return !g.need || !!this.s.built[g.need]; },
  canGrow(cat) { return GROWTH.some(g => (!cat || g.cat === cat) && this.growOpen(g) && !this.growMax(g) && this.s.money >= this.growCost(g)); },
  buyGrow(id) {
    const g = GROWTH.find(x => x.id === id); if (!g || !this.growOpen(g)) return false;
    if (this.growMax(g)) return false;
    const c = this.growCost(g); if (this.s.money < c) return false;
    const t0 = growTier(g, this.growLvl(id));
    this.s.money -= c; this.s.grow[id] = this.growLvl(id) + 1; this.addXp(3);
    const t1 = growTier(g, this.growLvl(id));
    this.events.push({ kind: 'grow', g, lvl: this.growLvl(id), tier: t1 > t0 ? g.tiers[t1 - 1][1] : null });
    return true;
  },

  // ===== удержание: серия дней, путевой лист, достижения =====
  retK() {
    const s = this.s; if (!s || !s.streak) return 1;
    return (1 + ACH_BONUS * Object.keys(s.ach || {}).length) * (1 + STREAK_STEP * Math.min(STREAK_MAX, Math.max(0, s.streak.n - 1)));
  },
  streakBonus() { return Math.round(STREAK_STEP * 100 * Math.min(STREAK_MAX, Math.max(0, this.s.streak.n - 1))); },
  touchStreak() {
    const st = this.s.streak, t = dayStart(Platform.now());
    if (st.t === t) return null;
    const gap = st.t ? Math.round((t - st.t) / 864e5) : 0;
    const lost = gap > 1 && st.n > 1 ? st.n : 0;
    st.n = gap === 1 ? st.n + 1 : 1; st.t = t; st.best = Math.max(st.best || 0, st.n);
    return { n: st.n, lost };
  },
  passState() {
    const s = this.s, p = s.pass, k = monthKey(Platform.now());
    if (p.key !== k) { p.key = k; p.base = s.cars + s.served; p.bonus = 0; p.got = 0; }
    let pts = s.cars + s.served - p.base + p.bonus, step = 0;
    while (step < PASS_N && pts >= passNeed(step)) { pts -= passNeed(step); step++; }
    const now = new Date(Platform.now()), end = new Date(now.getFullYear(), now.getMonth() + 1, 1);
    return { step, pts, need: step < PASS_N ? passNeed(step) : 0, got: p.got, ready: step - p.got, daysLeft: Math.ceil((end - now) / 864e5), month: MONTH_NAMES[now.getMonth()] };
  },
  passMoney(r) { return Math.round(this.rewardBase() * 6 * (r.m || 0)); },
  claimPass() {
    const ps = this.passState(); if (ps.got >= ps.step) return null;
    const r = PASS_REW(ps.got), s = this.s;
    if (r.m) s.money += this.passMoney(r);
    if (r.spin) s.wheel.extra += r.spin;
    if (r.boost) this.boost.income = Math.max(this.boost.income, r.boost);
    if (r.outfit) this.unlockOutfit(r.outfit);
    if (r.cup) s.pass.cups = (s.pass.cups || 0) + 1;
    s.pass.got++; this.addXp(2);
    return r;
  },
  achReward(a) { return Math.round(this.rewardBase() * 30 * (1 + ACH.indexOf(a) * 0.5)); },
  achList() { const s = this.s; return ACH.map(a => { const v = a.v(s) || 0; return { a, v: Math.min(a.goal, v), done: v >= a.goal, got: !!s.ach[a.id] }; }); },
  achReady() { return this.achList().filter(x => x.done && !x.got).length; },
  claimAch(id) {
    const x = this.achList().find(x => x.a.id === id); if (!x || !x.done || x.got) return 0;
    const v = this.achReward(x.a); this.s.ach[id] = 1; this.s.money += v; this.addXp(5);
    return v;
  },

  // подсказка: куда идти сейчас
  guide() {
    const P = this.player, s = this.s, c0 = this.carAt(0);
    const near = list => list.slice().sort((a, b) => dist(P.x, P.z, a[0], a[1]) - dist(P.x, P.z, b[0], b[1]))[0];
    if (!s.tut.fuel && c0 && c0.state === 'wait') return { at: SERVE(0), why: 'Встаньте у колонки — заправка начнётся сама' };
    if (s.tank <= 0 && !s.tankerComing) return { at: L.tank, why: 'Бензин кончился! Встаньте у люка — вызвать бензовоз' };
    if (this.drops.length) return { at: near(this.drops.map(d => [d.x, d.z])), why: 'VIP рассыпал деньги — соберите!' };
    if (this.bag && P.carry.length === 0) return { at: [this.bag.x, this.bag.z], why: 'Кто-то забыл сумку — подберите!' };
    const pads = this.pads();
    const aff = pads.find(u => s.money + (s.paid[u.id] || 0) >= this.cost(u) - 0.5);
    if (aff && (aff.floor || 0) !== (P.floor || 0)) return { at: ELEV.zone, why: 'Лифт: ' + ((aff.floor || 0) + 1) + ' этаж — там можно открыть ' + this.padName(aff) };
    if (aff) return { at: aff.pos, why: 'Откройте: ' + this.padName(aff) };
    const hasStaff = j => this.staff.some(p => p.job === j);
    if (P.carry.length) {
      if (P.carry.some(it => it === 'hotdog' || it === 'coffee')) return { at: DISPLAY.zone, why: 'Отнесите на витрину' };
      const sh = this.shelves().filter(x => P.carry.includes(x.type)).sort((a, b) => (s.stock[a.id] || 0) - (s.stock[b.id] || 0))[0];
      if (sh && (s.stock[sh.id] || 0) < this.shelfCap()) return { at: [sh.x, sh.z + 1.05], why: 'Разложите товар на полку' };
      if (!sh) return { at: [10.6, 0.4], why: 'Этот товар не нужен — урна у склада' };
      if (P.carry.length >= this.cap()) return { at: [10.6, 0.4], why: 'Руки заняты, полки полные — лишнее в урну у склада' };
    }
    if (!hasStaff('clean')) {
      const d = [0, 1].find(i => s.built.wc && s.wc[i] >= 3);
      if (d != null) return { at: WC.clean[d], why: 'Туалет грязный — уберите' };
      const tb = this.tables().find(t => s.cafe[t.i] >= 2);
      if (tb) return { at: tb.clean, why: 'Уберите столик в кафе' };
      if (this.trash.length >= 4) return { at: near(this.trash.map(x => [x.x, x.z])), why: 'Подберите мусор' };
    }
    if (this.shelves().length) {
      const low = this.shelves().filter(x => (s.stock[x.id] || 0) <= (hasStaff('load') ? 0 : 2)).sort((a, b) => (s.stock[a.id] || 0) - (s.stock[b.id] || 0))[0];
      if (low && P.carry.length < this.cap()) { const pal = this.pallets().find(p => p.type === low.type); if (pal) return { at: [pal.x, pal.z + 1.05], why: s.tut.pick ? 'Возьмите товар на складе' : 'Склад: возьмите товар для полки' }; }
    }
    if (s.built.grill && !hasStaff('cook')) {
      const m = Object.entries(MACH).find(([k, M]) => s.built[k] && s.mach[k] >= 2 && s.disp[M.item] <= 1);
      if (m && P.carry.length < this.cap()) return { at: m[1].zone, why: m[0] === 'grill' ? 'Хот-доги готовы — заберите' : 'Кофе готов — заберите' };
    }
    if (!hasStaff('cash') && this.queue().length) return { at: REG.serve, why: 'Покупатели ждут на кассе' };
    const waiting = this.pumps().filter(i => { const c = this.carAt(i); return c && c.state === 'wait'; }).map(SERVE);
    if (waiting.length && !hasStaff('att1')) return { at: near(waiting), why: 'Машина ждёт заправки' };
    if (!hasStaff('maid')) { const dr = this.rooms().filter(q => s.hotel[q.i]), r = dr.find(q => q.floor === (P.floor || 0)) || dr[0]; if (r) return r.floor === (P.floor || 0) ? { at: r.foot, why: 'Застелите кровать в отеле' } : { at: ELEV.zone, why: 'Лифт: ' + (r.floor + 1) + ' этаж — там грязная кровать' }; }
    if (!hasStaff('att1')) return { at: near(this.pumps().map(SERVE)), why: 'Ждите машину у колонки' };
    if (pads.length) return { at: pads[0].pos, why: 'Копите на: ' + this.padName(pads[0]) };
    return null;
  },

  offline(sec) {
    if (sec < 180) return 0;
    const att = this.staff.filter(p => p.job === 'att1' || p.job === 'att2').length, cash = this.s.built.cash;
    // заправка работает и без хозяина: соседи-ночники заливают бак сами; персонал поднимает выручку
    const perMin = Math.max(1, this.pumps().length) * 2 * this.income(FUEL_PRICE, 'fuel') + (att ? Math.min(this.pumps().length, att * 3) * 6 * this.income(FUEL_PRICE, 'fuel') : 0) + (cash ? 6 * this.income(15, 'shop') : 0);
    return Math.round(perMin / 60 * Math.min(sec, (2 + 2 * this.lvl('night')) * 3600) * (0.25 + 0.05 * this.lvl('night')));
  },
};
