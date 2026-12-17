// Shared helpers for views: time, location, formatting. `window.__now` lets tests control the clock.
import { S } from './state.js'; import { t, dateFmt, keyFmt } from './i18n.js';
import * as E from '../salah/engine.js'; import { hijriOf } from '../more/hijri.js';
// Test hook: window.__now fixes the starting time, and the clock keeps running from there.
export const clock = () => { const w = typeof window !== 'undefined' ? window : null; return w && w.__now ? w.__now + (Date.now() - (w.__t0 || Date.now())) : Date.now() };
export const sched = () => E.schedule(clock(), S.loc, S.set);
export const todayKey = () => E.dayKey(clock(), S.loc.tz);
export const fmtT = ms => E.fmtTime(ms, S.loc.tz);
export const pname = i => t('p.' + E.PRAYERS[i]);
export const hijriNow = () => hijriOf(todayKey(), S.set.hijriOffset);
export const HIJRI_MONTHS = ['muharram', 'safar', 'rabi1', 'rabi2', 'jumada1', 'jumada2', 'rajab', 'shaban', 'ramadan', 'shawwal', 'dhulqada', 'dhulhijja'];
export const hijriText = h => `${h.d} ${t('hm.' + HIJRI_MONTHS[h.m - 1])} ${h.y}`;
export const longDate = k => keyFmt(k, { weekday: 'long', day: 'numeric', month: 'long' });
export const hhmm = ms => E.fmtTime(ms, S.loc.tz);
export const isFriday = () => E.weekday(todayKey()) === 5;
export const pager = { prevOpen: 0 };
