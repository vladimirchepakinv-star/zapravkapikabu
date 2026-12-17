'use strict';
// Пикабу Игры: реклама, облако, пауза (общий слой, как в «Нити»). Вне площадки SDK нет — игра всё равно запускается.
const Platform = {
  sdk: null, hidden: false, ad: false, auth: false, busy: false,
  booted: 0, lastReward: -1e9, lastFull: -1e9, name: '', playerId: '',
  get blocked() { return this.hidden || this.ad || this.auth; },
  async init(loadDone) {
    this.booted = performance.now();
    const embedded = window.parent !== window;
    const connect = (async () => {
      if (!embedded) return;
      for (let i = 0; i < 50 && !window.PkbSDK; i++) await new Promise(r => setTimeout(r, 100));
      if (!window.PkbSDK) return;
      try {
        this.sdk = await Promise.race([
          PkbSDK.init(),
          new Promise(r => setTimeout(() => r(null), 8000)),
        ]);
      } catch (e) { console.warn(e); this.sdk = null; }
    })();
    await Promise.all([loadDone, connect]);
    if (!this.sdk) return;
    try { this.name = this.sdk.player.name || ''; this.playerId = this.sdk.player.isAuthorized ? String(this.sdk.player.id || '') : ''; } catch (e) { }
    try {
      this.sdk.on('userAuthorized', () => { this.name = this.sdk.player.name || ''; this.playerId = this.sdk.player.isAuthorized ? String(this.sdk.player.id || '') : ''; if (this.onAuth) this.onAuth(); });
      this.sdk.on('storageSaveError', reason => { if (this.onSaveError) this.onSaveError(reason); });
    } catch (e) { }
    let pre = Promise.resolve();
    try {
      if (this.sdk.ads.preloader.isSupported && await this.sdk.ads.preloader.canShow()) {
        this.ad = true; Snd.setForced(true);
        pre = this.sdk.ads.preloader.show().then(() => {}, () => {});
      }
    } catch (e) { }
    await Promise.all([loadDone, pre]);
    this.ad = false; Snd.setForced(false);
  },
  authorized() { try { return !!(this.sdk && this.sdk.player.isAuthorized); } catch (e) { return false; } },
  started() {
    try { if (this.sdk) this.sdk.gameStarted(); } catch (e) { }
  },
  now() { try { return this.sdk ? this.sdk.serverTime : Date.now(); } catch (e) { return Date.now(); } },
  load() {
    let local = null, cloud = null;
    try { local = JSON.parse(localStorage.getItem('azs_save') || 'null'); } catch (e) { }
    try { if (this.sdk) cloud = this.sdk.storage.get('save') || null; } catch (e) { }
    if (cloud && local) return (cloud.ts || 0) >= (local.ts || 0) ? cloud : local;
    return cloud || local;
  },
  save(data) {
    data.ts = Date.now();
    try { localStorage.setItem('azs_save', JSON.stringify(data)); } catch (e) { }
    try { if (this.sdk) this.sdk.storage.set('save', data); } catch (e) { }
  },
  async flush() {
    try { if (this.sdk) return await this.sdk.storage.flush(); } catch (e) { }
    return { success: true };
  },
  async login() {
    if (!this.sdk || this.sdk.player.isAuthorized || this.busy) return;
    this.busy = true; this.auth = true; Snd.setForced(true);
    try { await this.sdk.auth.openAuthDialog(); } catch (e) { }
    this.auth = false; this.busy = false;
    Snd.setForced(this.hidden);
    try { this.name = this.sdk.player.name || ''; this.playerId = this.sdk.player.isAuthorized ? String(this.sdk.player.id || '') : ''; } catch (e) { }
  },
  async fullscreen() {
    if (!this.sdk || this.busy) return false;
    let can = false;
    try { can = this.sdk.ads.fullscreen.isSupported && await this.sdk.ads.fullscreen.canShow(); } catch (e) { return false; }
    if (!can) return false;
    const t = performance.now();
    if (t - this.lastReward < 30000 || t - this.lastFull < 125000 || t - this.booted < 60000) return false;
    this.busy = true; this.ad = true; Snd.setForced(true);
    let shown = false;
    try { const r = await this.sdk.ads.fullscreen.show(); shown = !!(r && r.rendered); } catch (e) { }
    this.ad = false; this.busy = false; Snd.setForced(this.hidden);
    if (shown) this.lastFull = performance.now();
    return shown;
  },
  async rewarded() {
    if (this.busy) return false;
    if (!this.sdk) {
      this.ad = true; Snd.setForced(true);
      await new Promise(r => setTimeout(r, 400));
      this.ad = false; Snd.setForced(this.hidden);
      this.lastReward = performance.now();
      return true;
    }
    let can = false;
    try { can = this.sdk.ads.rewarded.isSupported && await this.sdk.ads.rewarded.canShow(); } catch (e) { return false; }
    if (!can) return false;
    this.busy = true; this.ad = true; Snd.setForced(true);
    let reward = false;
    try {
      const res = await this.sdk.ads.rewarded.show();
      reward = !!(res && res.reward);
    } catch (e) { reward = false; }
    this.ad = false; this.busy = false; Snd.setForced(this.hidden);
    if (reward) this.lastReward = performance.now();
    return reward;
  },
  rewardSupported() {
    if (!this.sdk) return true;
    try { return !!this.sdk.ads.rewarded.isSupported; } catch (e) { return false; }
  },
};

document.addEventListener('visibilitychange', () => {
  Platform.hidden = document.hidden;
  Snd.setForced(document.hidden || Platform.ad || Platform.auth);
  if (document.hidden && Platform.flushSoon) Platform.flushSoon();
});
window.addEventListener('pagehide', () => { Platform.hidden = true; Snd.setForced(true); if (Platform.flushSoon) Platform.flushSoon(); });
