// Growth: personal goals, private journal, insights, Friday review.
import { S, save, saveJournal } from '../core/state.js';
import { t, nfmt, keyFmt } from '../core/i18n.js';
import { actions, changes, inputs, esc, openSheet, closeSheet, toast, topbar, section, rerender, seg, empty, confirmSheet, progressBar } from '../core/ui.js';
import { icon } from '../core/icons.js';
import { register } from '../core/router.js';
import * as E from '../salah/engine.js';
import { rangeStats, insights, reasonCounts, REASONS } from '../salah/stats.js';
import { GOAL_CATS } from '../core/schema.js';
import { clock, sched, todayKey, pname, longDate, isFriday } from '../core/ctx.js';

let tab = 'goals', gcat = 'all', jd = null, jq = '';
const SUGGEST = { salah: ['fajr', 'five', 'focus'], quran: ['daily', 'memorize', 'listen'], dhikr: ['morning', 'evening', 'istighfar'], character: ['patience', 'gratitude', 'parents', 'backbiting'], knowledge: ['seerah', 'arabic', 'study'] };
actions['g.openJournal'] = () => { tab = 'journal'; jd = null; location.hash = '#/growth'; rerender() };
actions['g.tab'] = v => { tab = v; rerender() }; actions['g.cat'] = v => { gcat = v; rerender() };
const newId = () => Date.now() * 1000 + Math.floor(Math.random() * 1000);
actions['goal.chk'] = id => { const g = S.goals.find(x => x.id == id), k = todayKey(); if (!g) return; g.d[k] ? delete g.d[k] : g.d[k] = 1; save('goals'); rerender() };
const newGoalSheet = () => openSheet(`<h3>${t('addGoal')}</h3><label class="f" for="g-t">${t('goalTitle')}</label><input id="g-t" maxlength="120"><label class="f">${t('category')}</label><div class="chips" id="g-cats">${GOAL_CATS.map((c, i) => `<button class="chip ${i === 0 ? 'on' : ''}" data-a="g.pickcat" data-p="${c}" aria-pressed="${i === 0}">${t('gcat.' + c)}</button>`).join('')}</div>
  <label class="f">${t('suggestions')}</label><div class="chips" id="g-sug"></div><div class="row-btns"><button class="btn" data-a="sheet.close">${t('cancel')}</button><button class="btn primary" data-a="g.create">${t('add')}</button></div>`, { label: t('addGoal') });
