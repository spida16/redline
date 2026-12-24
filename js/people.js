// The "Who's training?" sheet: switching people, invitations and the account.
import { $, esc, show, ask } from './ui.js';
import { user, inviteCode, inviteName, acceptInvite, signOut } from './remote.js';
import { workouts, person, personName, allPeople, selectPerson, addPerson, renameMe, coaches, removeCoach, refresh, forgetDevice } from './store.js';
import { sendSets, allSent } from './session.js';
import { render } from './workouts.js';

function setPerson(id) {
  selectPerson(id);
  $('who-name').textContent = personName(id);
  if (!$('v-detail').classList.contains('hidden') || !$('v-plan').classList.contains('hidden')) show('workouts');
}
const count = id => { const n = workouts.filter(w => (w.person || 'me') === id).length; return n + (n === 1 ? ' workout' : ' workouts'); };
export function drawWho() {
  $('who-list').innerHTML = allPeople().map(p => `<button class="opt${p.id === person ? ' on' : ''}" data-id="${esc(p.id)}"><strong>${esc(p.name)}</strong><span>${p.viewOnly ? 'View only' : count(p.id)}</span></button>`).join('');
  $('who-local').classList.toggle('hidden', !!user);
  $('who-account').classList.toggle('hidden', !user);
  if (user) {
    $('acc-email').textContent = user.email;
    $('coach-box').classList.toggle('hidden', !coaches.length);
    $('coach-list').innerHTML = coaches.map(c => `<div class="account"><span>${esc(c.name)}</span><button class="btn ghost" data-id="${esc(c.id)}">Remove</button></div>`).join('');
  }
}
async function openWho() {
  $('who-new').value = ''; $('who-msg').textContent = '';
  $('who-me').value = personName('me') === 'Me' ? '' : personName('me');
  drawWho(); $('whomenu').classList.remove('hidden');
  if (user && !$('inv-link').value) {
    try { $('inv-link').value = location.origin + location.pathname + '?coach=' + await inviteCode(); }
    catch { $('who-msg').textContent = 'Could not load your invite link. Check your connection.'; }
  }
}
const close = () => $('whomenu').classList.add('hidden');

$('who-btn').addEventListener('click', openWho);
$('who-close').addEventListener('click', close);
$('whomenu').addEventListener('click', e => {
  if (e.target === $('whomenu')) return close();
  const o = e.target.closest('#who-list .opt'); if (!o) return;
  setPerson(o.dataset.id); close();
});
$('who-add').addEventListener('click', async () => {
  const n = $('who-new').value.trim().slice(0, 30); if (!n) return;
  setPerson(await addPerson(n)); close();
});
$('who-me-save').addEventListener('click', async () => {
  const n = $('who-me').value.trim().slice(0, 30) || 'Me';
  try { await renameMe(n); $('who-name').textContent = personName(person); drawWho(); render(); } catch { $('who-msg').textContent = 'Could not save the name.'; }
});

/* ---------- invitations ---------- */
$('inv-send').addEventListener('click', async () => {
  const url = $('inv-link').value; if (!url) return;
  if (navigator.share) { try { await navigator.share({ title: 'RedLine', url }); } catch {} return; }
  try { await navigator.clipboard.writeText(url); $('who-msg').textContent = 'Link copied.'; } catch { $('inv-link').select(); }
});
$('coach-list').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  const c = coaches.find(x => x.id === b.dataset.id); close();
  ask(`${c.name} will no longer see or change your workouts.`, 'Remove', async () => {
    try { await removeCoach(c.id); } catch { await openWho(); $('who-msg').textContent = 'Could not remove. Try again.'; }
  });
});
// opened from someone's invite link: ask before giving them access
export async function checkInvite() {
  const code = new URLSearchParams(location.search).get('coach'); if (!code) return;
  let name;
  try { name = await inviteName(code); } catch { return; } // the link stays, so reloading tries again
  history.replaceState(null, '', location.pathname + location.hash);
  if (!name) return;
  const accept = async () => {
    try { await acceptInvite(code); await refresh(); } catch { ask('That did not work. Check your connection.', 'Try again', accept); }
  };
  ask(`${name} wants to add workouts for you and see your progress. Allow it?`, 'Allow', accept);
}

/* ---------- account ---------- */
const leave = async () => { forgetDevice(); await signOut(); location.reload(); };
$('acc-out').addEventListener('click', async () => {
  await sendSets();
  if (allSent()) return leave();
  close(); ask('Some of your sets are not saved online yet and will be lost.', 'Sign out', leave);
});
