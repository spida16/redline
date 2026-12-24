import * as remote from './remote.js';
import { readLocal, writeLocal, viewOnly } from './store.js';

/* ---------- today's session: which sets are done, plus weight/reps per set ---------- */
let session = null, saveT = null, saving = false, again = false;
const today = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
export const nSets = e => { const m = String(e.sets || '').match(/\d+/); return Math.max(1, Math.min(20, m ? +m[0] : 1)); };
export const logOf = (k, n) => { const a = session?.log[k] || []; return Array.from({ length: n }, (_, i) => a[i] || { d: false, kg: '', r: '' }); };
export function setLog(k, n, i, patch) {
  if (!session || viewOnly()) return;
  const a = logOf(k, n); a[i] = { ...a[i], ...patch }; session.log[k] = a; queueSave();
}
export async function loadSession(w) {
  const person = w.person || 'me', date = today();
  const id = (person === 'me' ? '' : person + '_') + w.id + '_' + date;
  const s = { id, person, workoutId: w.id, date, log: readLocal('s.' + id, {}) };
  session = s;
  if (!remote.user) return;
  try {
    const log = await remote.loadSession(s);
    // sets ticked here that are still waiting to be sent are newer than the server's copy
    if (log && !unsent()[id]) { s.log = log; writeLocal('s.' + id, log); }
  } catch {}
}

/* Sets are written to this device at once and sent right after.
   Without signal they wait in the "unsent" list until sendSets() gets through. */
const unsent = () => readLocal('unsent', {});
function queueSave() {
  const { id, person, workoutId, date, log } = session;
  writeLocal('s.' + id, log);
  if (!remote.user) return;
  writeLocal('unsent', { ...unsent(), [id]: { person, workoutId, date } });
  clearTimeout(saveT); saveT = setTimeout(sendSets, 500);
}
export async function sendSets() {
  if (!remote.user) return;
  if (saving) { again = true; return; }
  saving = true;
  for (const [id, s] of Object.entries(unsent())) {
    const log = readLocal('s.' + id, {});
    try { await remote.saveSession(s, log); }
    catch (err) { if (err.code !== '42501') continue; } // 42501: no longer allowed for this person, stop trying
    if (JSON.stringify(readLocal('s.' + id, {})) === JSON.stringify(log)) { const u = unsent(); delete u[id]; writeLocal('unsent', u); }
  }
  saving = false; if (again) { again = false; await sendSets(); }
}
export const allSent = () => !Object.keys(unsent()).length;
export function clearSession() { session = null; }
export function resetSession() {
  if (!session || viewOnly()) return false;
  session.log = {}; queueSave(); return true;
}
addEventListener('pagehide', () => { if (saveT) { clearTimeout(saveT); sendSets(); } });
addEventListener('online', sendSets);
