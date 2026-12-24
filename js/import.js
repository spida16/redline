import { $, esc, show, backToList } from './ui.js';
import { cleanRows, parsePlan } from './plan-parser.js';
import { person, saveWorkout, exCount } from './store.js';
import { dayHTML, tableHTML } from './detail.js';

let draft = null; // parsed file waiting to be saved

/* ---------- add workout ---------- */
export function resetAdd() {
  draft = null; $('w-name').value = ''; $('w-file').value = '';
  $('preview').innerHTML = ''; $('add-msg').textContent = '';
  $('drop-title').textContent = 'Choose an Excel file';
  $('drop-sub').textContent = '.xlsx, .xls or .csv. Each sheet becomes a day.';
  $('add-save').disabled = true;
}
$('add-back').addEventListener('click', backToList);
$('add-cancel').addEventListener('click', backToList);

async function readFile(file) {
  $('add-msg').textContent = '';
  if (!window.XLSX) { $('add-msg').textContent = 'The Excel reader did not load. Check your connection and try again.'; return; }
  try {
    const buf = await file.arrayBuffer();
    const wb = XLSX.read(buf, { type: 'array', cellDates: true });
    const sheets = wb.SheetNames.map(name => ({ name, rows: cleanRows(XLSX.utils.sheet_to_json(wb.Sheets[name], { header: 1, raw: false, defval: '' })) }))
      .filter(s => s.rows.length);
    if (!sheets.length) { $('add-msg').textContent = 'That file looks empty.'; return; }
    const size = JSON.stringify(sheets).length;
    if (size > 800000) { $('add-msg').textContent = 'That file is too big to save. Try one with fewer sheets.'; return; }
    const plan = parsePlan(sheets), days = plan?.days || [];
    draft = plan ? { fileName: file.name, days, planNotes: plan.planNotes, desc: plan.desc } : { fileName: file.name, sheets };
    if (!$('w-name').value.trim()) $('w-name').value = plan?.title || file.name.replace(/\.[^.]+$/, '');
    $('drop-title').textContent = file.name;
    if (plan) {
      const n = exCount(draft);
      $('drop-sub').textContent = (days.length > 1 ? days.length + ' days, ' : '') + n + ' exercises found. Tap to pick another file.';
      const d = days.find(x => x.sections.length), s0 = d.sections[0];
      $('preview').innerHTML = '<label>Preview' + (days.length > 1 ? ': ' + esc(d.name) : '') + '</label>' + dayHTML({ ...d, title: '', info: '', notes: [], sections: [{ ...s0, items: s0.items.slice(0, 3) }] }, '', 0, true);
    } else {
      $('drop-sub').textContent = 'No exercise column found, so it will be saved as plain tables.';
      $('preview').innerHTML = '<label>Preview: ' + esc(sheets[0].name) + '</label>' + tableHTML(sheets[0].rows.slice(0, 8));
    }
    $('add-save').disabled = false;
  } catch (err) {
    $('add-msg').textContent = 'Could not read that file. Is it an Excel or CSV file?';
  }
}
$('w-file').addEventListener('change', e => { const f = e.target.files[0]; if (f) readFile(f); });
const drop = $('drop');
drop.addEventListener('dragover', e => { e.preventDefault(); drop.classList.add('over'); });
drop.addEventListener('dragleave', () => drop.classList.remove('over'));
drop.addEventListener('drop', e => { e.preventDefault(); drop.classList.remove('over'); const f = e.dataTransfer.files[0]; if (f) readFile(f); });

$('add-save').addEventListener('click', async () => {
  if (!draft) return;
  const name = $('w-name').value.trim() || draft.fileName;
  const w = { id: 'w' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), name, fileName: draft.fileName, person, addedAt: Date.now(), days: draft.days || null, planNotes: draft.planNotes || [], desc: draft.desc || '', sheets: draft.sheets || [] };
  $('add-save').disabled = true; $('add-msg').textContent = '';
  try { await saveWorkout(w); resetAdd(); show('workouts'); }
  catch { $('add-msg').textContent = 'Saving failed. Try again.'; $('add-save').disabled = false; }
});
