// Small helpers shared by all screens.
export const $ = id => document.getElementById(id);
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export const ICON_NEXT = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M9 5l7 7-7 7"/></svg>';
export function show(view) {
  document.querySelectorAll('.view').forEach(v => v.classList.toggle('hidden', v.id !== 'v-' + view));
  window.scrollTo(0, 0);
}
export const backToList = () => show('workouts');
export const fmtDate = t => t ? new Date(t).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }) : '';

/* in-page confirm dialog */
let onYes = null;
export function ask(text, yes, fn) { $('dlg-text').textContent = text; $('dlg-yes').textContent = yes; onYes = fn; $('dlg').classList.remove('hidden'); $('dlg-yes').focus(); }
$('dlg-no').addEventListener('click', () => $('dlg').classList.add('hidden'));
$('dlg-yes').addEventListener('click', () => { $('dlg').classList.add('hidden'); onYes?.(); });
