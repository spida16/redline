// Workouts and people. Signed in: loaded from Supabase, with a copy kept on this device.
// Without Supabase: this browser only.
import * as remote from './remote.js';

export let workouts = []; // {id,name,fileName,addedAt,person,days,desc,planNotes,sheets}
export let people = [];   // {id,name,viewOnly}; "me" is the person using this device
export let coaches = [];  // who may add workouts for me
export let person = 'me'; // whose workouts are on screen

/* ---------- this device: every account has its own copy ---------- */
const key = k => 'gymapp.' + (remote.user ? remote.user.id + '.' : '') + k;
export const readLocal = (k, empty) => { try { return JSON.parse(localStorage.getItem(key(k))) ?? empty; } catch { return empty; } };
export const writeLocal = (k, v) => { try { localStorage.setItem(key(k), JSON.stringify(v)); } catch {} };
export const removeLocal = k => { try { localStorage.removeItem(key(k)); } catch {} };
export function forgetDevice() {
  Object.keys(localStorage).filter(k => k.startsWith(key(''))).forEach(k => localStorage.removeItem(k));
}

/* ---------- people ---------- */
export const personName = id => people.find(p => p.id === id)?.name || (id === 'me' ? 'Me' : 'Someone');
export const allPeople = () => [{ id: 'me', name: personName('me') }, ...people.filter(p => p.id !== 'me')];
export const mine = () => workouts.filter(w => (w.person || 'me') === person);
export const viewOnly = () => !!people.find(p => p.id === person)?.viewOnly; // an admin looking at someone they do not coach
export async function selectPerson(id) {
  person = id; writeLocal('person', id); on.change();
  if (viewOnly()) await refresh(); // their workouts are loaded only when opened
}
export async function addPerson(name) { // only without accounts; with accounts people join by invitation
  const id = 'p' + Date.now().toString(36);
  people.push({ id, name }); writeLocal('people.v1', people);
  return id;
}
export async function renameMe(name) {
  if (remote.user) await remote.renameMe(name);
  people = [{ id: 'me', name }, ...people.filter(p => p.id !== 'me')]; writeLocal('people.v1', people);
}
export async function removeCoach(id) {
  await remote.removeCoach(id);
  coaches = coaches.filter(c => c.id !== id);
}

/* ---------- loading ----------
   on.change() runs when data changes, on.status(text) says where data is saved. */
let on = { change() {}, status() {} };
export async function start(handlers) {
  on = handlers;
  workouts = readLocal('workouts.v1', []); people = readLocal('people.v1', []); person = readLocal('person', 'me');
  if (!allPeople().some(p => p.id === person)) person = 'me';
  on.change();
  if (remote.user) await refresh(); else on.status('Saved on this device only.');
}
let changes = 0; // a save during loading makes the loaded list out of date
export async function refresh() {
  if (!remote.user) return;
  const before = changes;
  try {
    const who = await remote.loadPeople();
    if (!who.people.some(p => p.id === person)) person = 'me';
    const shown = person;
    const list = await remote.loadWorkouts(who.people.filter(p => !p.viewOnly || p.id === shown).map(p => p.id));
    if (before !== changes || shown !== person) return;
    people = who.people; coaches = who.coaches; workouts = list;
    writeLocal('people.v1', people); writeLocal('workouts.v1', workouts);
    on.status(''); on.change();
  } catch { on.status('Could not reach your saved workouts, showing this device\u2019s copy.'); }
}

/* ---------- workouts ---------- */
const same = (a, b) => a.id === b.id && (a.person || 'me') === (b.person || 'me');
function changed() { changes++; writeLocal('workouts.v1', workouts); on.change(); }
export async function saveWorkout(w) {
  if (remote.user) await remote.saveWorkout(w);
  const i = workouts.findIndex(x => same(x, w));
  if (i >= 0) workouts[i] = w; else workouts.unshift(w);
  changed();
}
export async function deleteWorkout(w) {
  if (remote.user) await remote.deleteWorkout(w);
  workouts = workouts.filter(x => !same(x, w));
  changed();
}

export const exCount = w => (w.days || []).reduce((n, d) => n + d.sections.reduce((m, s) => m + s.items.length, 0), 0);
