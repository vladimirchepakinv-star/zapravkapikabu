'use strict';
// Рейтинг реальных игроков. В SDK Пикабу таблицы лидеров нет, поэтому нужен свой сервер.
// Подойдёт бесплатный проект Supabase: создайте его, выполните server/leaderboard.sql
// и впишите сюда адрес проекта и публичный ключ (anon key) — см. server/README.md.

const Online = {
  URL: 'https://dnmygupoipvajtoggdgr.supabase.co',   // проект zapravka-leaderboard
  KEY: 'sb_publishable_ZQKANx7jxqGbqGZxnNO8tg_5AHlZNoa',   // публичный ключ (Publishable key) — его можно хранить в игре

  ok() { return !!(this.URL && this.KEY); },
  h(extra) { return Object.assign({ apikey: this.KEY, Authorization: 'Bearer ' + this.KEY, 'Content-Type': 'application/json' }, extra); },
  last: 0, lastScore: -1,
  weeklyLast: 0,
  async weeklySubmit(id, name, station, score) {
    if (!this.ok() || !station || Date.now()-this.weeklyLast < 60000) return false;
    this.weeklyLast = Date.now();
    try { const r = await fetch(this.URL + '/rest/v1/rpc/submit_weekly_score', { method:'POST', headers:this.h(), body:JSON.stringify({p_id:id,p_name:name||'',p_station:station,p_score:Math.floor(score)}) }); return r.ok; } catch(e) { return false; }
  },
  async weeklyTop(n) { const d=new Date(); const day=(d.getUTCDay()+6)%7; d.setUTCDate(d.getUTCDate()-day); const week=d.toISOString().slice(0,10); const r = await fetch(this.URL + '/rest/v1/weekly_scores?select=id,name,station,score,week_start&week_start=eq.'+week+'&order=score.desc&limit='+(n||30), {headers:this.h()}); if(!r.ok) throw new Error('weekly '+r.status); return r.json(); },

  // отправить свой результат (не чаще раза в минуту)
  async submit(id, name, station, score, force) {
    if (!this.ok() || !station) return false;
    const now = Date.now(); score = Math.floor(score);
    if (!force && (now - this.last < 60000 || score === this.lastScore)) return false;
    this.last = now;
    try {
      const r = await fetch(this.URL + '/rest/v1/rpc/submit_score', { method: 'POST', headers: this.h(), body: JSON.stringify({ p_id: id, p_name: name || '', p_station: station, p_score: score }) });
      if (r.ok) this.lastScore = score;
      return r.ok;
    } catch (e) { return false; }
  },
  // лучшие заправки
  async top(n) {
    const r = await fetch(this.URL + '/rest/v1/scores?select=id,name,station,score&order=score.desc&limit=' + (n || 50), { headers: this.h() });
    if (!r.ok) throw new Error('top ' + r.status);
    return r.json();
  },
  // место игрока: сколько заправок заработали больше + 1
  async rank(score) {
    const r = await fetch(this.URL + '/rest/v1/scores?select=id&limit=1&score=gt.' + Math.floor(score), { headers: this.h({ Prefer: 'count=exact' }) });
    if (!r.ok) return null;
    const n = parseInt((r.headers.get('content-range') || '').split('/')[1], 10);
    return isNaN(n) ? null : n + 1;
  },
};

// Проверка названия заправки: длина, допустимые знаки и грубые слова
const BAD_WORDS = ['хуй', 'хуе', 'хуё', 'хуи', 'пизд', 'еба', 'ёба', 'ебл', 'ебу', 'еби', 'бля', 'сука', 'суки', 'муда', 'пидо', 'пидр', 'шлюх', 'залуп', 'гандон', 'дроч', 'manda', 'fuck', 'shit', 'dick', 'bitch', 'нигер', 'негр', 'жоп', 'срак', 'говн', 'хер'];
function checkStationName(raw) {
  const s = String(raw || '').replace(/\s+/g, ' ').trim();
  if (s.length < 2) return { err: 'Слишком короткое название' };
  if (s.length > 20) return { err: 'Не длиннее 20 знаков' };
  if (!/^[A-Za-zА-Яа-яЁё0-9 .\-«»"]+$/.test(s)) return { err: 'Только буквы, цифры, пробел и дефис' };
  const low = s.toLowerCase().replace(/ё/g, 'е').replace(/[^a-zа-я]/g, '');
  if (BAD_WORDS.some(w => low.includes(w.replace(/ё/g, 'е')))) return { err: 'Придумайте другое название' };
  return { name: s };
}
const NAME_IDEAS = ['Бензинка', 'Полный бак', 'Дорожная', 'Капля', 'Ветерок', 'Трасса 66', 'Горючка', 'Привал', 'Магистраль', 'Зелёная миля', 'Колесо', 'Попутчик', 'Северная', 'Солнечная', 'Перекрёсток', 'Вираж'];


// Минимальная продуктовая аналитика. Ошибки сети не влияют на игровой процесс.
const Analytics = {
  session: null, startedAt: 0, sent: false,
  init() { this.session = 's' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8); },
  event(name, props) {
    if (!Online.ok()) return;
    const body = { event_name: name, player_id: (window.Game && Game.s && Game.s.uid) || null, session_id: this.session, properties: props || {}, created_at: new Date().toISOString() };
    fetch(Online.URL + '/rest/v1/game_events', { method:'POST', headers:Online.h({ Prefer:'return=minimal' }), body:JSON.stringify(body), keepalive:true }).catch(()=>{});
  },
  start() { if (!this.session) this.init(); if (this.startedAt) return; this.startedAt = Date.now(); this.sent = false; this.event('session_start', { cycle: Game.s.loc, total: Math.round(Game.s.total) }); },
  end(reason) { if (!this.startedAt || this.sent) return; const duration = Math.max(0, Math.round((Date.now()-this.startedAt)/1000)); this.event('session_end', { duration_seconds: duration, reason, cycle: Game.s.loc, total: Math.round(Game.s.total) }); this.startedAt = 0; this.sent = true; }
};
