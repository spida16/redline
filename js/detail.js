// Plan view (pick a day) and day view (exercises and set tracking).
import { $, esc, ICON_NEXT, show, backToList, fmtDate, ask } from './ui.js';
import { deleteWorkout } from './store.js';
import { nSets, logOf, setLog, loadSession, clearSession, resetSession } from './session.js';

export let current = null; // the workout on screen
let currentSheet = 0;      // index of the open day

/* ---------- workout detail ---------- */
export function tableHTML(rows) {
  if (!rows.length) return '<div class="empty">This sheet is empty.</div>';
  const [head, ...body] = rows;
  return '<div class="scroll corner"><table><thead><tr>' + head.map(c => '<th>' + esc(c) + '</th>').join('') + '</tr></thead><tbody>' +
    body.map(r => '<tr>' + r.map(c => '<td>' + esc(c) + '</td>').join('') + '</tr>').join('') + '</tbody></table></div>';
}
/* ---------- plans with several days: pick a day, then see it like a one-day workout ---------- */
const isPlan = w => (w.days ? w.days.length : (w.sheets || []).length) > 1;
const WD = [['sunday', 'neděle'], ['monday', 'pondělí'], ['tuesday', 'úterý'], ['wednesday', 'středa'], ['thursday', 'čtvrtek'], ['friday', 'pátek'], ['saturday', 'sobota']];
const isToday = n => { const x = String(n || '').toLowerCase().trim().split(/\s/)[0]; return x.length >= 3 && WD[new Date().getDay()].some(w => w.startsWith(x.slice(0, 3))); };
function dayProgress(di) {
  const d = current.days?.[di]; if (!d) return [0, 0];
  let done = 0, all = 0;
  d.sections.forEach((s, si) => s.items.forEach((e, ii) => { const n = nSets(e); all += n; done += logOf(di + '-' + si + '-' + ii, n).filter(x => x.d).length; }));
  return [done, all];
}
function drawPlan() {
  const w = current, list = w.days || w.sheets;
  $('plan-title').textContent = w.name;
  $('plan-desc').textContent = w.desc || '';
  $('plan-desc').classList.toggle('hidden', !w.desc);
  $('plan-days').innerHTML = list.map((d, i) => {
    const [done, all] = w.days ? dayProgress(i) : [0, 0];
    const sub = w.days ? [d.title, d.info].filter(Boolean).join(' · ') : '';
    const right = done ? `<span class="chip">${done}/${all} sets</span>` : (isToday(d.name) ? '<span class="chip red">Today</span>' : '');
    return `<button class="row corner${d.rest ? ' rest' : ''}" data-i="${i}"><span class="t"><strong>${esc(d.name)}</strong>${sub ? `<small>${esc(sub)}</small>` : ''}</span>${right}${ICON_NEXT}</button>`;
  }).join('');
  $('plan-notes').innerHTML = (w.planNotes || []).map(n => `<details class="snotes corner"><summary>${esc(n.title)}</summary><ul>${n.lines.map(l => '<li>' + esc(l) + '</li>').join('')}</ul></details>`).join('');
}
$('plan-days').addEventListener('click', e => { const r = e.target.closest('.row'); if (r) openDay(+r.dataset.i); });
$('plan-back').addEventListener('click', backToList);
$('plan-del').addEventListener('click', () => ask('Delete \u201c' + current.name + '\u201d? This cannot be undone.', 'Delete', async () => {
  try { await deleteWorkout(current); backToList(); } catch { $('plan-desc').textContent = 'Delete failed. Try again.'; }
}));
export function setCurrent(w) { current = w; }
export async function openDetail(w) {
  current = w; currentSheet = 0; clearSession();
  if (isPlan(w)) { drawPlan(); show('plan'); } else openDay(0);
  await loadSession(w);
  if (current !== w) return;
  if (!$('v-plan').classList.contains('hidden')) drawPlan(); else drawDetail();
}
function openDay(i) {
  const w = current, plan = isPlan(w), list = w.days || w.sheets;
  currentSheet = i;
  $('det-title').textContent = plan ? list[i].name : w.name;
  $('det-edit').classList.toggle('hidden', w.days?.length !== 1);
  $('det-del').classList.toggle('hidden', plan);
  drawDetail(); show('detail');
}
$('det-back').addEventListener('click', () => { if (current && isPlan(current)) { drawPlan(); show('plan'); } else backToList(); });
function updateMeta() {
  const w = current; if (!w) return;
  let txt = (w.fileName ? w.fileName + ' · ' : '') + 'added ' + fmtDate(w.addedAt);
  if (w.days) { const [done, all] = dayProgress(currentSheet); txt = all ? 'Today: ' + done + ' of ' + all + ' sets done' : ''; }
  $('det-meta').textContent = txt;
}
const CHEV = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"><path d="M6 9l6 6 6-6"/></svg>';
const TICK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';
function exHTML(e, k, preview) {
  const st = [e.sets && `<span><b>${esc(e.sets)}</b> sets</span>`, e.reps && `<span><b>${esc(e.reps)}</b> reps</span>`, e.load && `<span>Load <b>${esc(e.load)}</b></span>`, e.rest && `<span>Rest <b>${esc(/^\d+$/.test(e.rest) ? e.rest + ' s' : e.rest)}</b></span>`].filter(Boolean).join('');
  const head = `${e.code ? `<span class="code">${esc(e.code)}</span>` : ''}<span class="exm"><span class="exn">${esc(e.name)}</span><span class="stats">${st}</span></span>`;
  const more = [e.cue && `<p>${esc(e.cue)}</p>`, e.easier && `<p><b>Easier:</b> ${esc(e.easier)}</p>`, e.harder && `<p><b>Harder:</b> ${esc(e.harder)}</p>`,
    e.how && `<p><b>How to do it</b></p><p class="pre">${esc(e.how)}</p>`, e.avoid && `<p><b>Avoid:</b> ${esc(e.avoid)}</p>`].filter(Boolean).join('');
  const cueBtn = more ? `<button class="cue" aria-label="Show coaching point" aria-expanded="false">${CHEV}</button>` : '';
  const cue = more ? `<div class="cuetext hidden">${more}</div>` : '';
  if (preview) return `<div class="excard corner"><div class="exhead"><div class="exopen">${head}</div>${cueBtn}</div>${cue}</div>`;
  const n = nSets(e);
  const dots = Array.from({ length: n }, (_, i) => `<button class="dot" data-i="${i}" aria-label="Set ${i + 1}">${i + 1}</button>`).join('');
  return `<div class="excard corner" data-k="${k}" data-n="${n}">
    <div class="exhead"><button class="exopen" aria-expanded="false">${head}</button>${cueBtn}</div>
    ${cue}
    <div class="track"><div class="dots">${dots}</div><span class="setlbl"></span></div>
    <div class="sets hidden"></div></div>`;
}
function setsHTML(card, e) {
  const k = card.dataset.k, n = +card.dataset.n, L = logOf(k, n);
  return L.map((x, i) => `<div class="setrow" data-i="${i}"><span class="sn">Set ${i + 1}</span>
    <input type="text" inputmode="decimal" id="kg-${k}-${i}" data-f="kg" value="${esc(x.kg)}" placeholder="kg" aria-label="Set ${i + 1} weight">
    <input type="text" inputmode="numeric" id="r-${k}-${i}" data-f="r" value="${esc(x.r)}" placeholder="${esc(String(e.reps || 'reps').slice(0, 8))}" aria-label="Set ${i + 1} reps">
    <button class="chk" aria-label="Mark set ${i + 1} done">${TICK}</button></div>`).join('') +
    `<button class="btn next">Done</button>`;
}
function paint(card) {
  const k = card.dataset.k, n = +card.dataset.n, L = logOf(k, n);
  const next = L.findIndex(x => !x.d), done = L.filter(x => x.d).length;
  card.querySelectorAll('.dot').forEach((b, i) => { b.classList.toggle('done', L[i].d); b.classList.toggle('now', i === next); });
  card.querySelectorAll('.setrow').forEach((r, i) => { r.classList.toggle('done', L[i].d); r.classList.toggle('now', i === next); });
  card.classList.toggle('finished', next < 0);
  card.querySelector('.setlbl').textContent = next < 0 ? 'All sets done' : (done ? 'On set ' + (next + 1) + ' of ' + n : n + (n === 1 ? ' set' : ' sets'));
  const nb = card.querySelector('.next'); if (nb) { nb.textContent = next < 0 ? 'All sets done' : 'Finish set ' + (next + 1); nb.disabled = next < 0; }
}
export function dayHTML(d, workoutName, di, preview) {
  let h = d.title && d.title !== workoutName ? `<p class="daytitle">${esc(d.title)}</p>` : '';
  if (d.info) h += `<p class="dayinfo">${esc(d.info)}</p>`;
  if (d.rest) h += '<div class="empty corner"><strong>Rest day</strong>Nothing to track today. Recover well.</div>';
  const secName = n => { const m = n.match(/^(.*?)\s*\((.+)\)\s*$/); return m ? `${esc(m[1])} <small>${esc(m[2])}</small>` : esc(n); };
  h += d.sections.map((s, si) => (s.name ? `<h2 class="sec"><span>${secName(s.name)}</span></h2>` : '') + '<div class="ex">' + s.items.map((e, ii) => exHTML(e, di + '-' + si + '-' + ii, preview)).join('') + '</div>').join('');
  if (d.notes.length) h += `<details class="snotes corner"><summary>Session notes</summary><ul>${d.notes.map(n => '<li>' + esc(n) + '</li>').join('')}</ul></details>`;
  if (!preview && !d.rest) h += `<div class="actions"><button class="btn ghost" id="reset-day">Start today over</button></div>`;
  return h;
}
const itemOf = k => { const [a, b, c] = k.split('-').map(Number); return current.days[a].sections[b].items[c]; };
function drawDetail() {
  const w = current;
  $('det-tabs').classList.add('hidden');
  $('det-table').innerHTML = w.days ? dayHTML(w.days[currentSheet], w.name, currentSheet, false) : tableHTML(w.sheets[currentSheet]?.rows || []);
  $('det-table').querySelectorAll('.excard[data-k]').forEach(paint);
  updateMeta();
}
function toggleSet(card, i, force) {
  const k = card.dataset.k, n = +card.dataset.n, L = logOf(k, n);
  setLog(k, n, i, { d: force ?? !L[i].d }); paint(card); updateMeta();
}
// cue toggle also works in the add-workout preview
document.addEventListener('click', e => {
  const c = e.target.closest('.cue'); if (!c) return;
  const p = c.closest('.excard').querySelector('.cuetext'); const open = p.classList.toggle('hidden') === false;
  c.setAttribute('aria-expanded', open); c.classList.toggle('on', open);
});
$('det-table').addEventListener('click', e => {
  const card = e.target.closest('.excard[data-k]');
  if (e.target.closest('#reset-day')) return askReset();
  if (!card) return;
  const t = e.target;
  if (t.closest('.dot')) return toggleSet(card, +t.closest('.dot').dataset.i);
  if (t.closest('.chk')) return toggleSet(card, +t.closest('.setrow').dataset.i);
  if (t.closest('.next')) { const L = logOf(card.dataset.k, +card.dataset.n), i = L.findIndex(x => !x.d); if (i >= 0) toggleSet(card, i, true); return; }
  const op = t.closest('.exopen');
  if (op) {
    const box = card.querySelector('.sets'), open = box.classList.contains('hidden');
    if (open) { box.innerHTML = setsHTML(card, itemOf(card.dataset.k)); }
    box.classList.toggle('hidden', !open); op.setAttribute('aria-expanded', open); card.classList.toggle('open', open);
    paint(card);
  }
});
$('det-table').addEventListener('input', e => {
  const inp = e.target.closest('input[data-f]'); if (!inp) return;
  const card = inp.closest('.excard'); setLog(card.dataset.k, +card.dataset.n, +inp.closest('.setrow').dataset.i, { [inp.dataset.f]: inp.value.slice(0, 12) });
});
$('det-del').addEventListener('click', () => ask('Delete \u201c' + current.name + '\u201d? This cannot be undone.', 'Delete', async () => {
  try { await deleteWorkout(current); backToList(); } catch { $('det-meta').textContent = 'Delete failed. Try again.'; }
}));
function askReset() {
  ask('Clear today\u2019s ticks and logged weights for this workout?', 'Start over', () => { if (resetSession()) drawDetail(); });
}
