import { $, esc, show, backToList } from './ui.js';
import { person, saveWorkout, readLocal, writeLocal, removeLocal } from './store.js';
import { current, setCurrent, openDetail } from './detail.js';

/* ---------- workout builder: create or edit a workout in the app ---------- */
const DEFAULT_SECS = ['Warm-up', 'Mobility & activation', 'Block A', 'Block B', 'Block C', 'Finisher', 'Cool-down & stretch'];
const BKEY = 'builder.v1';
let B = null; // {editId, addedAt, name, sections:[{name, items:[{name,sets,reps,load,cue,open}]}], notes}
const blankEx = () => ({ name: '', sets: '', reps: '', load: '', cue: '' });
const newBuild = () => ({ editId: null, name: '', notes: '', sections: DEFAULT_SECS.map(n => ({ name: n, items: [blankEx()] })) });
const keepDraft = () => writeLocal(BKEY, B);
const dropDraft = () => removeLocal(BKEY);
function codesFor(sections) {
  // "Block A" style sections number their exercises A1, A2...; others get no code
  return sections.map(s => { const m = s.name.match(/^\s*(block|blok)\s+([a-z])\b/i); return m ? m[2].toUpperCase() : ''; });
}
export function openBuilder(w) {
  if (w) {
    const d = w.days[0];
    B = { editId: w.id, person: w.person || 'me', addedAt: w.addedAt, fileName: w.fileName || '', name: w.name, notes: d.notes.join('\n'),
      sections: d.sections.map(s => ({ name: s.name, items: s.items.map(e => ({ name: e.name, sets: e.sets, reps: e.reps, load: e.load, cue: e.cue })) })) };
  } else {
    const saved = readLocal(BKEY, null);
    B = saved && !saved.editId ? saved : newBuild();
  }
  $('b-title').textContent = B.editId ? 'Edit workout' : 'New workout';
  $('b-msg').textContent = '';
  drawBuilder(); show('build');
}
const X_ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>';
const UP_ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M6 15l6-6 6 6"/></svg>';
const DN_ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M6 9l6 6 6-6"/></svg>';
function drawBuilder() {
  $('b-name').value = B.name; $('b-notes').value = B.notes;
  const codes = codesFor(B.sections);
  $('b-secs').innerHTML = B.sections.map((s, si) => `
    <div class="bsec corner" data-s="${si}">
      <div class="bsechead">
        <input type="text" id="bs-${si}" data-f="sname" value="${esc(s.name)}" placeholder="Part name, e.g. Warm-up" aria-label="Part name">
        <button class="icon sm" data-a="sup" aria-label="Move part up"${si ? '' : ' disabled'}>${UP_ICON}</button>
        <button class="icon sm" data-a="sdel" aria-label="Remove part">${X_ICON}</button>
      </div>
      ${s.items.map((e, ei) => `
      <div class="bex" data-e="${ei}">
        <div class="bexhead">
          ${codes[si] ? `<span class="code">${codes[si]}${ei + 1}</span>` : ''}
          <input type="text" id="be-${si}-${ei}-name" data-f="name" value="${esc(e.name)}" placeholder="Exercise" aria-label="Exercise name">
          <button class="icon sm" data-a="eup" aria-label="Move exercise up"${ei ? '' : ' disabled'}>${UP_ICON}</button>
          <button class="icon sm" data-a="edel" aria-label="Remove exercise">${X_ICON}</button>
        </div>
        <div class="bgrid">
          <label>Sets<input type="text" inputmode="numeric" id="be-${si}-${ei}-sets" data-f="sets" value="${esc(e.sets)}" placeholder="3"></label>
          <label>Reps<input type="text" id="be-${si}-${ei}-reps" data-f="reps" value="${esc(e.reps)}" placeholder="10"></label>
          <label>Load<input type="text" id="be-${si}-${ei}-load" data-f="load" value="${esc(e.load)}" placeholder="60 kg"></label>
        </div>
        <details class="bcue"${e.cue ? ' open' : ''}><summary>${DN_ICON}Coaching point</summary>
          <textarea id="be-${si}-${ei}-cue" data-f="cue" rows="2" placeholder="e.g. Fast elbows, explode up">${esc(e.cue)}</textarea></details>
      </div>`).join('')}
      <button class="btn ghost addex" data-a="eadd">+ Add exercise</button>
    </div>`).join('');
}
$('b-secs').addEventListener('input', e => {
  const f = e.target.dataset.f; if (!f) return;
  const si = +e.target.closest('.bsec').dataset.s, v = e.target.value;
  if (f === 'sname') {
    B.sections[si].name = v;
    // refresh the A1/B1 codes of this part without redrawing the field being typed in
    const c = codesFor([B.sections[si]])[0];
    e.target.closest('.bsec').querySelectorAll('.bex').forEach((x, i) => {
      let tag = x.querySelector('.code');
      if (c) { if (!tag) { tag = document.createElement('span'); tag.className = 'code'; x.querySelector('.bexhead').prepend(tag); } tag.textContent = c + (i + 1); }
      else tag?.remove();
    });
  } else B.sections[si].items[+e.target.closest('.bex').dataset.e][f] = v;
  keepDraft();
});
$('b-secs').addEventListener('click', e => {
  const b = e.target.closest('[data-a]'); if (!b) return;
  const si = +b.closest('.bsec').dataset.s, S = B.sections, ei = +b.closest('.bex')?.dataset.e;
  const a = b.dataset.a;
  if (a === 'eadd') S[si].items.push(blankEx());
  if (a === 'edel') S[si].items.splice(ei, 1);
  if (a === 'eup' && ei > 0) [S[si].items[ei - 1], S[si].items[ei]] = [S[si].items[ei], S[si].items[ei - 1]];
  if (a === 'sdel') S.splice(si, 1);
  if (a === 'sup' && si > 0) [S[si - 1], S[si]] = [S[si], S[si - 1]];
  keepDraft(); drawBuilder();
  if (a === 'eadd') $(`be-${si}-${S[si].items.length - 1}-name`)?.focus();
});
$('b-name').addEventListener('input', e => { B.name = e.target.value; keepDraft(); });
$('b-notes').addEventListener('input', e => { B.notes = e.target.value; keepDraft(); });
$('b-addsec').addEventListener('click', () => {
  const used = new Set(B.sections.map(s => s.name.trim().toLowerCase()));
  let L = 'A'; while (used.has('block ' + L.toLowerCase()) && L < 'Z') L = String.fromCharCode(L.charCodeAt(0) + 1);
  B.sections.push({ name: 'Block ' + L, items: [blankEx()] }); keepDraft(); drawBuilder();
  $('bs-' + (B.sections.length - 1))?.select();
});
const leaveBuilder = () => { B = null; if (current && $('v-detail').dataset.from === 'edit') { openDetail(current); } else backToList(); };
$('b-back').addEventListener('click', leaveBuilder);
$('b-cancel').addEventListener('click', () => { if (!B.editId) dropDraft(); leaveBuilder(); });
$('b-save').addEventListener('click', async () => {
  const codes = codesFor(B.sections);
  const sections = B.sections.map((s, si) => ({ name: s.name.trim(), items: s.items.filter(e => e.name.trim()).map((e, i) => ({
    code: codes[si] ? codes[si] + (i + 1) : '', name: e.name.trim(), sets: e.sets.trim(), reps: e.reps.trim(), load: e.load.trim(), cue: e.cue.trim() })) }))
    .filter(s => s.items.length);
  if (!sections.length) { $('b-msg').textContent = 'Add at least one exercise with a name.'; return; }
  const name = B.name.trim() || 'Workout ' + new Date().toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
  const w = { id: B.editId || 'w' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), person: B.person || person, name, fileName: B.fileName || '',
    addedAt: B.addedAt || Date.now(), days: [{ name: 'Workout', title: '', sections, notes: B.notes.split('\n').map(t => t.replace(/^[•\-*]\s*/, '').trim()).filter(Boolean) }], sheets: [] };
  $('b-save').disabled = true; $('b-msg').textContent = '';
  try {
    await saveWorkout(w);
    if (!B.editId) dropDraft();
    B = null; setCurrent(w); $('v-detail').dataset.from = ''; openDetail(w);
  } catch { $('b-msg').textContent = 'Saving failed. Try again.'; }
  $('b-save').disabled = false;
});

$('det-edit').addEventListener('click', () => { if (current?.days?.length === 1) { $('v-detail').dataset.from = 'edit'; openBuilder(current); } });
