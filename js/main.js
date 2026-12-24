import { $, show } from './ui.js';
import { configured, loaded, currentUser } from './remote.js';
import { start, refresh, person, personName, viewOnly } from './store.js';
import { sendSets } from './session.js';
import { render } from './workouts.js';
import { drawWho, checkInvite } from './people.js';
import { openAuth } from './auth.js';

/* ---------- routing ---------- */
let ready = false; // false until we know who is using the app
function route() {
  if (!ready) return;
  const h = location.hash.slice(1);
  if (h === 'workouts' || h === 'notes' || h === 'meals') show(h);
  else show('home');
}
const go = h => { if (location.hash.slice(1) === h) route(); else location.hash = h; };
addEventListener('hashchange', route);
document.querySelectorAll('[data-go]').forEach(b => b.addEventListener('click', () => go(b.dataset.go)));
document.querySelectorAll('.back').forEach(b => b.addEventListener('click', () => { history.replaceState(null, '', location.pathname + location.search); route(); }));

/* ---------- start ---------- */
async function open() {
  if (configured && !(loaded && await currentUser())) {
    return openAuth(new URLSearchParams(location.search).has('coach'));
  }
  ready = true; route();
  await start({
    status: text => { $('store-note').textContent = text; },
    change() {
      $('who-name').textContent = personName(person);
      document.body.classList.toggle('viewonly', viewOnly());
      if (!$('whomenu').classList.contains('hidden')) drawWho();
      render();
    }
  });
  if (!configured) return;
  sendSets(); checkInvite();
  // coming back to the app: pick up what changed on other devices
  document.addEventListener('visibilitychange', () => { if (!document.hidden) { sendSets(); refresh(); } });
}
open();
