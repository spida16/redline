import { $, esc, ICON_NEXT, show, fmtDate } from './ui.js';
import { workouts, people, person, personName, mine, exCount, viewOnly } from './store.js';
import { openDetail, setCurrent } from './detail.js';
import { openBuilder } from './builder.js';
import { resetAdd } from './import.js';

/* ---------- workouts list ---------- */
function sizeText(w) {
  if (w.days) { const n = exCount(w); return w.days.length > 1 ? w.days.length + ' days' : n + (n === 1 ? ' exercise' : ' exercises'); }
  const n = (w.sheets || []).length; return n + (n === 1 ? ' sheet' : ' sheets');
}
export function render() {
  const list = mine(), n = list.length;
  $('w-for').textContent = person === 'me' && !people.some(p => p.id !== 'me') ? '' : (person === 'me' ? 'Your workouts' : personName(person) + '\u2019s workouts');
  $('w-count').textContent = n ? n + (n === 1 ? ' plan uploaded' : ' plans uploaded') : 'Your uploaded plans';
  if (!n) {
    $('w-list').innerHTML = '<div class="empty corner"><strong>No workouts yet</strong>' + (viewOnly() ? '' : 'Tap the red + to build one or import it from Excel.') + '</div>';
    return;
  }
  $('w-list').innerHTML = list.map(w => {
    return `<button class="row corner" data-id="${esc(w.id)}"><span class="t"><strong>${esc(w.name)}</strong><small>${esc(sizeText(w))} · added ${esc(fmtDate(w.addedAt))}</small></span>${ICON_NEXT}</button>`;
  }).join('');
}
$('w-list').addEventListener('click', e => {
  const r = e.target.closest('.row'); if (!r) return;
  const w = workouts.find(x => x.id === r.dataset.id); if (w) openDetail(w);
});

/* the red + asks: build in the app, or import from Excel */
$('add-btn').addEventListener('click', () => $('addmenu').classList.remove('hidden'));
$('addmenu').addEventListener('click', e => {
  const b = e.target.closest('button');
  if (e.target === $('addmenu') || b?.id === 'am-close') return $('addmenu').classList.add('hidden');
  if (!b) return;
  $('addmenu').classList.add('hidden');
  setCurrent(null);
  if (b.id === 'am-build') openBuilder(null);
  if (b.id === 'am-import') { resetAdd(); show('add'); }
});
