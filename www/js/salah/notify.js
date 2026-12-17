// Reminder scheduling. buildSchedule() is pure; the rest talks to the Capacitor LocalNotifications plugin when native.
import { prayerTimes, addDays, dayKey, PRAYERS } from './engine.js';
export function buildSchedule(S, nowMs, msg, days = 7) {
  const r = S.set.rem, out = []; if (!r.on) return out;
  const today = dayKey(nowMs, S.loc.tz), ch = r.mode === 'sound' ? 'p-sound' : r.mode === 'vibrate' ? 'p-vibrate' : 'p-silent';
  for (let d = 0; d < days; d++) {
    const k = addDays(today, d), tt = prayerTimes(k, S.loc, S.set);
    PRAYERS.forEach((_, i) => {
      if (!r.per[i] || !isFinite(tt[i])) return;
      if (r.atTime && tt[i] > nowMs) out.push({ id: d * 100 + i * 10 + 1, at: tt[i], title: 'Istiqama', body: msg('time', i), channelId: ch, key: k, i, kind: 'time' });
      const lead = tt[i] - r.lead * 60000;
      if (r.lead > 0 && lead > nowMs) out.push({ id: d * 100 + i * 10 + 2, at: lead, title: 'Istiqama', body: msg('lead', i), channelId: ch, key: k, i, kind: 'lead' });
    });
  }
  return out;
}
export const nativePlugin = () => { try { const C = window.Capacitor; return C && C.isNativePlatform && C.isNativePlatform() ? C.Plugins.LocalNotifications : null } catch (e) { return null } };
export async function permission(ask) {
  const LN = nativePlugin();
  if (LN) { let p = await LN.checkPermissions(); if (p.display === 'prompt' && ask) p = await LN.requestPermissions(); return p.display }
  if (!('Notification' in window)) return 'unsupported'; if (Notification.permission === 'default' && ask) await Notification.requestPermission(); return Notification.permission === 'granted' ? 'granted' : Notification.permission;
}
let webTimers = [];
export async function reschedule(S, msg) {
  const LN = nativePlugin(), list = buildSchedule(S, Date.now(), msg, 7);
  webTimers.forEach(clearTimeout); webTimers = [];
  if (!S.set.rem.on) { if (LN) { try { const p = await LN.getPending(); if (p.notifications.length) await LN.cancel({ notifications: p.notifications }) } catch (e) {} } return { ok: true, count: 0 } }
  if ((await permission(false)) !== 'granted') return { ok: false, reason: 'permission' };
  if (LN) {
    try {
      for (const [id, name, imp, vib] of [['p-sound', 'Prayer reminders', 4, true], ['p-vibrate', 'Prayer reminders (vibrate only)', 2, true], ['p-silent', 'Prayer reminders (silent)', 2, false]]) await LN.createChannel({ id, name, importance: imp, vibration: vib, visibility: 1 });
      const p = await LN.getPending(); if (p.notifications.length) await LN.cancel({ notifications: p.notifications });
      if (list.length) await LN.schedule({ notifications: list.map(n => ({ id: n.id, title: n.title, body: n.body, channelId: n.channelId, schedule: { at: new Date(n.at), allowWhileIdle: true } })) });
      return { ok: true, count: list.length };
    } catch (e) { return { ok: false, reason: String(e && e.message || e) } }
  }
  const now = Date.now(); list.filter(n => n.at - now < 864e5).forEach(n => webTimers.push(setTimeout(() => { try { new Notification(n.title, { body: n.body }) } catch (e) {} }, n.at - now)));
  return { ok: true, count: list.length, web: true };
}
export async function exactStatus() { const LN = nativePlugin(); if (!LN || !LN.checkExactNotificationSetting) return 'n/a'; try { return (await LN.checkExactNotificationSetting()).exact_alarm } catch (e) { return 'n/a' } }
export async function openExactSettings() { const LN = nativePlugin(); if (LN && LN.changeExactNotificationSetting) try { await LN.changeExactNotificationSetting() } catch (e) {} }
