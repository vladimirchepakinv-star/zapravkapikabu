'use strict';
// Низкополигональные модели: всё собирается из примитивов при запуске.
// Персонажи и машины смотрят вдоль +Z. Единица — метр.

const PAL = {
  asphalt: '#555b66', asphalt2: '#4b515b', line: '#f2f2f0', yellow: '#ffcc3a', curb: '#d9dce2',
  concrete: '#c6cbd3', concrete2: '#bcc2cb', grass: '#86c75e', grass2: '#78b852', dirt: '#c9a873',
  red: '#e8463a', red2: '#c7362c', white: '#f6f7f9', glass: '#9fd2ec', dark: '#2e3440', wood: '#b07a48',
  floor1: '#e6e2da', floor2: '#d4cfc5', wall: '#f3efe7', wall2: '#e4ddd0',
};
// Сезонные темы одной постоянной локации. Сезон определяется календарём устройства.
const THEMES = [
  { id: 'spring', name: 'Весна', grass: '#8acb70', grass2: '#9bd47d', tree: 'spring', accent: '#e85d78', snow: false, sky: [0.68, 0.86, 0.96] },
  { id: 'summer', name: 'Лето', grass: '#78bd58', grass2: '#68ad4b', tree: 'summer', accent: '#e8463a', snow: false, sky: [0.57, 0.82, 0.97] },
  { id: 'autumn', name: 'Осень', grass: '#a5b967', grass2: '#c49a58', tree: 'autumn', accent: '#d97732', snow: false, sky: [0.72, 0.79, 0.88] },
  { id: 'winter', name: 'Зима', grass: '#e8eef4', grass2: '#d7e1eb', tree: 'snowpine', accent: '#438bd0', snow: true, sky: [0.72, 0.82, 0.92] },
];

