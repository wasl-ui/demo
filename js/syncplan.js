/**
 * syncplan.js — v1.46.0: the weekly round, one action at a time.
 *
 * The station sets one day a week for each link of the chain (default: Monday T1/A1 -> T2/A2, Wednesday T2/A2 ->
 * T3/A3, Thursday T3/A3 -> T4/A4 by croc, Friday T4/A4 -> the station). Each phone gets, in its replies, its place
 * in the chain(s): its level (1 to 4), the people it collects from, and whom it gives to. From that and from what the
 * phone did (collected whom, when; given when), `next` says the ONE thing to do now:
 *   collect (the people still to collect since the last collect day) — first, so that what one gives holds it;
 *   give    (to the one who follows him, since the last give day: no name upward; «station» for level 4 only, the
 *            T4/A4 being the only ones who reach the station, v1.46.1);
 *   handBack (level 4 only: the station's replies to send down to the level 3 by croc, after the station);
 *   done    (nothing; with the next day something is due).
 * `reminders` gives the weekly notifications (one per day at most).
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.SyncPlan = api;
})(typeof self !== 'undefined' ? self : globalThis, function () {
  'use strict';
  const DEFAULT_DAYS = [1, 3, 4, 5];   // getDay(): 0 Sunday … 6 Saturday
  const DAY_AR = ['الأحد', 'الإثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
  const DAY = 86400e3;
  const norm = (s) => String(s || '').replace(/\s+/g, ' ').trim();

  function days(plan) {
    const d = plan && Array.isArray(plan.days) ? plan.days.map(Number) : [];
    return d.length === 4 && d.every((x) => Number.isInteger(x) && x >= 0 && x <= 6) ? d : DEFAULT_DAYS.slice();
  }
  /** Midnight (local) of the last day with that weekday, today included. */
  function lastDue(now, wd) { const d = new Date(now); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - ((d.getDay() - wd + 7) % 7)); return d.getTime(); }
  /** Midnight (local) of the next day with that weekday, today excluded. */
  function nextDue(now, wd) { const d = new Date(now); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() + (((wd - d.getDay() + 7) % 7) || 7)); return d.getTime(); }
  const ms = (v) => { if (!v) return 0; const t = typeof v === 'number' ? v : Date.parse(v); return Number.isFinite(t) ? t : 0; };

  /**
   * plan:  { days:[4], chains:[{ level, collect:[{name, email}], giveTo }], last:{email: ISO date} }
   * state: { now, given (ms: the last time this phone's updates left it for the person above or the station),
   *          collected:[{name, at}], repliesToHand, carrying, approvals }
   */
  function next(plan, state) {
    const now = state.now || Date.now(), D = days(plan), chains = ((plan && plan.chains) || []).filter((c) => c && c.level >= 1 && c.level <= 4);
    const late = (due) => Math.max(0, Math.floor((now - due) / DAY));
    const got = {}; (state.collected || []).forEach((x) => { const k = norm(x.name); if (k) got[k] = Math.max(got[k] || 0, ms(x.at)); });
    const last = (plan && plan.last) || {};
    if (!chains.length) return { kind: 'none' };
    // 1. collect
    for (const c of chains.slice().sort((a, b) => b.level - a.level)) {
      if (c.level < 2 || !(c.collect || []).length) continue;
      const due = lastDue(now, D[c.level - 2]);
      const left = c.collect.filter((p) => !((got[norm(p.name)] || 0) >= due) && !(ms(last[String(p.email || '').toLowerCase()]) >= due));
      if (left.length) return { kind: 'collect', level: c.level, people: left.map((p) => p.name), total: c.collect.length, due, late: late(due), day: D[c.level - 2] };
    }
    // 2. give (requests waiting for the station: due as soon as two days have passed)
    for (const c of chains.slice().sort((a, b) => a.level - b.level)) {
      const due = lastDue(now, D[c.level - 1]);
      const given = ms(state.given);
      const waiting = (state.approvals || 0) > 0 && now - given >= 2 * DAY;
      if (given < due || waiting) {
        const station = c.level === 4;
        return { kind: station ? 'station' : 'give', level: c.level, to: station ? '' : c.giveTo, due: waiting && given >= due ? now : due, late: waiting && given >= due ? 0 : late(due), day: D[c.level - 1], carrying: state.carrying || 0, approvals: state.approvals || 0 };
      }
    }
    // 3. level 4, after the station: the replies down to the level 3, by croc
    if (chains.some((c) => c.level === 4) && (state.repliesToHand || 0) > 0) return { kind: 'handBack', level: 4, count: state.repliesToHand, people: state.handTo || [], due: now, late: 0 };
    // 4. nothing: when is the next step
    let nxt = null;
    chains.forEach((c) => {
      const steps = [{ kind: 'give', wd: D[c.level - 1] }].concat(c.level >= 2 && (c.collect || []).length ? [{ kind: 'collect', wd: D[c.level - 2] }] : []);
      steps.forEach((s) => { const at = nextDue(now, s.wd); if (!nxt || at < nxt.at) nxt = { kind: s.kind, at, day: s.wd }; });
    });
    return { kind: 'done', next: nxt };
  }

  /** The weekly reminders of this phone: [{wd, h, m, text}], one per day at most (texts joined). */
  function reminders(plan, hour) {
    const D = days(plan), by = {};
    ((plan && plan.chains) || []).forEach((c) => {
      if (!c || c.level < 1 || c.level > 4) return;
      if (c.level >= 2 && (c.collect || []).length) (by[D[c.level - 2]] = by[D[c.level - 2]] || []).push('اليوم: استلم تحيينات فريقك');
      (by[D[c.level - 1]] = by[D[c.level - 1]] || []).push(c.level === 4 ? 'اليوم: موعد المحطة' : 'حان وقت إرسال التحيينات 🕊️');   // v1.46.3
    });
    return Object.keys(by).map(Number).sort((a, b) => a - b).map((wd) => ({ wd, h: hour === undefined ? 9 : hour, m: 0, text: Array.from(new Set(by[wd])).join('، ثم ') }));
  }

  return { next, reminders, lastDue, nextDue, days, DEFAULT_DAYS, DAY_AR };
});