let pcat = 'salah';
function sugg(c) { pcat = c; document.querySelectorAll('#g-cats .chip').forEach(b => { const on = b.dataset.p === c; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on) }); const el = document.getElementById('g-sug'); if (el) el.innerHTML = (SUGGEST[c] || []).map(s => `<button class="chip" data-a="g.sug" data-p="${c}.${s}">${t('gs.' + c + '.' + s)}</button>`).join('') || `<span class="muted small">${t('customHint')}</span>` }
actions['g.new'] = () => { newGoalSheet(); sugg('salah') };
actions['g.pickcat'] = c => sugg(c); actions['g.sug'] = p => { document.getElementById('g-t').value = t('gs.' + p) };
actions['g.create'] = () => { const tt = document.getElementById('g-t').value.trim(); if (!tt) return toast(t('invalid')); S.goals.push({ id: newId(), t: tt.slice(0, 120), cat: pcat, d: {}, a: false, p: false, r: '' }); save('goals'); closeSheet(true); rerender() };
actions['g.pause'] = id => { const g = S.goals.find(x => x.id == id); g.p = !g.p; save('goals'); rerender() };
actions['g.arch'] = id => { const g = S.goals.find(x => x.id == id); g.a = !g.a; save('goals'); rerender() };
actions['g.del'] = async id => { const g = S.goals.find(x => x.id == id); if (g && await confirmSheet({ title: t('delete'), body: g.t, ok: t('delete'), danger: true })) { S.goals = S.goals.filter(x => x.id != id); save('goals'); rerender() } };
actions['g.edit'] = id => { const g = S.goals.find(x => x.id == id); openSheet(`<h3>${t('edit')}</h3><label class="f" for="ge-t">${t('goalTitle')}</label><input id="ge-t" maxlength="120" value="${esc(g.t)}"><div class="row-btns"><button class="btn" data-a="sheet.close">${t('cancel')}</button><button class="btn primary" data-a="g.editsave" data-p="${id}">${t('save')}</button></div>`, { label: t('edit') }) };
actions['g.editsave'] = id => { const v = document.getElementById('ge-t').value.trim(); if (!v) return toast(t('invalid')); S.goals.find(x => x.id == id).t = v.slice(0, 120); save('goals'); closeSheet(true); rerender() };
changes['g.refl'] = (v, el) => { const g = S.goals.find(x => x.id == el.dataset.id); if (g) { g.r = v.slice(0, 1000); save('goals') } };
function goalCard(g) {
  const k = todayKey(); let n = 0; const dots = []; for (let i = 6; i >= 0; i--) { const on = !!g.d[E.addDays(k, -i)]; if (on) n++; dots.push(`<span style="width:10px;height:10px;border-radius:50%;background:${on ? 'var(--teal)' : 'var(--line2)'}" aria-hidden="true"></span>`) }
  return `<div class="card"><div style="display:flex;justify-content:space-between;gap:8px"><div><b>${esc(g.t)}</b> ${g.p ? `<span class="tag">${t('paused')}</span>` : ''}<div class="muted small">${t('gcat.' + g.cat)}</div></div><div class="small muted tnum">${n}/7</div></div>
  <div style="display:flex;gap:6px;margin-block:10px" aria-label="${n}/7">${dots.join('')}</div>
  ${g.a || g.p ? '' : `<button class="btn sm ${g.d[k] ? 'primary' : ''}" aria-pressed="${!!g.d[k]}" data-a="goal.chk" data-p="${g.id}">${icon('check', 16)} ${g.d[k] ? t('done') : t('checkIn')}</button>`}
  <label class="f" for="r-${g.id}">${t('reflection')}</label><textarea id="r-${g.id}" data-c="g.refl" data-id="${g.id}" style="min-height:60px" maxlength="1000">${esc(g.r)}</textarea>
  <div class="chips"><button class="chip" data-a="g.edit" data-p="${g.id}">${icon('edit', 12)} ${t('edit')}</button>${g.a ? '' : `<button class="chip" data-a="g.pause" data-p="${g.id}">${g.p ? t('resume') : t('pause')}</button>`}<button class="chip" data-a="g.arch" data-p="${g.id}">${g.a ? t('restore') : t('archive')}</button><button class="chip st-missed" data-a="g.del" data-p="${g.id}">${t('delete')}</button></div></div>`;
}
function goalsBody() {
  const act = S.goals.filter(g => !g.a && (gcat === 'all' || g.cat === gcat)), arc = S.goals.filter(g => g.a);
  return `<div class="chips" style="margin-block:var(--s3)">${['all', ...GOAL_CATS].map(c => `<button class="chip ${gcat === c ? 'on' : ''}" aria-pressed="${gcat === c}" data-a="g.cat" data-p="${c}">${c === 'all' ? t('all') : t('gcat.' + c)}</button>`).join('')}</div>
  <button class="btn primary block" data-a="g.new">${icon('plus', 18)} ${t('addGoal')}</button>
  ${act.length ? act.map(goalCard).join('') : empty('growth', t('noGoalsTitle'), t('noGoals'))}${arc.length ? `<h3 style="margin:var(--s5) 0 var(--s2)">${t('archived')}</h3>${arc.map(goalCard).join('')}` : ''}`;
}
/* ---------- Journal ---------- */
actions['j.day'] = d => { jd = E.addDays(jd || todayKey(), +d); rerender() }; actions['j.open'] = k => { jd = k; jq = ''; rerender() };
inputs['j.field'] = (v, el) => { const k = jd || todayKey(); const e = S.journal[k] || { text: '', helped: '', hard: '', grateful: '' }; e[el.dataset.f] = v.slice(0, 20000); if (!(e.text.trim() || e.helped.trim() || e.hard.trim() || e.grateful.trim())) delete S.journal[k]; else S.journal[k] = e; saveJournal(k) };
inputs['j.search'] = v => { jq = v; clearTimeout(inputs._j); inputs._j = setTimeout(() => { const r = document.getElementById('j-hist'); if (r) r.innerHTML = histHTML() }, 200) };
actions['j.del'] = async () => { const k = jd || todayKey(); if (S.journal[k] && await confirmSheet({ title: t('delete'), body: t('jDeleteBody'), ok: t('delete'), danger: true })) { delete S.journal[k]; saveJournal(k); rerender() } };
function histHTML() {
  const q = jq.trim().toLowerCase(), keys = Object.keys(S.journal).sort().reverse().filter(k => !q || Object.values(S.journal[k]).join(' ').toLowerCase().includes(q));
  return keys.length ? `<div class="list">${keys.slice(0, 60).map(k => { const e = S.journal[k], pv = (e.text || e.helped || e.hard || e.grateful).slice(0, 90); return `<button class="li" data-a="j.open" data-p="${k}"><span class="grow"><b>${esc(keyFmt(k, { day: 'numeric', month: 'long', year: 'numeric' }))}</b><small>${esc(pv)}</small></span>${icon('chevron', 18, 'flip')}</button>` }).join('')}</div>` : (q ? empty('search', t('noResults'), '') : `<p class="muted small center">${t('noEntries')}</p>`);
}
function journalBody() {
  const k = jd || todayKey(), e = S.journal[k] || { text: '', helped: '', hard: '', grateful: '' };
  const f = (key, lab, rows = 3) => `<label class="f" for="j-${key}">${lab}</label><textarea id="j-${key}" data-i="j.field" data-f="${key}" style="min-height:${rows * 28}px" maxlength="20000">${esc(e[key])}</textarea>`;
  return `<p class="muted small">${t('priv')}</p><div class="r" style="display:flex;align-items:center;justify-content:space-between"><button class="icon-btn" data-a="j.day" data-p="-1" aria-label="${t('prev')}">${icon('back', 20, 'flip')}</button><b>${esc(longDate(k))}</b><button class="icon-btn" data-a="j.day" data-p="1" ${k >= todayKey() ? 'disabled' : ''} aria-label="${t('next')}">${icon('chevron', 20, 'flip')}</button></div>
  ${f('helped', t('jHelped'))}${f('hard', t('jHard'))}${f('grateful', t('jGrateful'))}${f('text', t('jReflection'), 5)}
  <div class="row-btns" style="justify-content:space-between"><button class="btn sm danger" data-a="j.del" ${S.journal[k] ? '' : 'disabled'}>${icon('trash', 14)} ${t('delete')}</button><span class="muted small">${t('autosaved')}</span></div>
  <h3 style="margin:var(--s5) 0 var(--s2)">${t('history')}</h3><input type="search" data-i="j.search" placeholder="${t('searchJournal')}" aria-label="${t('searchJournal')}" value="${esc(jq)}"><div id="j-hist">${histHTML()}</div>`;
}
/* ---------- Insights + Friday review ---------- */
function insightsBody() {
  const sc = sched(), tk = sc.key, ctx = { todayKey: tk, pending: new Set(E.PRAYERS.map((_, i) => i).filter(i => sc.times[i] > clock())) };
  const w = rangeStats(S.days, E.addDays(tk, -6), tk, ctx), lw = rangeStats(S.days, E.addDays(tk, -13), E.addDays(tk, -7), ctx), mo = rangeStats(S.days, E.addDays(tk, -29), tk, ctx);
  const ins = insights(S.days, ctx), rc = reasonCounts(S.days, E.addDays(tk, -29), tk), rcs = Object.entries(rc).sort((a, b) => b[1] - a[1]);
  const gAct = S.goals.filter(g => !g.a && !g.p), gw = gAct.reduce((a, g) => { for (let i = 0; i < 7; i++) if (g.d[E.addDays(tk, -i)]) a++; return a }, 0);
  return `${isFriday() ? `<div class="card tint gold"><h3>${t('weeklyReview')}</h3><p>${t('reviewLine', { n: w.done, g: gw })}</p><button class="btn sm" data-a="g.openJournal">${t('reflect')}</button></div>` : ''}
  <div class="card">${mo.total ? `<div class="stat"><div><b>${w.pct}%</b><span>${t('thisWeek')}</span></div><div><b>${lw.total ? lw.pct + '%' : '–'}</b><span>${t('lastWeek')}</span></div><div><b>${mo.pct}%</b><span>${t('last30')}</span></div></div>` : `<p class="muted">${t('noData')}</p>`}</div>
  <div class="card">${ins.map(x => `<p style="margin:6px 0">${t('ins.' + x.id, { p: x.p != null ? pname(x.p) : '' })}</p>`).join('')}</div>
  ${rcs.length ? `<h3 style="margin:var(--s4) 0 var(--s2)">${t('whatMakesHard')}</h3><div class="card">${rcs.map(([r, n]) => `<div class="kv"><span>${t('rs.' + r)}</span><b class="tnum">${n}</b></div>`).join('')}</div>` : ''}
  <p class="muted small">${t('disclaimer')}</p>`;
}
register('growth', 'growth', () => `<h1 style="margin-block-end:var(--s3)">${t('growth')}</h1>${seg([['goals', t('goals')], ['journal', t('journal')], ['insights', t('insights')]], tab, 'g.tab')}${tab === 'goals' ? goalsBody() : tab === 'journal' ? journalBody() : insightsBody()}`);