const Models = {
  init(R) {
    this.R = R;
    const m = g => R.mesh(g);
    // ---------- персонаж ----------
    this.body = {};
    for (const kind of ['m', 'f', 'cap', 'worker', 'beard', 'glasses', 'chef']) this.body[kind] = m(this.charBody(kind));
    this.leg = m(this.charLeg()); this.arm = m(this.charArm());
    // ---------- машины ----------
    this.cars = {};
    for (const k of ['sedan', 'hatch', 'van', 'pickup', 'suv', 'taxi', 'limo', 'retro']) this.cars[k] = m(this.car(k));
    this.cars.sport = m(this.sportGeo()); this.cars.camper = m(this.camperGeo());
    this.bag = m(new Geo().bbox(0, 0, 0, 0.6, 0.42, 0.3, 0.06, { side: '#8a5a34', top: '#a06a3e' }).box(0, 0.42, 0, 0.3, 0.12, 0.05, '#5a3b22').box(0, 0.2, 0.152, 0.5, 0.06, 0.01, '#d9a632'));
    this.cars.truck = m(this.truckGeo());
    this.cars.bus = m(this.busGeo());
    this.cars.tanker = m(this.tankerGeo());
    this.truck = this.cars.truck;
    // ---------- станции ----------
    this.pump = m(this.pumpGeo(0)); this.pumps = [this.pump, m(this.pumpGeo(1)), m(this.pumpGeo(2))];
    this.cafeTable = m(this.cafeTableGeo());
    this.bed = m(this.bedGeo(0)); this.bedDirty = m(this.bedGeo(1)); this.bedBusy = m(this.bedGeo(2));
    this.neon = m(this.neonGeo()); this.neonGlow = m(this.neonGlowGeo());
    this.canopyLed = m(new Geo().box(0, 4.62, L.pumpZ - 1.4 - 2.78, 34, 0.12, 0.04, '#ff4fd8').box(-17.17, 4.62, L.pumpZ - 2.7, 0.04, 0.12, 2.9, '#ff4fd8').box(17.17, 4.62, L.pumpZ - 2.7, 0.04, 0.12, 2.9, '#ff4fd8'));
    this.plates = m(new Geo().cyl(-0.25, 0.76, -0.2, 0.16, 0.02, 10, '#ffffff').cyl(0.25, 0.76, 0.25, 0.16, 0.02, 10, '#ffffff').cyl(0.3, 0.78, -0.25, 0.06, 0.14, 8, '#ffffff', { top: '#6b3d22' }).box(-0.25, 0.78, -0.2, 0.2, 0.04, 0.06, '#f0c070').box(0.1, 0.76, 0.0, 0.18, 0.02, 0.12, '#e8463a'));
    this.register = m(this.registerGeo());
    this.coffee = m(this.coffeeGeo());
    this.grill = m(this.grillGeo());
    this.office = m(this.officeGeo());
    this.shelf = m(this.shelfGeo());
    this.pallet = {};
    this.item = {};
    for (const t of ['chips', 'water', 'oil', 'anti', 'candy', 'ice', 'toy']) { this.pallet[t] = m(this.palletGeo(t)); this.item[t] = m(this.itemGeo(t)); }
    for (const t of ['hotdog', 'coffee']) this.item[t] = m(this.itemGeo(t));
    this.item.bag = this.bag;
    this.bill = m(this.billGeo());
    this.cup = m(new Geo().cyl(0, 0, 0, 0.07, 0.16, 8, '#ffffff', { r2: 0.09, top: '#6b3d22' }));
    this.hotdog = m(new Geo().box(0, 0, 0, 0.26, 0.07, 0.1, '#f0c070').box(0, 0.05, 0, 0.3, 0.05, 0.06, '#d0563a'));
    // стопки денег разной высоты и товар на полках — одним мешем каждая, чтобы не плодить вызовы отрисовки
    this.billStack = [null];
    for (let k = 1; k <= 12; k++) { const g = new Geo(); for (let i = 0; i < k; i++) for (const [x, z] of [[-0.22, -0.13], [0.22, -0.13], [-0.22, 0.13], [0.22, 0.13]]) { g.push(M4.mul(M4.T(x + (hashN(i * 4 + x * 9) - 0.5) * 0.04, i * 0.075, z), M4.RY((hashN(i + z * 7) - 0.5) * 0.15))); g.add(this.billGeoCache || (this.billGeoCache = this.billGeo())); g.pop(); } this.billStack.push(m(g)); }
    this.shelfItems = {};
    for (const t of ['chips', 'water', 'oil', 'anti', 'candy', 'ice', 'toy']) {
      this.shelfItems[t] = [null];
      for (let n = 1; n <= 14; n++) { const g = new Geo(); for (let i = 0; i < n; i++) { const back = i % 2, col = Math.floor(i / 2); g.push(M4.T(-0.95 + (col % 4) * 0.62 + (col >= 4 ? 0.31 : 0), (back ? 0.95 : 0.5) + (col >= 4 ? 0.36 : 0), back ? -0.2 : 0.2)); this.itemInto(g, t, col >= 4 ? 0.95 : 1.15); g.pop(); } this.shelfItems[t].push(m(g)); }
    }
    // витрина у входа: стопки хот-догов и кофе
    this.display = m(this.displayGeo());
    this.dispItems = { hotdog: [null], coffee: [null] };
    for (const t of ['hotdog', 'coffee']) for (let n = 1; n <= 6; n++) { const g = new Geo(); for (let i = 0; i < n; i++) { g.push(M4.T((t === 'hotdog' ? -0.42 : 0.42) + ((i % 3) - 1) * 0.2, 0.92 + Math.floor(i / 3) * (t === 'hotdog' ? 0.1 : 0.2), ((i % 2) - 0.5) * 0.12)); this.itemInto(g, t, 1); g.pop(); } this.dispItems[t].push(m(g)); }
    this.trayItems = { hotdog: [null], coffee: [null] };
    for (const t of ['hotdog', 'coffee']) for (let n = 1; n <= 6; n++) { const g = new Geo(); for (let i = 0; i < n; i++) { g.push(M4.T(((i % 3) - 1) * 0.22, Math.floor(i / 3) * (t === 'hotdog' ? 0.1 : 0.2), 0)); this.itemInto(g, t, 1); g.pop(); } this.trayItems[t].push(m(g)); }
    this.wc = m(this.wcGeo());
    this.wcDirt = m(this.dirtGeo());
    this.tankHatch = m(this.tankGeo());
    this.trashM = [0, 1, 2].map(k => m(this.trashGeo(k)));
    this.snowPile = m(new Geo().sph(0, 0, 0, 0.7, '#ffffff', 10, 0.55).sph(0.35, 0, 0.2, 0.45, '#f2f6fb', 8, 0.6).sph(-0.3, 0, -0.15, 0.4, '#f6f9fc', 8, 0.55));
    this.skates = m(this.skatesGeo());
    this.bin = m(new Geo().cyl(0, 0, 0, 0.32, 0.85, 12, '#2fae6a', { top: '#1d7a48' }).box(0, 0.85, 0, 0.5, 0.06, 0.5, '#2a2d33'));
    this.nyTree = m(this.nyTreeGeo());
    this.garland = m(this.garlandGeo());
    this.dropBill = m(new Geo().bbox(0, 0, 0, 0.46, 0.1, 0.26, 0.02, { side: '#3fa45a', top: '#6fd68a' }).box(0, 0.1, 0, 0.16, 0.005, 0.16, '#a6e6b4'));
    this.hose = m(new Geo().sph(0, 0, 0, 0.06, '#25272c', 6));
    // ---------- служебное ----------
    this.quad = m(new Geo().flat(0, 0, 1, 1, 0, '#ffffff'));
    this.padFrame = m(this.padFrameGeo());
    this.ring = m(new Geo().disc(0, 0, 0, 1, 40, '#ffffff', 0.84));
    this.ringThin = m(new Geo().disc(0, 0, 0, 1, 40, '#ffffff', 0.93));
    this.ringFill = m(new Geo().disc(0, 0, 0, 1, 40, '#ffffff'));
    this.discM = m(new Geo().disc(0, 0, 0, 1, 24, '#ffffff'));
    this.arrow = m(this.arrowGeo());
    this.shadowBlob = m(new Geo().disc(0, 0, 0, 1, 16, '#000000'));
  },

  /* ================= люди ================= */
  // Тело: бёдра (брюки), торс (рубашка), шея, голова, лицо, волосы, головной убор
  charBody(kind) {
    const g = new Geo(), S = MK.skin, P = MK.paint, N = MK.pants, H = MK.hair, A = MK.acc;
    g.bbox(0, 0.74, 0, 0.44, 0.2, 0.28, 0.06, N);                 // таз
    g.bbox(0, 0.9, 0, 0.5, 0.52, 0.32, 0.1, P);                   // торс
    if (kind === 'worker') { g.box(0, 1.0, 0.165, 0.5, 0.07, 0.005, '#fff36a'); g.box(0, 1.2, 0.165, 0.5, 0.07, 0.005, '#fff36a'); }
    if (kind === 'cap' || kind === 'worker') { g.box(0.12, 1.22, 0.165, 0.09, 0.06, 0.01, '#ffffff'); }
    // воротник, ремень, пуговицы
    g.box(0, 1.36, 0.06, 0.3, 0.05, 0.22, P); g.tri([-0.1, 1.41, 0.17], [0, 1.3, 0.172], [-0.03, 1.41, 0.172], '#ffffff'); g.tri([0.03, 1.41, 0.172], [0, 1.3, 0.172], [0.1, 1.41, 0.17], '#ffffff');
    g.box(0, 0.88, 0, 0.47, 0.06, 0.3, '#2a2420'); g.box(0, 0.88, 0.152, 0.08, 0.06, 0.01, '#d8c070');
    if (kind !== 'worker' && kind !== 'chef') for (const y of [1.0, 1.12]) g.sph(0, y, 0.162, 0.016, '#ffffff', 5);
    if (kind === 'chef') { g.box(0, 0.9, 0.165, 0.3, 0.4, 0.005, '#e9e9e9'); for (const y of [1.0, 1.15]) for (const x of [-0.08, 0.08]) g.sph(x, y, 0.168, 0.016, '#2a2420', 5); }
    g.cyl(0, 1.38, 0, 0.08, 0.1, 8, S);                           // шея
    g.sph(0, 1.66, 0, 0.27, S, 14, 1.02);                          // голова
    // уши
    g.sph(-0.27, 1.64, 0, 0.06, S, 6); g.sph(0.27, 1.64, 0, 0.06, S, 6);
    // глаза: белок + зрачок + блик
    for (const ex of [-0.1, 0.1]) {
      g.sph(ex, 1.68, 0.235, 0.058, '#ffffff', 8, 1.15);
      g.sph(ex, 1.675, 0.27, 0.033, '#2a2420', 8, 1.2);
      g.sph(ex - 0.012, 1.695, 0.296, 0.011, '#ffffff', 6);
      g.box(ex, 1.77, 0.245, 0.09, 0.022, 0.02, H);                // брови
    }
    g.sph(0, 1.6, 0.27, 0.035, '#e9a98a', 6);                      // нос
    g.box(0, 1.52, 0.252, 0.08, 0.018, 0.02, '#9a3a32');           // рот
    g.sph(-0.17, 1.58, 0.2, 0.045, '#f2a3a0', 6, 0.6); g.sph(0.17, 1.58, 0.2, 0.045, '#f2a3a0', 6, 0.6); // румянец
    // волосы
    g.push(M4.T(0, 1.68, -0.02)); g.sph(0, 0.03, 0, 0.285, H, 14, 0.95); g.pop();
    // убираем волосы с лица: «чёлка» спереди
    g.box(0, 1.84, 0.17, 0.42, 0.08, 0.14, H);
    if (kind === 'f') { g.bbox(0, 1.3, -0.12, 0.56, 0.45, 0.22, 0.1, H); g.sph(0, 1.72, -0.28, 0.12, H, 8); g.push(M4.mul(M4.T(0, 1.6, -0.32), M4.RX(0.3))); g.cyl(0, -0.35, 0, 0.07, 0.35, 8, H, { r2: 0.1 }); g.pop(); g.box(-0.18, 1.62, 0.2, 0.05, 0.05, 0.02, '#ff6fb0'); g.box(0.18, 1.62, 0.2, 0.05, 0.05, 0.02, '#ff6fb0'); }
    if (kind === 'beard') { g.sph(0, 1.5, 0.12, 0.2, H, 10, 0.75); g.box(0, 1.555, 0.255, 0.1, 0.028, 0.03, H); }
    if (kind === 'glasses') { for (const ex of [-0.1, 0.1]) { g.push(M4.mul(M4.T(ex, 1.68, 0.3), M4.RX(Math.PI / 2))); g.cyl(0, -0.01, 0, 0.078, 0.02, 10, '#2a2420', { open: true }); g.pop(); } g.box(0, 1.69, 0.3, 0.06, 0.02, 0.02, '#2a2420'); }
    if (kind === 'chef') { g.cyl(0, 1.82, 0, 0.26, 0.3, 12, '#ffffff', { r2: 0.3 }); g.sph(0, 2.15, 0, 0.32, '#ffffff', 10, 0.55); }
    if (kind === 'cap' || kind === 'worker') {
      g.cyl(0, 1.82, 0, 0.29, 0.16, 14, A, { r2: 0.27 }); g.sph(0, 1.97, 0, 0.27, A, 12, 0.35);
      g.push(M4.T(0, 1.85, 0.28)); g.box(0, 0, 0, 0.36, 0.035, 0.24, A); g.pop();
    }
    return g;
  },
  // нога с бедром у начала координат (точка крепления), вниз по -Y
  charLeg() {
    const g = new Geo();
    g.cyl(0, -0.7, 0, 0.085, 0.72, 10, MK.pants, { r2: 0.1 });
    g.bbox(0, -0.8, 0.05, 0.18, 0.12, 0.3, 0.04, { side: '#3a2f2a', top: '#4a3d36' });
    g.box(0, -0.8, 0.05, 0.19, 0.03, 0.31, '#f4f4f4');
    return g;
  },
  // рука: плечо в начале координат, вниз по -Y; кисть
  charArm() {
    const g = new Geo();
    g.sph(0, -0.02, 0, 0.1, MK.paint, 10);
    g.cyl(0, -0.5, 0, 0.075, 0.5, 10, MK.paint, { r2: 0.09 });
    g.cyl(0, -0.5, 0, 0.078, 0.06, 10, '#ffffff');
    g.sph(0, -0.58, 0, 0.085, MK.skin, 10);
    return g;
  },

  /* ================= машины ================= */
  car(kind) {
    const g = new Geo(), P = MK.paint, D = '#2a2d33', G = '#a9d6ef', T = '#d8dce2';
    const G2 = '#6f9fbf';
    const L = kind === 'van' ? 4.4 : kind === 'pickup' ? 4.6 : kind === 'hatch' ? 3.5 : kind === 'limo' ? 5.2 : kind === 'suv' ? 4.3 : kind === 'retro' ? 4.5 : 4.2, W = kind === 'van' || kind === 'suv' ? 1.95 : 1.8;
    const H = kind === 'van' ? 1.25 : kind === 'suv' ? 0.82 : 0.62;
    // колёса
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      g.push(M4.mul(M4.T(sx * (W / 2 - 0.12), 0.34, sz * (L / 2 - 0.75)), M4.RZ(Math.PI / 2)));
      const wr = kind === 'suv' ? 0.4 : 0.34;
      g.cyl(0, -0.13, 0, wr, 0.26, 14, '#25272c'); g.cyl(0, -0.135, 0, wr * 0.55, 0.27, 10, '#c9ccd2'); g.cyl(0, -0.14, 0, wr * 0.2, 0.28, 6, '#8a8f98'); g.pop();
    }
    if (kind === 'suv') g.box(0, 0.3, 0, W + 0.06, 0.12, L - 1.9, '#2a2d33');
    g.bbox(0, 0.3, 0, W, H, L, 0.12, P);
    // полоса вдоль борта и ручки дверей
    for (const sx of [-1, 1]) { g.box(sx * (W / 2 + 0.004), 0.3 + H * 0.55, 0, 0.01, 0.05, L - 0.6, kind === 'taxi' ? '#2a2d33' : '#ffffff'); g.box(sx * (W / 2 + 0.01), 0.3 + H * 0.75, 0.2, 0.02, 0.04, 0.18, '#c9ccd2'); g.box(sx * (W / 2 + 0.01), 0.3 + H * 0.75, -0.75, 0.02, 0.04, 0.18, '#c9ccd2'); }
    if (kind === 'taxi') for (let i = 0; i < 8; i++) for (const sx of [-1, 1]) g.box(sx * (W / 2 + 0.006), 0.3 + H * 0.3, -1.4 + i * 0.36, 0.01, 0.1, 0.18, i % 2 ? '#2a2d33' : '#ffffff');                          // кузов
    g.box(0, 0.24, 0, W - 0.1, 0.12, L - 0.2, D);                  // днище
    // бамперы и фары
    g.bbox(0, 0.28, L / 2 - 0.05, W + 0.04, 0.22, 0.2, 0.06, T); g.bbox(0, 0.28, -L / 2 + 0.05, W + 0.04, 0.22, 0.2, 0.06, T);
    for (const sx of [-1, 1]) {
      g.box(sx * (W / 2 - 0.3), 0.62, L / 2 + 0.003, 0.34, 0.13, 0.02, '#fffbe0');
      g.box(sx * (W / 2 - 0.25), 0.62, -L / 2 - 0.003, 0.3, 0.12, 0.02, '#e8463a');
    }
    g.box(0, 0.5, L / 2 + 0.004, 0.5, 0.1, 0.02, '#3a3d44');       // решётка
    g.box(0, 0.38, -L / 2 - 0.004, 0.42, 0.12, 0.02, '#f2f2f2');    // номер
    if (kind === 'van') {
      // кабина единым объёмом, лобовое стекло и боковые окна
      g.bbox(0, 0.3 + H, -0.1, W, 0.65, L - 0.4, 0.14, P);
      g.box(0, 0.4 + H, L / 2 - 0.31, W - 0.24, 0.45, 0.02, G);
      for (const sx of [-1, 1]) g.box(sx * W / 2 + sx * 0.003, 0.42 + H, 0.9, 0.02, 0.42, 1.0, G);
    } else if (kind === 'pickup') {
      g.bbox(0, 0.3 + H, 0.55, W - 0.1, 0.62, 1.7, 0.14, P);
      g.box(0, 0.38 + H, 1.405, W - 0.3, 0.46, 0.02, G); g.box(0, 0.38 + H, -0.305, W - 0.3, 0.4, 0.02, G);
      for (const sx of [-1, 1]) g.box(sx * (W - 0.1) / 2 + sx * 0.003, 0.4 + H, 0.55, 0.02, 0.4, 1.3, G);
      g.box(0, 0.3 + H, -1.3, W - 0.2, 0.08, 1.8, '#3a3d44');      // кузов пикапа
      for (const sx of [-1, 1]) g.box(sx * (W / 2 - 0.05), 0.3 + H, -1.25, 0.1, 0.28, 1.9, P);
    } else {
      const cl = kind === 'hatch' ? 2.2 : kind === 'limo' ? 3.3 : kind === 'suv' ? 2.6 : 2.1, cz = kind === 'hatch' ? -0.35 : kind === 'suv' ? -0.3 : -0.15;
      g.bbox(0, 0.3 + H, cz, W - 0.16, 0.58, cl, 0.16, P);
      g.box(0, 0.36 + H, cz + cl / 2 + 0.005, W - 0.36, 0.42, 0.02, G);
      g.box(0, 0.36 + H, cz - cl / 2 - 0.005, W - 0.36, 0.4, 0.02, G);
      for (const sx of [-1, 1]) { g.box(sx * (W - 0.16) / 2 + sx * 0.004, 0.38 + H, cz + cl / 2 - 0.62, 0.02, 0.38, 0.8, G); g.box(sx * (W - 0.16) / 2 + sx * 0.004, 0.38 + H, cz - cl / 2 + 0.55, 0.02, 0.38, 0.7, G2); if (kind === 'limo') g.box(sx * (W - 0.16) / 2 + sx * 0.004, 0.38 + H, cz, 0.02, 0.38, 0.9, G2); }
      if (kind === 'taxi') { g.bbox(0, 0.88 + H, cz, 0.7, 0.2, 0.3, 0.04, '#ffcc2a'); g.box(0, 0.93 + H, cz + 0.152, 0.5, 0.1, 0.01, '#2a2d33'); }
      if (kind === 'suv') { for (const sx of [-0.55, 0.55]) g.box(sx, 0.88 + H, cz, 0.06, 0.06, cl - 0.3, '#2a2d33'); }
      if (kind === 'limo') { g.box(0, 0.3 + H * 0.5, 0, W + 0.02, 0.04, L - 0.4, '#d8dce2'); g.box(0, 0.88 + H, cz, 0.6, 0.012, 1.2, '#2a2d33'); }
      if (kind === 'retro') {   // белая крыша, хромированные крылья и круглые фары
        g.bbox(0, 0.86 + H, cz, W - 0.2, 0.06, cl - 0.1, 0.03, '#f6f3ea');
        for (const sx of [-1, 1]) { g.box(sx * (W / 2 + 0.01), 0.42, 0, 0.03, 0.05, L - 0.3, '#e8ecf0'); g.cyl(sx * (W / 2 - 0.32), 0.62, L / 2 + 0.01, 0.13, 0.03, 10, '#fffbe0'); }
        g.box(0, 0.3, L / 2 + 0.08, W + 0.1, 0.12, 0.08, '#e8ecf0'); g.box(0, 0.3, -L / 2 - 0.08, W + 0.1, 0.12, 0.08, '#e8ecf0');
      }
    }
    // зеркала
    for (const sx of [-1, 1]) g.box(sx * (W / 2 + 0.08), 0.82, L / 2 - 1.35, 0.14, 0.1, 0.08, '#2a2d33');
    return g;
  },
  // спорткар: низкий, с антикрылом
  sportGeo() {
    const g = new Geo(), P = MK.paint, G = '#2a3a48', L = 4.5, W = 1.9;
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) { g.push(M4.mul(M4.T(sx * (W / 2 - 0.1), 0.32, sz * (L / 2 - 0.8)), M4.RZ(Math.PI / 2))); g.cyl(0, -0.15, 0, 0.33, 0.3, 14, '#1d1f24'); g.cyl(0, -0.155, 0, 0.22, 0.31, 10, '#ffcc3a'); g.pop(); }
    g.bbox(0, 0.22, 0, W, 0.42, L, 0.14, P); g.box(0, 0.18, 0, W - 0.1, 0.1, L - 0.3, '#1d1f24');
    g.bbox(0, 0.64, -0.2, W - 0.4, 0.34, 1.7, 0.16, G);
    g.bbox(0, 0.64, 0.9, W - 0.2, 0.06, 1.2, 0.03, P);
    g.box(0, 0.95, -L / 2 + 0.25, W - 0.1, 0.06, 0.4, '#1d1f24'); for (const sx of [-0.6, 0.6]) g.box(sx, 0.64, -L / 2 + 0.3, 0.06, 0.32, 0.08, '#1d1f24');
    for (const sx of [-1, 1]) { g.box(sx * (W / 2 - 0.3), 0.48, L / 2 + 0.003, 0.4, 0.08, 0.02, '#fffbe0'); g.box(sx * (W / 2 - 0.3), 0.5, -L / 2 - 0.003, 0.4, 0.08, 0.02, '#ff2a2a'); g.box(sx * (W / 2 + 0.003), 0.45, 0, 0.01, 0.06, L - 0.8, '#ffffff'); }
    g.box(0, 0.66, 0, 0.3, 0.01, L - 0.2, '#ffffff');
    return g;
  },
  // дом на колёсах
  camperGeo() {
    const g = new Geo(), P = MK.paint, G = '#a9d6ef', L = 5.6, W = 2.1;
    for (const sx of [-1, 1]) for (const z of [1.9, -1.6]) { g.push(M4.mul(M4.T(sx * (W / 2 - 0.12), 0.38, z), M4.RZ(Math.PI / 2))); g.cyl(0, -0.14, 0, 0.38, 0.28, 14, '#25272c'); g.cyl(0, -0.145, 0, 0.2, 0.29, 10, '#c9ccd2'); g.pop(); }
    g.bbox(0, 0.3, 0, W, 2.2, L, 0.18, { side: '#f6f3ea', top: '#e8e4da' });
    g.bbox(0, 2.5, 1.3, W - 0.1, 0.5, 1.6, 0.14, '#f6f3ea');
    for (const sx of [-1, 1]) { g.box(sx * (W / 2 + 0.005), 0.9, 0, 0.01, 0.3, L - 0.4, P); g.box(sx * (W / 2 + 0.005), 1.25, 0, 0.01, 0.1, L - 0.4, P); g.box(sx * (W / 2 + 0.008), 1.75, -0.8, 0.02, 0.6, 1.4, G); g.box(sx * (W / 2 + 0.008), 1.6, 1.9, 0.02, 0.6, 0.9, G); }
    g.box(0, 1.55, L / 2 + 0.005, W - 0.3, 0.7, 0.02, G);
    for (const sx of [-1, 1]) { g.box(sx * (W / 2 - 0.3), 0.7, L / 2 + 0.003, 0.3, 0.12, 0.02, '#fffbe0'); g.box(sx * (W / 2 - 0.25), 0.7, -L / 2 - 0.003, 0.26, 0.14, 0.02, '#e8463a'); }
    g.cyl(0.4, 2.5, -1.3, 0.35, 0.18, 10, '#d9dce2'); g.box(-0.4, 2.5, -1.0, 0.8, 0.05, 1.2, '#2a3a48');
    return g;
  },
  busGeo() {
    const g = new Geo(), P = MK.paint, G = '#a9d6ef';
    for (const sx of [-1, 1]) for (const z of [3.0, -2.8]) { g.push(M4.mul(M4.T(sx * 1.08, 0.5, z), M4.RZ(Math.PI / 2))); g.cyl(0, -0.17, 0, 0.5, 0.34, 14, '#25272c'); g.cyl(0, -0.175, 0, 0.26, 0.35, 10, '#c9ccd2'); g.pop(); }
    g.bbox(0, 0.35, 0, 2.5, 2.7, 9, 0.22, { side: P, top: '#e8eef5' });
    g.box(0, 0.35, 0, 2.52, 0.5, 8.9, '#2a2d33');
    for (const sx of [-1, 1]) for (let i = 0; i < 6; i++) g.box(sx * 1.255, 1.5, -3.6 + i * 1.35, 0.02, 0.95, 1.15, G);
    g.box(0, 1.35, 4.505, 2.2, 1.25, 0.02, G); g.box(0, 2.72, 4.51, 1.8, 0.3, 0.01, '#2a2d33'); g.box(0.2, 2.75, 4.515, 1.0, 0.2, 0.01, '#ffcc3a');
    g.box(1.255, 0.6, 3.3, 0.03, 1.9, 1.2, '#2a2d33'); g.box(1.27, 0.7, 3.3, 0.02, 1.6, 0.04, '#9aa0a8');
    for (const sx of [-0.85, 0.85]) g.box(sx, 0.75, 4.505, 0.4, 0.18, 0.02, '#fffbe0');
    g.box(0, 3.05, -1, 1.6, 0.2, 3, '#d8dce2');
    return g;
  },
  tankerGeo() {
    const g = new Geo();
    for (const sx of [-1, 1]) for (const z of [2.6, -1.3, -2.6]) { g.push(M4.mul(M4.T(sx * 1.05, 0.48, z), M4.RZ(Math.PI / 2))); g.cyl(0, -0.16, 0, 0.48, 0.32, 14, '#25272c'); g.cyl(0, -0.165, 0, 0.24, 0.33, 10, '#c9ccd2'); g.pop(); }
    g.bbox(0, 0.45, 2.7, 2.3, 2.0, 1.8, 0.18, { side: '#e8463a', top: '#f2f2f2' });
    g.box(0, 1.55, 3.605, 2.0, 0.7, 0.02, '#a9d6ef'); for (const sx of [-0.8, 0.8]) g.box(sx, 0.75, 3.61, 0.4, 0.16, 0.02, '#fffbe0');
    g.box(0, 0.4, 0, 1.9, 0.25, 7.2, '#2a2d33');
    g.push(M4.mul(M4.T(0, 1.75, -1.0), M4.RX(Math.PI / 2))); g.cyl(0, -2.45, 0, 1.1, 4.9, 20, '#dfe4ea', { top: '#c9ced6' }); g.pop();
    for (const z of [-3.0, -1.0, 1.0]) g.push(M4.mul(M4.T(0, 1.75, z), M4.RX(Math.PI / 2))), g.cyl(0, -0.05, 0, 1.13, 0.1, 20, '#e8463a'), g.pop();
    g.box(0, 2.85, -1.0, 0.5, 0.1, 4, '#9aa0a8');
    for (const sx of [-1, 1]) g.box(sx * 1.13, 1.75, -1.0, 0.02, 0.4, 2.8, '#ffcc3a');
    return g;
  },
  displayGeo() {
    const g = new Geo();
    g.bbox(0, 0, 0, 1.8, 0.85, 0.7, 0.05, { side: '#e8463a', top: '#f4efe4' });
    g.box(0, 0.85, 0, 1.75, 0.05, 0.65, '#d9dce2');
    g.box(0, 0.9, -0.3, 1.75, 0.55, 0.04, '#bfe6f5'); for (const sx of [-0.875, 0.875]) g.box(sx, 0.9, 0, 0.04, 0.55, 0.65, '#bfe6f5');
    g.box(0, 1.45, 0, 1.8, 0.06, 0.7, '#e8463a'); g.box(0, 1.52, -0.3, 1.2, 0.3, 0.04, '#ffcc3a');
    return g;
  },
  wcGeo() {
    const g = new Geo(), wall = { side: '#e9f1f6', top: '#cfd9e0' };
    g.flat(0, 0, 4.6, 3.6, 0.02, '#cfd9e0');
    g.box(0, 0, 1.75, 4.6, 0.95, 0.2, wall); g.box(-2.25, 0, 0, 0.2, 0.95, 3.6, wall); g.box(2.25, 0, 0, 0.2, 0.95, 3.6, wall); g.box(0, 0, 0.3, 0.2, 0.95, 2.9, wall);
    for (const sx of [-1.1, 1.1]) {
      g.box(sx - 0.75, 0, -1.75, 0.6, 0.95, 0.2, wall); g.box(sx + 0.75, 0, -1.75, 0.6, 0.95, 0.2, wall);
      g.bbox(sx, 0, 0.7, 0.55, 0.45, 0.65, 0.08, '#ffffff'); g.bbox(sx, 0.45, 1.25, 0.55, 0.5, 0.2, 0.05, '#ffffff'); g.cyl(sx, 0.45, 0.62, 0.22, 0.04, 12, '#e8eef5');
      g.cyl(sx + 0.75, 0.55, 1.5, 0.1, 0.22, 8, '#ffffff', { top: '#f2f2f2' });
    }
    // табличка
    g.push(M4.T(0, 0, -2.1)); g.cyl(-1.9, 0, 0, 0.05, 2.0, 6, '#5d6672'); g.bbox(-1.9, 2.0, 0, 0.9, 0.6, 0.1, 0.03, { side: '#2f7bd0', top: '#ffffff' }); g.box(-2.05, 2.15, 0.055, 0.16, 0.3, 0.01, '#ffffff'); g.box(-1.75, 2.15, 0.055, 0.16, 0.3, 0.01, '#ff8fb0'); g.pop();
    return g;
  },
  dirtGeo() {
    const g = new Geo();
    for (let i = 0; i < 5; i++) g.flat((hashN(i) - 0.5) * 0.9, (hashN(i + 9) - 0.5) * 0.9, 0.3 + hashN(i + 3) * 0.3, 0.2 + hashN(i + 4) * 0.25, 0.03, '#7a6a3a', 0.08);
    g.box(0.2, 0.03, 0.3, 0.18, 0.05, 0.12, '#ffffff'); g.box(-0.3, 0.03, -0.2, 0.15, 0.04, 0.1, '#f2f2f2');
    return g;
  },
  tankGeo() {
    const g = new Geo();
    g.flat(0, 0, 2.2, 2.2, 0.01, '#9aa2ad', 0.2);
    for (let i = 0; i < 8; i++) g.flat(-1.0 + i * 0.29, -1.05, 0.15, 0.1, 0.015, i % 2 ? '#ffcc3a' : '#2a2d33');
    g.cyl(0, 0, 0, 0.55, 0.12, 16, '#5d6672', { top: '#7a828e' }); g.cyl(0, 0.12, 0, 0.35, 0.05, 12, '#3e444e');
    // стойка с указателем уровня
    g.push(M4.T(0, 0, -1.6)); g.box(0, 0, 0, 0.9, 1.9, 0.18, '#e8463a'); g.box(0, 0.25, 0.095, 0.5, 1.4, 0.01, '#20323d'); g.box(0, 1.75, 0.095, 0.7, 0.12, 0.01, '#ffffff'); g.pop();
    return g;
  },
  trashGeo(k) {
    const g = new Geo();
    if (k === 0) { g.push(M4.RZ(Math.PI / 2)); g.cyl(0, -0.12, 0, 0.06, 0.24, 8, '#e8463a', { top: '#c9ccd2' }); g.pop(); }
    else if (k === 1) { g.sph(0, 0.08, 0, 0.12, '#f2f2f2', 7, 0.7); g.sph(0.08, 0.06, 0.05, 0.08, '#e6e6e6', 6, 0.7); }
    else { g.box(0, 0, 0, 0.26, 0.03, 0.18, '#c89a62'); g.box(0.03, 0.03, 0.02, 0.15, 0.02, 0.1, '#e8463a'); }
    return g;
  },
  skatesGeo() {
    const g = new Geo();
    for (const sx of [-0.17, 0.17]) { g.bbox(sx, 0.12, 0, 0.2, 0.32, 0.38, 0.05, '#ff6a00'); g.box(sx, 0.08, 0, 0.16, 0.05, 0.44, '#2a2d33'); for (const z of [-0.15, 0.15]) { g.push(M4.mul(M4.T(sx, 0.05, z), M4.RZ(Math.PI / 2))); g.cyl(0, -0.04, 0, 0.05, 0.08, 8, '#ffcc3a'); g.pop(); } }
    return g;
  },
  nyTreeGeo() {
    const g = new Geo();
    g.cyl(0, 0, 0, 0.16, 0.5, 8, '#7a5230');
    for (let i = 0; i < 4; i++) g.cyl(0, 0.4 + i * 0.6, 0, 1.15 - i * 0.24, 0.9, 10, '#2f8a4a', { r2: 0.05, flat: true });
    for (let i = 0; i < 18; i++) { const a = i * 2.4, y = 0.6 + (i % 6) * 0.38, r = 1.0 - (i % 6) * 0.15; g.sph(Math.cos(a) * r, y, Math.sin(a) * r, 0.09, ['#e8463a', '#ffcc3a', '#2f7bd0', '#ff8fd8'][i % 4], 6); }
    g.push(M4.T(0, 3.0, 0)); for (let k = 0; k < 5; k++) { const a = k / 5 * Math.PI * 2; g.tri([0, 0.25, 0], [Math.sin(a) * 0.12, 0, Math.cos(a) * 0.12], [Math.sin(a + 1.2) * 0.25, 0.12, Math.cos(a + 1.2) * 0.25], '#ffd34a'); } g.sph(0, 0.1, 0, 0.12, '#ffd34a', 6); g.pop();
    return g;
  },
  // гирлянда вдоль задней кромки навеса
  garlandGeo() {
    const g = new Geo();
    for (let i = 0; i <= 68; i++) { const x = -17 + i * 0.5, y = 4.45 - Math.abs(Math.sin(i * 0.5)) * 0.35; g.sph(x, y, 0, 0.08, ['#ff4a4a', '#ffd34a', '#5ad1ff', '#7dff6a'][i % 4], 5); }
    return g;
  },
  truckGeo() {
    const g = new Geo();
    for (const sx of [-1, 1]) for (const z of [2.2, -1.2, -2.4]) { g.push(M4.mul(M4.T(sx * 1.05, 0.45, z), M4.RZ(Math.PI / 2))); g.cyl(0, -0.16, 0, 0.45, 0.32, 12, '#25272c'); g.cyl(0, -0.165, 0, 0.22, 0.33, 10, '#c9ccd2'); g.pop(); }
    g.bbox(0, 0.4, 2.3, 2.3, 2.1, 1.9, 0.18, '#f2f2f2');
    g.box(0, 1.55, 3.255, 2.0, 0.7, 0.02, '#a9d6ef');
    g.bbox(0, 0.5, -0.9, 2.4, 2.8, 4.6, 0.08, { side: '#2f7bd0', top: '#e8eef5' });
    g.box(0, 1.6, -0.9, 2.42, 0.5, 3.6, '#ffffff');
    g.box(0, 0.3, 0.5, 2.0, 0.3, 7.4, '#2a2d33');
    return g;
  },

  /* ================= станции ================= */
  // колонка: 0 — простая, 1 — современная, 2 — премиум
  pumpGeo(lv) {
    const g = new Geo();
    const body = [PAL.white, '#eef3f8', '#2a2d36'][lv], top = [PAL.red, '#2f7bd0', '#d9a632'][lv], scr = ['#7cf0b0', '#7fd8ff', '#ffd34a'][lv];
    g.bbox(0, 0, 0, 2.8, 0.22, 1.4, 0.06, { side: lv === 2 ? '#3a3d48' : '#e9b52c', top: '#f4f1ea' });     // островок
    g.box(0, 0.22, 0, 2.5, 0.04, 1.1, lv === 2 ? '#c9a24a' : '#d9dce2');
    const h = lv ? 2.05 : 1.75;
    g.bbox(0, 0.26, 0, 0.9, h, 0.62, 0.08, { side: body, top });
    g.box(0, h - 0.2, 0.315, 0.74, 0.42, 0.02, top);
    g.box(0, h - 0.15, 0.33, lv ? 0.64 : 0.5, lv ? 0.3 : 0.18, 0.01, '#20323d');                  // экран
    g.box(0, h - 0.13, 0.336, lv ? 0.54 : 0.4, lv ? 0.2 : 0.1, 0.005, scr);
    if (lv) { g.box(-0.455, 0.3, 0, 0.02, h - 0.1, 0.5, scr); g.box(0.455, 0.3, 0, 0.02, h - 0.1, 0.5, scr); g.bbox(0, h + 0.26, 0, 1.0, 0.16, 0.7, 0.05, top); }
    if (lv === 2) { g.box(0, 0.6, 0.33, 0.5, 0.06, 0.02, '#d9a632'); g.sph(0, h + 0.55, 0, 0.14, '#ffd34a', 10); }
    for (const sx of [-0.22, 0.22]) { g.box(sx, 0.95, 0.33, 0.16, 0.36, 0.04, '#3a3d44'); g.box(sx, 1.02, 0.36, 0.08, 0.14, 0.08, sx < 0 ? '#ffcc3a' : '#2fae6a'); }
    // шланги
    for (const sx of [-1, 1]) { g.push(M4.mul(M4.T(sx * 0.46, 0.5, 0.18), M4.RZ(sx * 0.1))); g.cyl(0, 0, 0, 0.035, 0.8, 6, '#2a2a2a'); g.pop(); }
    // колонны-отбойники
    for (const sx of [-1.2, 1.2]) g.cyl(sx, 0.22, 0, 0.09, 0.7, 10, '#ffcc3a', { top: '#2a2d33' });
    return g;
  },
  // столик кафе с двумя скамейками и зонтом
  cafeTableGeo() {
    const g = new Geo();
    g.cyl(0, 0, 0, 0.08, 0.74, 8, '#5d6672'); g.bbox(0, 0.7, 0, 1.4, 0.06, 0.9, 0.04, PAL.wood);
    for (const z of [-1.0, 1.0]) { g.box(0, 0.42, z, 1.5, 0.07, 0.4, PAL.wood); for (const x of [-0.6, 0.6]) g.box(x, 0, z, 0.08, 0.42, 0.3, '#3e444e'); }
    g.cyl(0, 0.76, 0, 0.04, 1.9, 6, '#e8e8e8'); g.cyl(0, 2.5, 0, 0.75, 0.3, 10, PAL.red, { r2: 0.05, flat: true }); g.cyl(0, 2.48, 0, 0.77, 0.06, 10, '#ffffff');
    return g;
  },
  // кровать отеля: 0 — застелена, 1 — смята после гостя, 2 — в ней спит гость
  bedGeo(st) {
    const g = new Geo();
    g.bbox(0, 0, 0, 1.3, 0.35, 2.1, 0.06, '#8a5a34'); g.box(0, 0.35, 0.98, 1.3, 0.55, 0.12, '#7a4a2a');
    g.bbox(0, 0.35, 0, 1.2, 0.18, 1.95, 0.06, '#ffffff');
    g.bbox(0, 0.53, 0.68, 0.9, 0.14, 0.42, 0.07, st === 1 ? '#e9e4d8' : '#ffffff');
    if (st === 1) { g.push(M4.mul(M4.T(0.1, 0.55, -0.25), M4.RY(0.35))); g.bbox(0, 0, 0, 1.15, 0.12, 1.1, 0.08, '#6f8fbf'); g.pop(); g.box(-0.45, 0.42, -0.95, 0.5, 0.06, 0.3, '#6f8fbf'); }
    else { g.bbox(0, 0.53, -0.3, 1.24, 0.06, 1.35, 0.03, '#4a7ac0'); g.box(0, 0.6, 0.38, 1.24, 0.04, 0.12, '#ffffff'); }
    if (st === 2) { g.bbox(0, 0.59, -0.2, 0.7, 0.22, 1.0, 0.1, '#4a7ac0'); g.sph(0, 0.7, 0.62, 0.17, '#f1c9a5', 8); g.sph(0, 0.76, 0.66, 0.15, '#5a3b22', 8, 0.8); }
    return g;
  },
  neonGeo() {
    const g = new Geo();
    g.box(0, 0, 0, 0.9, 0.3, 0.6, PAL.curb); g.bbox(0, 0.3, 0, 0.5, 4.4, 0.4, 0.06, '#2a2d36');
    g.bbox(0, 4.4, 0, 2.6, 1.6, 0.35, 0.08, '#2a2d36');
    return g;
  },
  neonGlowGeo() {
    const g = new Geo();
    g.box(0, 4.55, 0.18, 2.3, 0.08, 0.02, '#ff4fd8'); g.box(0, 5.75, 0.18, 2.3, 0.08, 0.02, '#ff4fd8');
    g.box(-0.6, 4.85, 0.185, 0.18, 0.6, 0.02, '#4ff0ff'); g.box(-0.35, 5.35, 0.185, 0.55, 0.14, 0.02, '#4ff0ff'); g.box(-0.35, 4.95, 0.185, 0.45, 0.12, 0.02, '#4ff0ff');
    g.box(0.45, 5.1, 0.185, 0.9, 0.34, 0.02, '#ffd34a'); g.box(0.45, 5.1, 0.19, 0.6, 0.12, 0.02, '#2a2d36');
    g.box(0, 0.6, 0.205, 0.3, 3.6, 0.02, '#4ff0ff');
    return g;
  },
  registerGeo() {
    const g = new Geo();
    g.bbox(0, 0, 0, 2.6, 0.95, 0.9, 0.06, { side: '#d9483b', top: '#f4efe4' });
    g.box(0, 0.25, 0.455, 2.4, 0.12, 0.01, '#ffffff');
    g.bbox(-0.6, 0.95, 0, 0.5, 0.16, 0.4, 0.04, '#3a3d44');            // касса
    g.push(M4.mul(M4.T(-0.6, 1.11, -0.05), M4.RX(-0.4))); g.bbox(0, 0, 0, 0.42, 0.3, 0.05, 0.02, '#2a2d33'); g.box(0, 0.05, 0.027, 0.34, 0.2, 0.005, '#7fc8ff'); g.pop();
    g.box(0.5, 0.95, 0.1, 0.5, 0.02, 0.36, '#9aa0a8');                // лента
    // стойка с жвачкой
    g.bbox(1.05, 0.95, 0.25, 0.3, 0.4, 0.25, 0.04, '#f2c230');
    for (let i = 0; i < 3; i++) g.box(1.05, 1.0 + i * 0.12, 0.38, 0.24, 0.08, 0.02, ['#ff6fb0', '#5ad1ff', '#8dff7a'][i]);
    return g;
  },
  coffeeGeo() {
    const g = new Geo();
    g.bbox(0, 0, 0, 1.3, 0.9, 0.7, 0.05, { side: '#8a5a34', top: '#e9dfd0' });
    g.bbox(0, 0.9, -0.05, 0.6, 0.75, 0.5, 0.06, { side: '#2a2d33', top: '#3a3d44' });
    g.box(0, 1.35, 0.205, 0.4, 0.2, 0.02, '#c98a4a');
    g.box(0, 1.15, 0.2, 0.2, 0.08, 0.1, '#9aa0a8');
    g.cyl(0, 0.92, 0.12, 0.06, 0.12, 8, '#ffffff', { r2: 0.075 });
    for (let i = 0; i < 4; i++) g.cyl(0.45, 0.9 + i * 0.13, 0.1, 0.065, 0.13, 8, '#ffffff', { r2: 0.08 });
    return g;
  },
  grillGeo() {
    const g = new Geo();
    g.bbox(0, 0, 0, 1.3, 0.9, 0.7, 0.05, { side: '#c9ccd2', top: '#e9edf2' });
    g.bbox(0, 0.9, 0, 0.9, 0.42, 0.55, 0.05, { side: '#9aa0a8', top: '#b8bec6' });
    g.box(0, 1.0, 0.28, 0.8, 0.28, 0.01, '#ffd9a0');
    for (let i = 0; i < 5; i++) { g.push(M4.mul(M4.T(-0.32 + i * 0.16, 1.1, 0.1), M4.RX(Math.PI / 2))); g.cyl(0, -0.2, 0, 0.035, 0.4, 6, '#c8562f'); g.pop(); }
    return g;
  },
  officeGeo() {
    const g = new Geo();
    // будка: пол, задняя и боковые стенки, крыша-козырёк
    g.bbox(0, 0, -0.1, 2.6, 0.1, 2.2, 0.04, '#c9ccd2');
    g.box(0, 0.1, -1.1, 2.6, 0.9, 0.12, { side: '#f3efe7', top: '#2f7bd0' }); for (const sx of [-1.3, 1.3]) g.box(sx, 0.1, -0.5, 0.12, 0.9, 1.3, { side: '#f3efe7', top: '#2f7bd0' });
    for (const sx of [-1.1, 1.1]) g.cyl(sx, 0.1, -1.2, 0.05, 2.0, 6, '#5d6672');
    g.bbox(0, 1.9, -1.2, 2.5, 0.55, 0.12, 0.04, { side: '#2f7bd0', top: '#ffffff' }); g.box(0, 2.0, -1.13, 2.1, 0.32, 0.01, '#ffffff'); g.box(0, 2.12, -1.12, 1.4, 0.08, 0.01, '#2f7bd0');
    g.bbox(0, 0, 0, 1.6, 0.78, 0.8, 0.05, { side: '#7a5a3a', top: '#a87c50' });
    g.box(0, 0.78, -0.05, 0.5, 0.32, 0.03, '#2a2d33'); g.box(0, 0.83, -0.03, 0.44, 0.24, 0.005, '#7fc8ff');
    g.box(-0.5, 0.78, 0.15, 0.36, 0.03, 0.26, '#ffffff');
    // доска с графиком
    g.box(0, 1.3, -0.55, 1.8, 1.2, 0.06, '#f4f6f8'); g.box(0, 1.25, -0.52, 1.9, 0.06, 0.08, '#8a5a34');
    for (let i = 0; i < 5; i++) g.box(-0.6 + i * 0.3, 1.45, -0.515, 0.2, 0.1 + i * 0.1, 0.01, ['#2fae6a', '#2f7bd0', '#ffcc3a', '#e8463a', '#8a6ad0'][i]);
    g.push(M4.T(0, 0, 0.75)); g.cyl(0, 0, 0, 0.26, 0.45, 12, '#2a2d33'); g.bbox(0, 0.45, 0, 0.55, 0.1, 0.55, 0.04, '#e8463a'); g.bbox(0, 0.55, 0.22, 0.55, 0.6, 0.1, 0.04, '#e8463a'); g.pop();
    return g;
  },
  // ступенчатый стеллаж: два яруса видны сверху
  shelfGeo() {
    const g = new Geo(), F = '#3f7fc2', S = '#eef2f6';
    g.bbox(0, 0, 0, 2.4, 0.12, 0.9, 0.03, '#2d5f94');
    g.bbox(0, 0.12, 0.2, 2.3, 0.38, 0.44, 0.03, { side: F, top: S });
    g.bbox(0, 0.12, -0.21, 2.3, 0.83, 0.44, 0.03, { side: F, top: S });
    for (const sx of [-1.17, 1.17]) g.box(sx, 0.12, -0.02, 0.06, 0.95, 0.9, '#2d5f94');
    g.box(0, 0.4, 0.425, 2.3, 0.08, 0.02, '#ffcc3a'); g.box(0, 0.85, 0.015, 2.3, 0.08, 0.02, '#ffcc3a');
    g.box(0, 0.95, -0.43, 2.4, 0.5, 0.06, F); g.box(0, 1.3, -0.4, 2.0, 0.18, 0.02, '#ffffff');
    return g;
  },
  // ящики/товар на поддоне склада
  palletGeo(t) {
    const g = new Geo();
    g.box(0, 0, 0, 1.5, 0.14, 1.3, '#c89a62'); for (const z of [-0.5, 0, 0.5]) g.box(0, 0.14, z, 1.5, 0.05, 0.2, '#b6884f');
    for (let y = 0; y < 3; y++) for (let x = -1; x <= 1; x += 2) for (let z = -1; z <= 1; z += 2) {
      g.push(M4.T(x * 0.35, 0.19 + y * 0.36, z * 0.3)); this.itemInto(g, t, 1.25); g.pop();
    }
    return g;
  },
  itemGeo(t) { const g = new Geo(); this.itemInto(g, t, 1); return g; },
  itemInto(g, t, s) {
    g.push(M4.S(s));
    if (t === 'chips') { g.bbox(0, 0, 0, 0.38, 0.3, 0.16, 0.05, { side: '#e8463a', top: '#c7362c' }); g.box(0, 0.08, 0.081, 0.22, 0.14, 0.005, '#ffcc3a'); g.box(0, 0.3, 0, 0.36, 0.04, 0.1, '#c7362c'); }
    else if (t === 'water') { for (const x of [-0.11, 0.11]) for (const z of [-0.07, 0.07]) { g.cyl(x, 0, z, 0.075, 0.24, 8, '#7fc8ff', { top: '#5aaee8' }); g.cyl(x, 0.24, z, 0.03, 0.05, 6, '#2f7bd0'); } g.box(0, 0.08, 0, 0.42, 0.08, 0.3, '#2f7bd0'); }
    else if (t === 'anti') { g.bbox(0, 0, 0, 0.26, 0.34, 0.16, 0.04, { side: '#3fd0c8', top: '#2aa8a0' }); g.cyl(0.07, 0.34, 0, 0.04, 0.06, 6, '#e8463a'); g.box(0, 0.08, 0.081, 0.18, 0.14, 0.005, '#ffffff'); g.box(-0.13, 0.12, 0, 0.03, 0.14, 0.08, '#2aa8a0'); }
    else if (t === 'candy') { g.bbox(0, 0, 0, 0.4, 0.08, 0.2, 0.02, { side: '#6b3d22', top: '#8a5230' }); g.box(0, 0.08, 0, 0.36, 0.005, 0.16, '#c7362c'); g.box(0, 0.085, 0, 0.12, 0.005, 0.18, '#ffcc3a'); g.bbox(0, 0.09, 0, 0.36, 0.07, 0.18, 0.02, { side: '#c7362c', top: '#e8463a' }); }
    else if (t === 'ice') { g.cyl(0, 0, 0, 0.05, 0.2, 8, '#f2c070', { r2: 0.1, flat: true }); g.sph(0, 0.24, 0, 0.11, '#ff9fc8', 8); g.sph(0.02, 0.33, 0.01, 0.07, '#fff3e0', 8); }
    else if (t === 'hotdog') { g.bbox(0, 0, 0, 0.3, 0.08, 0.13, 0.03, '#f0c070'); g.push(M4.mul(M4.T(-0.17, 0.08, 0), M4.RZ(-Math.PI / 2))); g.cyl(0, 0, 0, 0.035, 0.34, 8, '#d0563a'); g.pop(); g.box(0, 0.115, 0, 0.24, 0.01, 0.02, '#ffd34a'); }
    else if (t === 'coffee') { g.cyl(0, 0, 0, 0.065, 0.17, 10, '#ffffff', { r2: 0.085, top: '#6b3d22' }); g.cyl(0, 0.06, 0, 0.074, 0.06, 10, '#8a5230', { open: true }); g.cyl(0, 0.17, 0, 0.09, 0.025, 10, '#e8e8e8', { top: '#d9d9d9' }); }
    else if (t === 'toy') { g.bbox(0, 0, 0, 0.34, 0.34, 0.2, 0.03, { side: '#8a6ad0', top: '#6f52b8' }); g.box(0, 0.06, 0.101, 0.26, 0.24, 0.005, '#fff3d6'); g.sph(0, 0.14, 0.09, 0.07, '#b07a48', 8); g.sph(0, 0.25, 0.09, 0.055, '#b07a48', 8); for (const x of [-0.045, 0.045]) g.sph(x, 0.3, 0.09, 0.022, '#8a5a30', 6); g.box(0, 0.34, 0, 0.12, 0.04, 0.02, '#ffcc3a'); }
    else if (t === 'oil') { g.bbox(0, 0, 0, 0.3, 0.32, 0.16, 0.04, { side: '#ffcc3a', top: '#f2b51c' }); g.cyl(0.08, 0.32, 0, 0.04, 0.06, 6, '#2a2d33'); g.box(0, 0.08, 0.081, 0.2, 0.12, 0.005, '#2a2d33'); }
    g.pop();
  },
  billGeo() {
    const g = new Geo();
    g.bbox(0, 0, 0, 0.42, 0.07, 0.24, 0.015, { side: '#3fa45a', top: '#5cc277' });
    g.box(0, 0.07, 0, 0.14, 0.004, 0.14, '#a6e6b4');
    return g;
  },
  padFrameGeo() {
    // пунктирная рамка 1×1 (масштабируется)
    const g = new Geo(), n = 6, w = 0.07;
    for (let i = 0; i < n; i++) {
      const a = -0.5 + (i + 0.15) / n, b = -0.5 + (i + 0.85) / n;
      g.flat((a + b) / 2, -0.5 + w / 2, b - a, w, 0, '#ffffff'); g.flat((a + b) / 2, 0.5 - w / 2, b - a, w, 0, '#ffffff');
      g.flat(-0.5 + w / 2, (a + b) / 2, w, b - a, 0, '#ffffff'); g.flat(0.5 - w / 2, (a + b) / 2, w, b - a, 0, '#ffffff');
    }
    return g;
  },
  arrowGeo() {
    const g = new Geo(), c = '#ffffff';
    g.quad([-0.18, 0, -0.5], [0.18, 0, -0.5], [0.18, 0, 0.15], [-0.18, 0, 0.15], c);
    g.tri([0.42, 0, 0.1], [0, 0, 0.62], [-0.42, 0, 0.1], c);
    return g;
  },

  /* ================= мир ================= */
  // Постоянный мир АЗС: земля, дорога, площадка, здания и сезонная растительность
  world(L, theme, opt) {
    const g = new Geo(), T = theme, ren = (opt && opt.ren) || 0;
    const hasShop = !opt || opt.shop !== 0, zb = Math.max(9.5, L.shopZ1);
    const sty = (opt && opt.sty) || {}, SY = k => STYLES[Math.min(5, sty[k] || 0)];
    // украшения зала по уровню дизайна: светильники на стенах, растения, золотой кант, неоновая полоса
    const styleDeco = (x0, x1, z0, z1, st) => {
      if (!st) return;
      const top = 0.9;
      if (st.panel) { g.box((x0 + x1) / 2, 0, z1 - 0.17, x1 - x0 - 0.3, 0.55, 0.04, st.panel); g.box(x0 + 0.17, 0, (z0 + z1) / 2, 0.04, 0.55, z1 - z0 - 0.3, st.panel); g.box(x1 - 0.17, 0, (z0 + z1) / 2, 0.04, 0.55, z1 - z0 - 0.3, st.panel); }
      if (st.gold) { g.box((x0 + x1) / 2, top, z1, x1 - x0 + 0.34, 0.08, 0.36, '#e0b24a'); g.box(x0, top, (z0 + z1) / 2, 0.36, 0.08, z1 - z0, '#e0b24a'); g.box(x1, top, (z0 + z1) / 2, 0.36, 0.08, z1 - z0, '#e0b24a'); }
      if (st.neon) { g.box((x0 + x1) / 2, top + 0.08, z1, x1 - x0, 0.06, 0.12, st.trim); g.box(x0, top + 0.08, (z0 + z1) / 2, 0.12, 0.06, z1 - z0, st.trim); g.box(x1, top + 0.08, (z0 + z1) / 2, 0.12, 0.06, z1 - z0, st.trim); }
      if (st.lamps) {
        for (let x = x0 + 1.5; x < x1 - 0.8; x += 3) { g.cyl(x, top, z1, 0.05, 0.5, 6, '#5d6672'); g.sph(x, top + 0.55, z1, 0.17, '#fff3b0', 8); }
        for (let z = z0 + 1.5; z < z1 - 0.8; z += 3) for (const x of [x0, x1]) { g.cyl(x, top, z, 0.05, 0.5, 6, '#5d6672'); g.sph(x, top + 0.55, z, 0.17, '#fff3b0', 8); }
      }
      if (st.plants) for (const [x, z] of [[x0 + 0.55, z1 - 0.55], [x1 - 0.55, z1 - 0.55]]) { g.cyl(x, 0, z, 0.28, 0.5, 10, '#e0b24a'); g.sph(x, 0.8, z, 0.4, '#3a9a52', 8); g.sph(x + 0.1, 1.1, z, 0.25, '#4fb466', 8); }
    };
    // трава
    g.flat(0, 0, 160, 120, -0.02, T.grass);
    for (let i = 0; i < 70; i++) { const x = (hashN(i) - 0.5) * 150, z = (hashN(i + 99) - 0.5) * 110; if (Math.abs(x) < 26 && z > -26 && z < 18) continue; g.flat(x, z, 3 + hashN(i + 7) * 5, 2 + hashN(i + 3) * 4, -0.01, T.grass2, 1); }
    // трасса
    g.flat(0, L.roadZ, 160, 8, 0, PAL.asphalt);
    g.flat(0, L.roadZ - 4.2, 160, 0.4, 0.005, PAL.curb); g.flat(0, L.roadZ + 4.2, 160, 0.4, 0.005, PAL.curb);
    for (let x = -78; x < 80; x += 4) g.flat(x, L.roadZ, 2.2, 0.16, 0.01, PAL.line);
    g.flat(0, L.roadZ - 3.6, 160, 0.1, 0.01, PAL.line); g.flat(0, L.roadZ + 3.6, 160, 0.1, 0.01, PAL.line);
    // полоса газона с кустами между трассой и площадкой, разрывы — въезд и выезд
    g.flat(0, L.roadZ + 4.8, 160, 1.2, 0.003, T.grass2);
    // асфальт площадки (проезд и стоянка у колонок)
    g.flat(0, (L.roadZ + 4.2 + L.pumpZ - 0.75) / 2, 44, L.pumpZ - 0.75 - L.roadZ - 4.2, 0.004, PAL.asphalt2, 0.3);
    for (const x of [L.inX, L.outX]) g.flat(x, L.roadZ + 4.8, 6, 1.3, 0.005, PAL.asphalt2);
    g.flat(0, L.laneZ + 1.35, 40, 0.1, 0.008, '#ffffff');
    for (let x = -19; x < 20; x += 2.4) g.flat(x, L.laneZ, 1.1, 0.1, 0.008, '#ffffff');
    // стрелки направления движения
    for (const x of [-14, 0, 14]) { g.tri([x + 0.9, 0.01, L.laneZ], [x - 0.1, 0.01, L.laneZ - 0.5], [x - 0.1, 0.01, L.laneZ + 0.5], '#ffffff'); g.flat(x - 0.7, L.laneZ, 1.2, 0.3, 0.01, '#ffffff'); }
    // пешеходная зона (бетон) от колонок до магазина
    g.flat(0, (L.pumpZ - 0.75 + L.shopZ0) / 2, 44, L.shopZ0 - L.pumpZ + 0.75, 0.006, PAL.concrete, 0.3);
    for (let x = -21; x <= 21; x += 3) g.flat(x, (L.pumpZ - 0.75 + L.shopZ0) / 2, 0.05, L.shopZ0 - L.pumpZ + 0.75, 0.008, PAL.concrete2);
    g.flat(0, L.pumpZ - 0.75, 44, 0.25, 0.012, PAL.curb);
    g.flat(L.storeX, (L.shopZ0 + 9.0) / 2, 11, 9.0 - L.shopZ0 + 1, 0.007, PAL.concrete, 0.3);
    g.flat(WC.x, WC.z, 6, 5.6, 0.007, PAL.concrete, 0.3);
    // навес над колонками: только рама и опоры, чтобы было видно, что под ним
    const cz = L.pumpZ - 1.4, cx0 = -17, cx1 = 17, ch = 4.6;
    for (const x of [-16, -5.2, 5.2, 16]) { g.cyl(x, 0, L.pumpZ, 0.22, ch, 12, PAL.white); g.box(x, 0, L.pumpZ, 0.7, 0.3, 0.7, PAL.curb); }
    const sF = SY('fuel'), cnC = sF ? sF.top : T.accent;
    g.box(0, ch, cz - 2.6, cx1 - cx0, 0.55, 0.3, { side: cnC, top: PAL.white });
    g.box(cx0, ch, cz - 1.3, 0.3, 0.55, 2.9, { side: cnC, top: PAL.white }); g.box(cx1, ch, cz - 1.3, 0.3, 0.55, 2.9, { side: cnC, top: PAL.white });
    if ((sty.fuel || 0) >= 2) { g.box(0, ch - 0.06, cz - 2.42, cx1 - cx0, 0.06, 0.06, sF.trim); g.box(cx0 + 0.18, ch - 0.06, cz - 1.3, 0.06, 0.06, 2.9, sF.trim); g.box(cx1 - 0.18, ch - 0.06, cz - 1.3, 0.06, 0.06, 2.9, sF.trim); }
    if ((sty.fuel || 0) >= 3) for (const x of [-16, -5.2, 5.2, 16]) for (const y of [1.6, 3.2]) g.sph(x, y, L.pumpZ + 0.24, 0.14, '#fff3b0', 8);
    if ((sty.fuel || 0) >= 4) for (const x of [-16, -5.2, 5.2, 16]) { g.cyl(x, 0.3, L.pumpZ, 0.26, 0.12, 12, '#e0b24a'); g.cyl(x, ch - 0.15, L.pumpZ, 0.26, 0.12, 12, '#e0b24a'); }
    if ((sty.fuel || 0) >= 5) { g.box(0, ch + 0.67, cz - 2.6, cx1 - cx0, 0.08, 0.1, sF.trim); g.box(0, ch + 0.67, cz - 0.1, cx1 - cx0, 0.08, 0.1, sF.trim); }
    g.box(0, ch + 0.55, cz - 2.6, cx1 - cx0, 0.12, 0.32, PAL.white);
    for (let x = -14; x <= 14; x += 4) g.box(x, ch + 0.2, cz - 1.4, 0.15, 0.1, 2.6, '#d9dce2');
    // стела с ценами у въезда
    g.push(M4.T(L.inX - 5, 0, L.roadZ + 6)); g.box(0, 0, 0, 1.4, 0.4, 0.6, PAL.curb); g.box(0, 0.4, 0, 1.2, 5, 0.4, T.accent); g.box(0, 4.2, 0.205, 1.0, 0.8, 0.02, PAL.white);
    for (let i = 0; i < 3; i++) { g.box(0, 1.2 + i * 0.9, 0.205, 1.0, 0.7, 0.02, '#20323d'); g.box(0.15, 1.35 + i * 0.9, 0.217, 0.6, 0.4, 0.01, ['#ffcc3a', '#7cf0b0', '#ff8a6a'][i]); } g.pop();
    // магазин: пол, низкие стены (разрез), передняя стена со стеклом
    const sx0 = L.shopX0, sx1 = L.shopX1, z0 = L.shopZ0, z1 = L.shopZ1, wh = 0.9, ww = 0.3;
    if (!hasShop) {   // пустырь под будущий магазин: гравий, конусы, ограждение
      g.flat((sx0 + sx1) / 2, (z0 + 9.5) / 2, sx1 - sx0, 9.5 - z0, 0.01, '#bdb39f', 0.5);
      for (let i = 0; i < 30; i++) g.flat(sx0 + hashN(i + 500) * (sx1 - sx0), z0 + hashN(i + 600) * (9.5 - z0), 0.5 + hashN(i) * 0.8, 0.4 + hashN(i + 1) * 0.6, 0.012, '#b3a890');
      for (const [x, z] of [[sx0 + 0.5, z0 + 0.4], [sx1 - 0.5, z0 + 0.4], [-3.5, z0 + 0.4], [6, z0 + 0.4]]) { g.cyl(x, 0, z, 0.22, 0.6, 8, '#ff7a1a', { r2: 0.04 }); g.cyl(x, 0.25, z, 0.17, 0.1, 8, '#ffffff', { r2: 0.13, open: true }); }
      for (let x = sx0 + 1.5; x < sx1 - 1; x += 3.2) if (Math.abs(x - L.doorX) > 2) { g.box(x, 0, z0 + 0.4, 2.0, 0.08, 0.3, '#3a3d44'); g.box(x, 0.45, z0 + 0.4, 2.0, 0.35, 0.1, '#ffcc3a'); for (let k = -2; k <= 2; k++) g.box(x + k * 0.4, 0.46, z0 + 0.46, 0.18, 0.33, 0.01, '#2a2d33'); }
    }
    if (hasShop) {
    const sS = SY('shop'), fl = sS ? sS.fl : ren ? ['#e8d6b8', '#d9c29c'] : [PAL.floor1, PAL.floor2];
    for (let x = sx0; x < sx1; x += 1) for (let z = z0; z < z1; z += 1) g.flat(x + 0.5, z + 0.5, 1, 1, 0.02, ((Math.floor(x) + Math.floor(z)) & 1) ? fl[0] : fl[1]);
    const wallC = sS ? { side: sS.side, top: sS.top } : ren ? { side: '#fffaf0', top: T.accent } : { side: PAL.wall, top: PAL.wall2 };
    styleDeco(sx0, sx1, z0, z1, sS);
    if (ren) {   // после ремонта: растения в кадках и ковровая дорожка
      for (const [x, z] of [[sx0 + 0.6, z0 + 0.6], [sx1 - 0.6, z1 - 0.6], [sx0 + 0.6, z1 - 0.6]]) { g.cyl(x, 0, z, 0.3, 0.45, 10, '#c9a24a'); g.sph(x, 0.75, z, 0.42, '#3a9a52', 8); g.sph(x + 0.12, 1.05, z - 0.05, 0.26, '#4fb466', 8); }
      g.flat(L.doorX, (z0 + z1) / 2, 1.3, z1 - z0 - 0.6, 0.024, '#c7564a');
    }
    g.box((sx0 + sx1) / 2, 0, z1, sx1 - sx0 + ww, wh, ww, wallC);
    g.box(sx0, 0, (z0 + z1) / 2, ww, wh, z1 - z0, wallC);
    g.box(sx1, 0, (z0 + L.sideZ - 1) / 2, ww, wh, L.sideZ - 1 - z0, wallC); g.box(sx1, 0, (L.sideZ + 1 + z1) / 2, ww, wh, z1 - L.sideZ - 1, wallC);
    g.flat(sx1 + 0.9, L.sideZ, 1.2, 2.2, 0.012, '#3a3d44', 0.2);
    g.box((sx0 + sx1) / 2, wh - 0.12, z1 + 0.16, sx1 - sx0 + ww, 0.12, 0.02, T.accent);
    // передняя стена тоже низкая (разрез), с проёмом двери и вывеской на стойках сбоку
    const fw = (a, b) => g.box((a + b) / 2, 0, z0, b - a, wh, ww, wallC);
    fw(sx0 - ww / 2, L.doorX - 1.3); fw(L.doorX + 1.3, sx1 + ww / 2);
    g.box((sx0 + sx1) / 2, wh - 0.12, z0 - 0.16, sx1 - sx0 + ww, 0.12, 0.02, T.accent);
    for (const x of [L.doorX - 1.3, L.doorX + 1.3]) g.box(x, 0, z0, 0.36, 1.25, 0.36, T.accent);
    g.push(M4.T(sx0 + 1.5, 0, z0 - 0.9)); g.cyl(-1.2, 0, 0, 0.07, 2.2, 6, '#5d6672'); g.cyl(1.2, 0, 0, 0.07, 2.2, 6, '#5d6672');
    g.bbox(0, 2.1, 0, 3.0, 0.8, 0.18, 0.06, { side: T.accent, top: PAL.white }); g.box(0, 2.25, 0.095, 2.6, 0.5, 0.01, PAL.white); g.pop();
    // коврик у входа
    g.flat(L.doorX, z0 - 0.9, 2.4, 1.2, 0.012, '#3a3d44', 0.2);
    }
    if (hasShop && (z1 < 9.4 || sx0 > -8.9)) {   // место под будущий зал: гравий и конусы
      if (z1 < 9.4) g.flat((sx0 + sx1) / 2, (z1 + 9.5) / 2 + 0.15, sx1 - sx0, 9.5 - z1 - 0.3, 0.01, '#bdb39f', 0.5);
      if (sx0 > -8.9) g.flat((-9 + sx0) / 2 - 0.15, (z0 + 9.5) / 2, sx0 + 9 - 0.3, 9.5 - z0, 0.01, '#bdb39f', 0.5);
      for (const [x, z] of [[-8.6, z0 + 0.4], [-8.6, 9.0], [sx1 - 0.5, 9.0], [sx0 - 0.6, 9.0]]) { g.cyl(x, 0, z, 0.22, 0.6, 8, '#ff7a1a', { r2: 0.04 }); g.cyl(x, 0.25, z, 0.17, 0.1, 8, '#ffffff', { r2: 0.13, open: true }); }
      g.push(M4.T(-7.5, 0, z0 + 1.6)); g.cyl(0, 0, 0, 0.05, 1.3, 6, '#5d6672'); g.bbox(0, 1.2, 0, 1.4, 0.7, 0.06, 0.03, '#ffcc3a'); g.box(0, 1.35, 0.035, 1.1, 0.12, 0.01, '#2a2d33'); g.box(0, 1.6, 0.035, 0.8, 0.12, 0.01, '#2a2d33'); g.pop();
    }
    // кафе: отдельный зал слева, своя дверь, тёплый деревянный пол
    const room = (x0, x1, z0, z1, door, fl, wc, label) => {
      for (let x = x0; x < x1 - 0.01; x += 1) for (let z = z0; z < z1 - 0.01; z += 1) g.flat(x + 0.5, z + 0.5, Math.min(1, x1 - x), Math.min(1, z1 - z), 0.02, ((Math.floor(x) + Math.floor(z)) & 1) ? fl[0] : fl[1]);
      g.box((x0 + x1) / 2, 0, z1, x1 - x0 + ww, wh, ww, wc); g.box(x0, 0, (z0 + z1) / 2, ww, wh, z1 - z0, wc); g.box(x1, 0, (z0 + z1) / 2, ww, wh, z1 - z0, wc);
      g.box((x0 + door - 1.3) / 2, 0, z0, door - 1.3 - x0 + ww, wh, ww, wc); g.box((door + 1.3 + x1) / 2, 0, z0, x1 - door - 1.3 + ww, wh, ww, wc);
      for (const x of [door - 1.3, door + 1.3]) g.box(x, 0, z0, 0.36, 1.25, 0.36, T.accent);
      g.flat(door, z0 - 0.9, 2.4, 1.2, 0.012, '#3a3d44', 0.2);
      g.box((x0 + x1) / 2, wh - 0.12, z0 - 0.16, x1 - x0 + ww, 0.12, 0.02, label);
    };
    if (opt && opt.cafe) {
      const sC = SY('cafe');
      room(CAFE.x0, CAFE.x1, CAFE.z0, CAFE.z1, CAFE.doorX, sC ? sC.fl : ['#d9b48a', '#c9a074'], sC ? { side: sC.side, top: sC.top } : { side: '#fff3e6', top: '#f2a91c' }, sC ? sC.trim : '#f2a91c');
      styleDeco(CAFE.x0, CAFE.x1, CAFE.z0, CAFE.z1, sC);
      // отдельная кухня: кафельный пол, стены, окно раздачи над витриной, дверь для персонала
      const K = KITCHEN, kw = { side: '#f4f7fa', top: '#9aa2ad' };
      for (let x = CAFE.x0; x < K.x1 - 0.01; x += 0.8) for (let z = K.z0; z < K.z1 - 0.01; z += 0.8) g.flat(x + 0.4, z + 0.4, Math.min(0.8, K.x1 - x), Math.min(0.8, K.z1 - z), 0.026, ((Math.round(x / 0.8) + Math.round(z / 0.8)) & 1) ? '#ffffff' : '#cfe3f2');
      g.box((CAFE.x0 + K.winL) / 2, 0, K.z0, K.winL - CAFE.x0, wh, ww, kw); g.box((K.winR + K.x1) / 2, 0, K.z0, K.x1 - K.winR, wh, ww, kw);
      g.box((CAFE.x0 + K.x1) / 2, 0, K.z1, K.x1 - CAFE.x0 + ww, wh, ww, kw);
      g.box(K.x1, 0, (K.z0 + K.doorZ0) / 2, ww, wh, K.doorZ0 - K.z0, kw); g.box(K.x1, 0, (K.doorZ1 + K.z1) / 2, ww, wh, K.z1 - K.doorZ1, kw);
      g.box((K.winL + K.winR) / 2, 1.85, K.z0, K.winR - K.winL + 0.3, 0.12, 0.3, '#9aa2ad'); for (const x of [K.winL, K.winR]) g.box(x, 0, K.z0, 0.3, 1.95, 0.3, kw);
      g.bbox((K.winL + K.winR) / 2, 1.97, K.z0 - 0.05, 1.6, 0.35, 0.08, 0.03, { side: '#f2a91c', top: '#ffffff' });   // табличка «Раздача» без надписи
      g.flat(K.x1 + 0.5, (K.doorZ0 + K.doorZ1) / 2, 0.8, K.doorZ1 - K.doorZ0, 0.026, '#cfe3f2');
      g.bbox(-18.55, 0, 3.0, 0.6, 0.9, 3.2, 0.04, { side: '#c9ccd2', top: '#eef2f6' }); g.cyl(-18.55, 0.9, 2.0, 0.18, 0.25, 10, '#c7362c'); g.box(-18.55, 0.9, 3.4, 0.4, 0.06, 0.6, '#f0c070');
      g.push(M4.T(CAFE.doorX - 3.6, 0, CAFE.z0 - 0.9)); g.cyl(-1.0, 0, 0, 0.07, 2.2, 6, '#5d6672'); g.cyl(1.0, 0, 0, 0.07, 2.2, 6, '#5d6672');
      g.bbox(0, 2.1, 0, 2.6, 0.8, 0.18, 0.06, { side: '#f2a91c', top: PAL.white }); g.box(0, 2.25, 0.095, 2.2, 0.5, 0.01, PAL.white); g.box(-0.6, 2.3, 0.1, 0.4, 0.4, 0.01, '#e8463a'); g.box(0.3, 2.35, 0.1, 1.0, 0.1, 0.01, '#5a3b22'); g.box(0.3, 2.18, 0.1, 0.8, 0.08, 0.01, '#5a3b22'); g.pop();
    } else {
      g.flat((CAFE.x0 + CAFE.x1) / 2, (CAFE.z0 + CAFE.z1) / 2, CAFE.x1 - CAFE.x0, CAFE.z1 - CAFE.z0, 0.01, '#bdb39f', 0.5);
      for (const [x, z] of [[CAFE.x0 + 0.4, CAFE.z0 + 0.4], [CAFE.x1 - 0.6, CAFE.z0 + 0.4], [CAFE.x0 + 0.4, CAFE.z1 - 0.4], [CAFE.x1 - 0.6, CAFE.z1 - 0.4]]) g.cyl(x, 0, z, 0.22, 0.6, 8, '#ff7a1a', { r2: 0.04 });
    }
    // отель за складом
    if (opt && opt.hotel) {
      const h = HOTEL, sH = SY('hotel'), hw = sH ? { side: sH.side, top: sH.top } : { side: '#eef3fa', top: '#2f7bd0' };
      room(h.x0, h.x1, h.z0, h.z1, h.doorX, sH ? sH.fl : ['#c7d3e6', '#b6c4da'], hw, sH ? sH.trim : '#2f7bd0');
      styleDeco(h.x0, h.x1, h.z0, h.z1, sH);
      const nb = h.beds.length;
      for (let i = 0; i < nb; i++) { const bx = h.beds[i], l = i ? (h.beds[i - 1] + bx) / 2 : h.x0, r = i < nb - 1 ? (h.beds[i + 1] + bx) / 2 : h.x1;
        g.flat(bx, (h.wallZ + h.z1) / 2, r - l - 0.3, h.z1 - h.wallZ - 0.2, 0.024, sH ? sH.fl[i % 2] : i % 2 ? '#e8d6b8' : '#dcc7a5');
        g.box((l + bx - 0.7) / 2, 0, h.wallZ, bx - 0.7 - l, wh, ww, hw); g.box((bx + 0.7 + r) / 2, 0, h.wallZ, r - bx - 0.7, wh, ww, hw);
        if (i < nb - 1) g.box(r, 0, (h.wallZ + h.z1) / 2, ww, wh, h.z1 - h.wallZ, hw);
        g.box(bx + 0.95, 0, h.z1 - 0.35, 0.4, 0.5, 0.4, '#8a5a34'); g.cyl(bx + 0.95, 0.5, h.z1 - 0.35, 0.08, 0.3, 8, '#ffd34a');
      }
      // лобби: ковровая дорожка, стойка ресепшена с колокольчиком, козырёк над входом
      g.flat((h.x0 + h.x1) / 2, (h.z0 + h.wallZ) / 2, h.x1 - h.x0 - 0.4, h.wallZ - h.z0 - 0.5, 0.022, '#9c3b4a');
      g.flat((h.x0 + h.x1) / 2, (h.z0 + h.wallZ) / 2, h.x1 - h.x0 - 0.8, 0.12, 0.024, '#e0b24a');
      g.bbox(11.9, 0, 9.9, 1.6, 1.0, 0.55, 0.05, { side: '#6b3d22', top: '#e0b24a' }); g.cyl(11.5, 1.0, 9.9, 0.1, 0.08, 10, '#ffd34a', { r2: 0.02 }); g.box(12.3, 1.0, 9.85, 0.4, 0.3, 0.05, '#20323d');
      g.push(M4.T(h.doorX, 0, h.z0 - 1.0)); for (const px of [-1.3, 1.3]) g.cyl(px, 0, 0, 0.12, 2.6, 10, '#f2f2f2');
      g.bbox(0, 2.6, 0.1, 3.4, 0.22, 1.6, 0.06, { side: '#9c3b4a', top: '#c94b5e' }); g.flat(0, 0.2, 2.2, 1.6, 0.012, '#c94b5e'); g.pop();
      g.push(M4.T(h.doorX + 3.6, 0, h.z0 - 0.9)); g.cyl(-1.2, 0, 0, 0.07, 2.6, 6, '#5d6672'); g.cyl(1.2, 0, 0, 0.07, 2.6, 6, '#5d6672');
      g.bbox(0, 2.3, 0, 3.0, 0.9, 0.18, 0.06, { side: '#1c2a44', top: '#e0b24a' });
      for (let k = 0; k < 5; k++) { g.push(M4.mul(M4.T(-1.0 + k * 0.5, 2.75, 0.1), M4.RZ(Math.PI / 4))); g.box(0, -0.13, 0, 0.26, 0.26, 0.02, '#ffd34a'); g.pop(); } g.pop();
    } else {
      g.flat((HOTEL.x0 + HOTEL.x1) / 2, (HOTEL.z0 + HOTEL.z1) / 2, HOTEL.x1 - HOTEL.x0, HOTEL.z1 - HOTEL.z0, 0.01, '#bdb39f', 0.5);
      for (const [x, z] of [[HOTEL.x0 + 0.4, HOTEL.z0 + 0.4], [HOTEL.x1 - 0.4, HOTEL.z0 + 0.4]]) g.cyl(x, 0, z, 0.22, 0.6, 8, '#ff7a1a', { r2: 0.04 });
    }
    // склад: площадка с разметкой
    g.flat(L.storeX, L.storeZ, 9, 7, 0.01, '#9aa2ad', 0.4);
    for (let i = 0; i < 9; i++) g.flat(L.storeX - 4.5 + i + 0.5, L.storeZ - 3.3, 0.5, 0.18, 0.015, i % 2 ? PAL.yellow : PAL.dark);
    // забор и деревья по краю
    for (let x = -36; x <= 36; x += 3) { if (Math.abs(x) < 25 || (x > 20 && x < 47)) continue; g.box(x, 0, zb + 4, 0.12, 1.0, 0.12, PAL.wood); }
    const tree = (x, z, s) => {
      g.push(M4.mul(M4.T(x, 0, z), M4.S(s)));
      if (T.tree === 'palm') {
        for (let i = 0; i < 6; i++) { g.push(M4.mul(M4.T(Math.sin(i) * 0.05 * i, i * 0.6, 0), M4.RZ(0.05 * i))); g.cyl(0, 0, 0, 0.2 - i * 0.015, 0.62, 8, i % 2 ? '#a77d4e' : '#8f6a40'); g.pop(); }
        for (let i = 0; i < 7; i++) { g.push(M4.mul(M4.mul(M4.T(0.18, 3.6, 0), M4.RY(i / 7 * Math.PI * 2)), M4.RX(0.9))); g.bbox(0, 0, 0.8, 0.5, 0.06, 1.8, 0.02, '#3fae5a'); g.pop(); }
      } else {
        g.cyl(0, 0, 0, 0.18, 1.35, 8, '#7a5230');
        const sn = T.tree === 'snowpine';
        if (T.tree === 'spring' || T.tree === 'summer' || T.tree === 'autumn') {
          const palette = T.tree === 'spring' ? ['#65b96b','#78c978','#f6c6d5','#fff0ad'] : T.tree === 'autumn' ? ['#c86c32','#df963d','#b84d36','#e6b64e'] : ['#2f914f','#3da95a','#62b95e','#23864b'];
          for (let i = 0; i < 7; i++) { const a = i * Math.PI * 2 / 7, h = 2.0 + (i % 3) * 0.28; g.sph(Math.cos(a) * 0.62, h, Math.sin(a) * 0.55, 0.9, palette[i % palette.length], 9, 0.8); }
          g.sph(0, 2.55, 0, 1.0, palette[1], 10, 0.85);
          if (T.tree === 'spring') for (let i = 0; i < 4; i++) g.sph(Math.cos(i * 1.57) * 0.62, 2.0 + (i % 2) * 0.4, Math.sin(i * 1.57) * 0.62, 0.13, '#ffe6a6', 6);
        } else {
          for (let i = 0; i < 3; i++) { g.cyl(0, 0.7 + i * 0.75, 0, 1.25 - i * 0.32, 1.1, 9, i % 2 ? '#2f8a4a' : '#3a9a52', { r2: 0.05, flat: true }); if (sn) g.cyl(0, 1.5 + i * 0.75, 0, 0.42 - i * 0.12, 0.3, 9, '#f4f8ff', { r2: 0.02, flat: true }); }
        }
      }
      g.pop();
    };
    for (let i = 0; i < 46; i++) {
      const a = hashN(i * 3 + 1), b = hashN(i * 7 + 2);
      let x = (a - 0.5) * 120, z = L.roadZ - 8 - b * 30;
      if (i % 2) { x = (a - 0.5) * 120; z = zb + 6 + b * 24; if ((Math.abs(x) < 27 || (x > 19 && x < 47)) && z < zb + 10) continue; }
      if (i % 5 === 0) { x = (a > 0.5 ? 1 : -1) * (42 + b * 12); z = -10 + a * 24; }   // за сервисными боксами
      if (x > 19 && x < 48 && z > 7 && z < 20) continue;   // место отеля и бассейна
      tree(x, z, 0.85 + hashN(i + 11) * 0.6);
    }
    // кусты вдоль площадки
    for (let x = -21; x <= 21; x += 2.1) if (Math.abs(x - L.inX) > 3.5 && Math.abs(x - L.outX) > 3.5) { g.sph(x, 0.15, L.roadZ + 4.8, 0.5, T.snow ? '#3d8a5a' : T.grass2, 8, 0.7); if (T.snow) g.sph(x, 0.42, L.roadZ + 4.8, 0.3, '#f4f8ff', 6, 0.5); }
    // фонари на площадке
    for (const x of [-20, 20]) { g.push(M4.T(x, 0, L.shopZ0 - 1)); g.cyl(0, 0, 0, 0.1, 5, 8, '#5d6672'); g.box(0, 5, 0.4, 0.3, 0.12, 1.0, '#5d6672'); g.box(0, 4.95, 0.7, 0.24, 0.05, 0.4, '#fff6c8'); g.pop(); }
    // скамейка и урна у магазина
    g.push(M4.T(L.shopX0 + 2.5, 0, L.shopZ0 - 1.6)); g.box(0, 0.4, 0, 2, 0.1, 0.5, PAL.wood); g.box(0, 0.5, -0.22, 2, 0.45, 0.08, PAL.wood); for (const x of [-0.8, 0.8]) g.box(x, 0, 0, 0.1, 0.4, 0.4, '#3e444e'); g.pop();
    g.cyl(L.shopX0 + 4.4, 0, L.shopZ0 - 1.6, 0.25, 0.7, 10, '#2f7bd0', { top: '#2a2d33' });
    // площадка кафе (плитка) и клумбы
    g.flat(-16.4, 11.8, 8.4, 7.4, 0.008, '#d8c9b0', 0.3); g.flat(-18.3, 6.4, 4.4, 3.4, 0.008, '#d8c9b0', 0.3);
    g.flat(CAFE.lane, 2.6, 1.3, 8.0, 0.005, '#d8c9b0', 0.3);
    for (const [x, z] of [[-21.4, 11.6], [-10.4, 11.6]]) {
      g.cyl(x, 0, z, 1.1, 0.28, 12, '#a87c50', { flat: true }); g.cyl(x, 0.28, z, 1.0, 0.04, 12, '#5a3b22', { flat: true });
      for (let i = 0; i < 7; i++) { const a = i / 7 * 6.28; g.sph(x + Math.cos(a) * 0.6, 0.42, z + Math.sin(a) * 0.6, 0.18, ['#ff6fb0', '#ffd34a', '#ffffff', '#ff8a3a'][i % 4], 6); }
      g.sph(x, 0.5, z, 0.35, T.snow ? '#e8eef5' : T.grass2, 8);
    }
    // заездной карман автобуса
    g.flat(L.busX, L.busZ, 3.0, 10, 0.009, PAL.asphalt2, 0.3);
    for (let i = 0; i < 9; i++) g.flat(L.busX + 1.45, L.busZ - 4.5 + i * 1.1, 0.12, 0.6, 0.012, PAL.yellow);
    g.push(M4.T(L.busX - 1.8, 0, L.busZ + 4.2)); g.cyl(0, 0, 0, 0.06, 2.6, 6, '#5d6672'); g.bbox(0, 2.4, 0, 0.6, 0.6, 0.08, 0.03, { side: '#2fae6a', top: '#ffffff' }); g.box(0, 2.5, 0.045, 0.4, 0.35, 0.01, '#ffffff'); g.box(0, 2.55, 0.05, 0.25, 0.22, 0.01, '#2fae6a'); g.pop();
    // рекламные щиты у трассы (вымышленные)
    for (const [x, txt] of [[-34, '#e8463a'], [32, '#2f7bd0']]) { g.push(M4.T(x, 0, L.roadZ - 7)); for (const sx of [-2, 2]) g.cyl(sx, 0, 0, 0.12, 3.5, 6, '#5d6672'); g.bbox(0, 3.3, 0, 6.5, 2.6, 0.3, 0.06, { side: '#f2f2f2', top: '#d9dce2' }); g.box(0, 3.5, 0.155, 6.0, 2.2, 0.01, txt); g.box(-1.2, 4.0, 0.16, 2.8, 0.5, 0.01, '#ffffff'); g.box(-1.6, 3.4, 0.16, 2.0, 0.35, 0.01, '#ffffff'); g.cyl(1.7, 3.6, 0.16, 0.8, 0.02, 14, '#ffcc3a'); g.pop(); }
    // живая изгородь за магазином
    const hedge = (x, z) => { g.sph(x, 0.25, z, 0.7, T.snow ? '#3d8a5a' : T.grass2, 8, 0.8); if (T.snow) g.sph(x, 0.62, z, 0.42, '#f4f8ff', 7, 0.45); };
    for (let x = 10.6; x <= HOTEL.x1 + 0.4; x += 1.6) hedge(x, HOTEL.z1 + 0.9);
    for (let x = -24; x <= 9.6; x += 1.6) hedge(x, zb + 2.6);
    // Новые сервисные здания. Они намеренно компактные и стоят за пределами основного потока.
    // Сервисные боксы: локальные координаты, машина стоит в центре носом к +z
    const sV = SY('serv'), K = SERV_K;
    const bay = (S, col) => { g.flat(S.x, S.z, 5.0 * K, 6.4 * K, 0.018, sV ? sV.fl[1] : '#9aa2ad', 0.25); g.flat(S.x, -9.5, 3.4 * K, 6.5, 0.016, PAL.asphalt2, 0.2); for (const sx of [-1.75, 1.75]) g.flat(S.x + sx * K, S.z, 0.14, 6.0 * K, 0.02, sV ? sV.trim : col);
      if (sV && sV.lamps) for (const sx of [-2.6, 2.6]) { g.cyl(S.x + sx * K, 0, S.z + 3.6, 0.06, 2.4, 6, '#5d6672'); g.sph(S.x + sx * K, 2.45, S.z + 3.6, 0.2, '#fff3b0', 8); }
      if (sV && sV.gold) g.flat(S.x, S.z + 4.4, 5.0 * K, 0.25, 0.022, '#e0b24a');
      if (sV && sV.neon) for (const sx of [-1, 1]) g.box(S.x + sx * 2.6 * K, 4.2, S.z, 0.1, 0.1, 4.6 * K, sV.trim); };
    if (opt && opt.wash) {
      const S = SERVICES.wash, wc = sV ? sV.top : '#2f7bd0'; bay(S, '#2f7bd0'); g.push(M4.mul(M4.T(S.x, 0, S.z), M4.S(K)));
      for (const z of [-1.6, 1.6]) for (const x of [-1.9, 1.9]) g.cyl(x, 0, z, 0.15, 3.2, 10, wc);
      for (const x of [-1.9, 1.9]) g.box(x, 3.0, 0, 0.22, 0.2, 3.6, wc);
      for (const z of [-1.6, 1.6]) g.box(0, 3.0, z, 4.0, 0.2, 0.22, '#ffffff');
      for (const z of [-0.6, 0.6]) { g.cyl(-1.6, 0.4, z, 0.28, 2.0, 10, '#69c8f2'); g.cyl(1.6, 0.4, z, 0.28, 2.0, 10, '#69c8f2'); }
      g.push(M4.T(0, 0, 3.6)); g.cyl(0, 0, 0, 0.06, 1.7, 8, '#5d6672'); g.bbox(0, 1.65, 0, 2.8, 0.65, 0.16, 0.04, { side: '#2f7bd0', top: '#ffffff' }); g.box(0, 1.7, 0.09, 2.3, 0.22, 0.01, '#2f7bd0'); g.pop();
      g.pop();
    }
    if (opt && opt.tire) {
      const S = SERVICES.tire, red = sV ? sV.top : '#e8463a'; bay(S, '#e8463a'); g.push(M4.mul(M4.T(S.x, 0, S.z), M4.S(K)));
      g.box(0, 0, 2.9, 4.4, 3.1, 0.25, red); for (const x of [-2.2, 2.2]) g.box(x, 0, 1.4, 0.25, 3.1, 3.2, red);
      for (const x of [-2.2, 2.2]) g.box(x, 3.0, 1.4, 0.4, 0.18, 3.4, '#ffffff');   // без крыши, чтобы было видно машину
      for (const [x, z] of [[-1.6, 2.3], [1.6, 2.3], [1.6, 1.6]]) { g.cyl(x, 0, z, 0.45, 0.22, 14, '#292d33'); g.cyl(x, 0.22, z, 0.45, 0.22, 14, '#292d33'); g.cyl(x, 0.05, z, 0.2, 0.42, 10, '#aeb7c2'); }
      g.box(-1.6, 0, 1.0, 0.5, 1.0, 0.4, '#3a3d44');
      g.pop();
    }
    if (opt && opt.ev) {
      const S = SERVICES.ev, grn = sV ? sV.top : '#2fae6a'; bay(S, '#2fae6a'); g.push(M4.mul(M4.T(S.x, 0, S.z), M4.S(K)));
      for (const x of [-1.2, 1.2]) { g.box(x, 0, 2.7, 0.6, 1.7, 0.45, '#ffffff'); g.box(x, 1.0, 2.47, 0.42, 0.6, 0.03, grn); g.cyl(x, 0.9, 2.4, 0.05, 0.4, 6, '#2a2d33'); }
      g.box(0, 0, 3.15, 4.0, 0.18, 0.4, grn);
      g.box(0, 2.6, 1.0, 4.4, 0.14, 4.0, { side: '#d9dce2', top: '#2f3a44' }); for (const x of [-2.0, 2.0]) g.cyl(x, 0, 2.8, 0.07, 2.6, 6, '#5d6672');
      g.push(M4.T(0, 0, 3.8)); g.cyl(0, 0, 0, 0.06, 1.8, 8, '#5d6672'); g.bbox(0, 1.75, 0, 3.0, 0.65, 0.16, 0.04, { side: grn, top: '#ffffff' }); g.box(0, 1.8, 0.09, 2.4, 0.18, 0.01, grn); g.pop();
      g.pop();
    }
    // Сезонные клумбы и опавшая листва меняют настроение постоянной площадки.
    if (T.id === 'spring' || T.id === 'summer' || T.id === 'autumn') {
      const petals = T.id === 'spring' ? ['#f4a8c0','#fff0a8','#ffffff'] : T.id === 'autumn' ? ['#c96b32','#e5a13b','#a94c32'] : ['#f5d65b','#e87555','#ffffff'];
      for (let i = 0; i < 28; i++) { const x = (hashN(i + 701) - .5) * 70, z = (hashN(i + 811) - .5) * 52; if (Math.abs(x) < 25 && z > -24 && z < 17) continue; g.sph(x, 0.035, z, 0.08 + hashN(i + 901) * 0.09, petals[i % petals.length], 6, 0.8); }
    }
    if (T.snow) for (let i = 0; i < 40; i++) { const x = (hashN(i + 300) - 0.5) * 120, z = (hashN(i + 400) - 0.5) * 90; if ((Math.abs(x) < 25 && z > -24 && z < 16) || (x > 19 && x < 48 && z > 6 && z < 21) || (Math.abs(x) > 24 && Math.abs(x) < 44 && z > -19 && z < 2)) continue; g.sph(x, 0, z, 0.8 + hashN(i) * 1.2, '#ffffff', 8, 0.35); }
    if (opt && opt.dec) this.decor(g, opt.dec, T);
    return g;
  },
  // оснащение, которое появляется с уровнями «Развития»
  decor(g, d, T) {
    const glassC = { side: '#bfe6ff', top: '#e9f6ff' };
    const fridge = (x, z, ry, n) => {   // холодильная горка: ступени с товаром, подсветка сверху (хорошо видно сверху)
      g.push(M4.mul(M4.T(x, 0, z), M4.RY(ry)));
      g.bbox(0, 0, -0.32, 1.5, 1.6, 0.16, 0.04, { side: '#2f7bd0', top: '#57d2ff' });
      for (let r = 0; r < 3; r++) {
        const zz = 0.22 - r * 0.2, y = 0.35 + r * 0.3;
        g.box(0, 0, zz, 1.5, y, 0.24, { side: '#e8edf3', top: '#f6f8fb' });
        for (let k = 0; k < 6; k++) g.cyl(-0.6 + k * 0.24, y, zz, 0.07, 0.2, 8, ['#ff4f5e', '#2fbf71', '#ffb31f', '#3a8dff', '#ff7ad1', '#7cf0b0'][(k + r + n) % 6], { top: '#ffffff' });
      }
      g.box(0, 1.6, -0.3, 1.5, 0.06, 0.24, '#fff6c8'); g.pop();
    };
    if (d.gs >= 1) {   // стойка с мелочами у кассы
      g.push(M4.T(7.3, 0, 1.3)); g.bbox(0, 0, 0, 0.9, 1.1, 1.3, 0.04, { side: '#ffb31f', top: '#fff2c4' });
      for (let r = 0; r < 3; r++) for (let k = 0; k < 4; k++) g.box(-0.2 + (r % 2) * 0.1, 0.35 + r * 0.25, -0.45 + k * 0.3, 0.5, 0.16, 0.22, ['#ff4f5e', '#3a8dff', '#2fbf71', '#ff7ad1'][(k + r) % 4]);
      g.pop();
    }
    if (d.gs >= 2) for (let i = 0; i < 3; i++) fridge(8.35, 7.6 + i * 1.6, -Math.PI / 2, i);
    if (d.gs >= 3) {   // ларь с мороженым
      g.push(M4.T(6.3, 0, 10.4)); g.bbox(0, 0, 0, 1.2, 0.85, 2.4, 0.06, { side: '#3a8dff', top: '#d8f0ff' });
      g.box(0, 0.85, 0, 1.0, 0.01, 2.2, '#1f5fae');
      for (let k = 0; k < 8; k++) g.box(-0.25 + (k % 2) * 0.5, 0.86, -0.9 + Math.floor(k / 2) * 0.6, 0.35, 0.12, 0.4, ['#ffd1e8', '#fff3b0', '#c8f7dc', '#ffd8a8'][k % 4]);
      g.pop();
    }
    if (d.gs >= 4) for (let i = 0; i < 5; i++) {   // ряд открытых холодильных ларей у задней стены
      const x = -7.9 + i * 1.6, z = 12.95; g.bbox(x, 0, z, 1.45, 0.8, 0.9, 0.06, { side: i % 2 ? '#2fbf71' : '#3a8dff', top: '#e9f6ff' });
      for (let k = 0; k < 10; k++) g.cyl(x - 0.52 + (k % 5) * 0.26, 0.8, z - 0.2 + Math.floor(k / 5) * 0.4, 0.08, 0.16, 8, ['#ff4f5e', '#ffb31f', '#7cf0b0', '#ff7ad1', '#ffffff'][(k + i) % 5], { top: '#ffffff' });
    }
    if (d.gc >= 1) {   // витрина с пирожными в кафе
      g.push(M4.T(-18.45, 0, 6.0)); g.bbox(0, 0, 0, 0.8, 1.1, 1.6, 0.04, { side: '#f2a91c', top: '#fff2c4' }); g.box(0, 1.1, 0, 0.7, 0.5, 1.5, glassC);
      for (let k = 0; k < 6; k++) g.cyl(0, 1.12, -0.55 + k * 0.22, 0.1, 0.12, 8, ['#ff7ad1', '#ffd34a', '#ffffff'][k % 3]); g.pop();
    }
    if (d.gc >= 2) {   // музыкальный автомат и цветы
      g.push(M4.T(-18.4, 0, 8.9)); g.bbox(0, 0, 0, 0.8, 1.5, 0.6, 0.12, { side: '#d8343a', top: '#ffd34a' }); g.box(0, 0.7, 0.31, 0.6, 0.5, 0.02, '#ffe58a'); g.cyl(0, 1.5, 0, 0.36, 0.1, 12, '#ff7ad1'); g.pop();
      for (const [x, z] of [[-9.6, 9.1], [-17.2, -0.95]]) { g.cyl(x, 0, z, 0.3, 0.45, 10, '#c86c32'); g.sph(x, 0.75, z, 0.38, '#3da95a', 8); g.sph(x + 0.15, 0.95, z, 0.12, '#ff6fb0', 6); }
    }
    if (d.gf >= 1) {   // гирлянда огней над колонками
      const cz = L.pumpZ - 1.4 - 2.6;
      for (let x = -16.5; x <= 16.5; x += 0.75) { const sag = Math.abs(Math.sin((x + 16.5) / 4.125 * Math.PI)) * 0.28; g.sph(x, 4.45 - sag, cz + 0.2, 0.1, ['#ffd34a', '#ff5f6d', '#57d2ff', '#7cf0b0', '#ff9bf0'][Math.round(x / 0.75 + 30) % 5], 6); }
    }
    if (d.gf >= 2) for (const x of [-10.2, -0.2, 10.6]) { g.cyl(x, 0, L.pumpZ + 0.9, 0.32, 0.5, 10, '#f2f2f2'); for (let k = 0; k < 6; k++) g.sph(x + Math.cos(k) * 0.18, 0.62, L.pumpZ + 0.9 + Math.sin(k) * 0.18, 0.13, ['#ff6fb0', '#ffd34a', '#ff8a3a'][k % 3], 6); g.sph(x, 0.6, L.pumpZ + 0.9, 0.2, '#3da95a', 7); }
    const H = HOTEL, nr = d.rooms || 0;
    if ((d.floors || 1) > 1) {   // лифт в конце лобби и лестница наверх
      g.bbox(ELEV.x + 0.2, 0, ELEV.z - 0.3, 1.2, 2.4, 1.3, 0.06, { side: '#9aa2ad', top: '#5d6672' });
      g.box(ELEV.x - 0.42, 0.05, ELEV.z - 0.3, 0.04, 2.1, 1.0, '#d9dce2'); g.box(ELEV.x - 0.44, 0.05, ELEV.z - 0.3, 0.02, 2.1, 0.03, '#5d6672');
      g.box(ELEV.x - 0.45, 2.15, ELEV.z - 0.3, 0.03, 0.18, 0.5, '#20323d'); g.box(ELEV.x - 0.47, 2.18, ELEV.z - 0.3, 0.01, 0.12, 0.2, '#7cf0b0');
      for (let k = 0; k < 6; k++) g.box(H.x1 - 0.6, k * 0.22, 11.2 + k * 0.28, 0.9, 0.22, 0.3, k % 2 ? '#c94b5e' : '#b03a4c');   // ступени
      g.box(H.x1 - 1.08, 0, 12.0, 0.05, 1.6, 1.6, '#e0b24a');
    }
    for (let i = 0; i < nr; i++) {   // номера: ковры и тумбочки → телевизор и кресло → люкс
      const bx = H.beds[i];
      const wz = H.wallZ, zz = H.z1;
      if (d.gh >= 1) { g.flat(bx, wz + 0.75, 1.9, 0.9, 0.03, ['#c94b5e', '#3a8dff', '#2fbf71', '#b38cff'][i % 4]); g.box(bx - 0.95, 0, zz - 0.35, 0.4, 0.45, 0.4, '#8a5a34'); }
      if (d.gh >= 3) { g.box(bx - 1.1, 0, wz + 0.55, 0.6, 0.45, 0.35, '#2a2d33'); g.box(bx - 1.1, 0.45, wz + 0.55, 0.55, 0.38, 0.06, '#57d2ff');
        g.bbox(bx + 1.1, 0, wz + 0.6, 0.6, 0.45, 0.6, 0.12, '#e0b24a'); g.box(bx + 1.1, 0.45, wz + 0.85, 0.6, 0.35, 0.12, '#e0b24a'); }
      if (d.gh >= 4) { g.box(bx, 0, zz - 0.3, 1.5, 1.15, 0.12, '#e0b24a'); g.box(bx, 1.15, zz - 0.3, 1.2, 0.12, 0.14, '#ffd34a'); g.cyl(bx - 0.95, 0.45, zz - 0.35, 0.14, 0.35, 8, '#3da95a'); }
    }
    if (d.gh2 >= 1) {   // лобби: диван и пальмы
      g.bbox(19.6, 0, 10.0, 1.8, 0.45, 0.6, 0.12, '#2f7bd0'); g.box(19.6, 0.45, 9.78, 1.8, 0.4, 0.16, '#2f7bd0');
      for (const x of [18.4, 20.8]) { g.cyl(x, 0, 9.85, 0.22, 0.4, 10, '#c86c32'); g.cyl(x, 0.4, 9.85, 0.05, 0.9, 6, '#7a5230'); for (let k = 0; k < 5; k++) { g.push(M4.mul(M4.mul(M4.T(x, 1.3, 9.85), M4.RY(k * 1.26)), M4.RX(0.9))); g.bbox(0, 0, 0.3, 0.18, 0.03, 0.6, 0.01, '#3fae5a'); g.pop(); } }
    }
    if (d.gh2 >= 2) {   // тележка носильщика и табло
      g.push(M4.T(13.6, 0, 10.0)); g.box(0, 0.1, 0, 0.9, 0.05, 0.55, '#e0b24a'); for (const px of [-0.4, 0.4]) g.cyl(px, 0.1, 0, 0.03, 1.0, 6, '#e0b24a'); g.box(0, 1.05, 0, 0.9, 0.05, 0.06, '#e0b24a');
      g.box(-0.15, 0.15, 0, 0.4, 0.3, 0.35, '#c94b5e'); g.box(0.2, 0.15, 0, 0.3, 0.45, 0.3, '#3a8dff'); g.pop();
      g.box(11.9, 1.6, 9.55, 1.4, 0.5, 0.06, '#20323d'); for (let k = 0; k < 4; k++) g.box(11.4 + k * 0.33, 1.7, 9.59, 0.22, 0.3, 0.01, k % 2 ? '#7cf0b0' : '#ffd34a');
    }
    if (d.gh3 >= 1) {   // бассейн справа от отеля
      const px = H.x1 + 3.7, pz = 13.2;
      g.bbox(px, 0, pz, 5.0, 0.25, 5.4, 0.1, { side: '#e8edf3', top: '#f6f8fb' });
      g.box(px, 0.25, pz, 4.2, 0.01, 4.6, '#2fb8e6'); g.box(px, 0.26, pz, 3.6, 0.01, 0.08, '#8be4ff'); g.box(px - 0.6, 0.26, pz + 1.2, 2.0, 0.01, 0.06, '#8be4ff');
      g.cyl(px + 2.0, 0.25, pz - 2.2, 0.05, 0.9, 6, '#d9dce2'); g.cyl(px + 2.3, 0.25, pz - 2.2, 0.05, 0.9, 6, '#d9dce2');
      if (d.gh3 >= 2) for (let k = 0; k < 3; k++) { const lx = px - 2.9, lz = pz - 1.8 + k * 1.8;
        g.box(lx, 0, lz, 0.6, 0.25, 1.4, '#ffffff'); g.box(lx, 0.25, lz - 0.55, 0.6, 0.3, 0.3, '#ffffff');
        g.cyl(lx - 0.6, 0, lz + 0.6, 0.04, 1.9, 6, '#d9dce2'); g.cyl(lx - 0.6, 1.9, lz + 0.6, 0.75, 0.12, 10, ['#ff5f6d', '#ffd34a', '#3a8dff'][k], { r2: 0.05 }); }
      if (d.gh3 >= 3) { g.bbox(px + 2.0, 0, pz + 3.3, 2.2, 1.0, 0.7, 0.06, { side: '#c86c32', top: '#e0b24a' }); for (let k = 0; k < 4; k++) g.cyl(px + 1.3 + k * 0.45, 1.0, pz + 3.3, 0.07, 0.25, 8, ['#ff7ad1', '#ffd34a', '#7cf0b0', '#ff8a3a'][k]); g.cyl(px + 2.0, 0, pz + 3.3, 0.05, 2.4, 6, '#5d6672'); g.cyl(px + 2.0, 2.4, pz + 3.3, 1.2, 0.1, 10, '#ffd34a', { r2: 0.05 }); }
    }
    // кухня
    if (d.gk >= 1) { g.bbox(-15.9, 2.1, 4.35, 1.4, 0.5, 0.9, 0.05, '#c7ccd4'); g.cyl(-15.9, 2.6, 4.5, 0.15, 1.0, 8, '#c7ccd4');
      for (let k = 0; k < 2; k++) { g.box(-18.85, 1.4 + k * 0.5, 3.0, 0.3, 0.05, 3.0, '#8a5a34'); for (let j = 0; j < 6; j++) g.cyl(-18.85, 1.45 + k * 0.5, 1.8 + j * 0.48, 0.12, 0.1, 8, ['#ffffff', '#e8463a', '#ffd34a'][(j + k) % 3]); } }
    if (d.gk >= 2) { const sx = -17.35, sz = 4.15; g.bbox(sx, 0, sz, 1.2, 0.9, 0.7, 0.05, { side: '#c7ccd4', top: '#2a2d33' }); for (const [ox, oz] of [[-0.3, -0.15], [0.3, -0.15], [-0.3, 0.15], [0.3, 0.15]]) g.cyl(sx + ox, 0.9, sz + oz, 0.12, 0.02, 10, '#ff5f3a'); g.cyl(sx + 0.25, 0.92, sz - 0.05, 0.22, 0.25, 10, '#9aa2ad', { r2: 0.2 }); }
    if (d.gk >= 3) { g.bbox(-11.85, 0, 4.25, 0.8, 1.9, 0.8, 0.05, { side: '#e8edf3', top: '#f6f8fb' }); g.box(-11.85, 0.9, 3.83, 0.06, 0.6, 0.03, '#9aa2ad'); }
    if (d.gk >= 4) for (let k = 0; k < 5; k++) g.cyl(-18.75, 2.2, 1.8 + k * 0.55, 0.16, 0.2, 10, '#c87533', { r2: 0.14 });
    if (d.gh >= 2) for (const x of [11.4, 22.6].concat(HOTEL.x1 > 25 ? [26.6, 30.6, 34.6] : [])) {   // фонари и клумбы у отеля
      g.cyl(x, 0, HOTEL.z0 - 0.7, 0.07, 2.2, 6, '#5d6672'); g.sph(x, 2.3, HOTEL.z0 - 0.7, 0.2, '#fff3b0', 8);
      g.cyl(x + 1.5, 0, HOTEL.z0 - 0.6, 0.5, 0.25, 10, '#a87c50', { flat: true }); for (let k = 0; k < 5; k++) g.sph(x + 1.5 + Math.cos(k * 1.26) * 0.3, 0.33, HOTEL.z0 - 0.6 + Math.sin(k * 1.26) * 0.3, 0.13, ['#ff6fb0', '#ffd34a', '#b38cff'][k % 3], 6);
    }
    const board = (x, z, glow) => {   // рекламный щит за дорогой (без надписей)
      g.push(M4.T(x, 0, z)); for (const px of [-2, 2]) g.cyl(px, 0, 0, 0.14, 3.2, 8, '#5d6672');
      g.bbox(0, 3.1, 0, 6.2, 2.6, 0.3, 0.05, { side: '#2a2d33', top: '#2a2d33' });
      g.box(-1.5, 3.3, 0.16, 2.8, 2.2, 0.02, '#ff7a2f'); g.box(1.5, 3.3, 0.16, 2.8, 2.2, 0.02, '#2fbf71');
      g.box(-1.5, 4.2, 0.18, 2.2, 0.35, 0.02, '#ffffff'); g.box(-1.5, 3.7, 0.18, 1.6, 0.25, 0.02, '#ffe7a8');
      g.cyl(1.5, 3.9, 0.17, 0.6, 0.02, 14, '#ffd34a', { flat: true }); g.box(1.5, 3.55, 0.18, 1.8, 0.22, 0.02, '#ffffff');
      if (glow) for (const px of [-2.4, 0, 2.4]) g.sph(px, 5.75, 0.4, 0.14, '#fff6c8', 6);
      g.pop();
    };
    if (d.gt >= 1) board(-9, L.roadZ - 6.2, false);
    if (d.gt >= 2) board(9, L.roadZ - 6.2, true);
  },
};
function hashN(n) { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); }
