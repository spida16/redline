// Accounts and shared data in Supabase. The only file that talks to the server.
// The rest of the app calls the signed-in person "me" and other people by their id.
import { SUPABASE_URL, SUPABASE_KEY } from './config.js';

export const configured = !!(SUPABASE_URL && SUPABASE_KEY);
const client = configured && window.supabase ? window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY) : null;
export const loaded = !!client;

export let user = null; // {id, email}
const LAST = 'gymapp.user';
const ownerOf = person => !person || person === 'me' ? user.id : person;
const personOf = owner => owner === user.id ? 'me' : owner;
async function ok(request) {
  const { data, error } = await request;
  if (error) throw error;
  return data;
}

/* ---------- account ---------- */
export async function currentUser() {
  const { data, error } = await client.auth.getSession();
  if (data.session) {
    user = { id: data.session.user.id, email: data.session.user.email };
    localStorage.setItem(LAST, JSON.stringify(user));
  } else if (error?.name === 'AuthRetryableFetchError') {
    user = JSON.parse(localStorage.getItem(LAST) || 'null'); // no signal: carry on with this phone's copy
  }
  return user;
}
export const signIn = (email, password) => ok(client.auth.signInWithPassword({ email, password }));
export const signUp = (name, email, password) => ok(client.auth.signUp({ email, password, options: { data: { name } } }));
export async function signOut() {
  await client.auth.signOut({ scope: 'local' });
  localStorage.removeItem(LAST);
}

/* ---------- people ---------- */
export async function loadPeople() {
  const [admin, profiles, links] = await Promise.all([
    ok(client.rpc('am_i_admin')),
    ok(client.from('profiles').select('id,name').order('name')),
    ok(client.from('coaches').select('owner,coach'))
  ]);
  const name = id => profiles.find(p => p.id === id)?.name || 'Someone';
  const athletes = links.filter(l => l.coach === user.id).map(l => l.owner);
  const others = admin ? profiles.filter(p => p.id !== user.id && !athletes.includes(p.id)) : [];
  return {
    people: [{ id: 'me', name: name(user.id) }, ...athletes.map(id => ({ id, name: name(id) })), ...others.map(p => ({ ...p, viewOnly: true }))],
    coaches: links.filter(l => l.owner === user.id).map(l => ({ id: l.coach, name: name(l.coach) }))
  };
}
export const renameMe = name => ok(client.from('profiles').update({ name }).eq('id', user.id));
export const inviteCode = () => ok(client.rpc('my_invite_code'));
export const inviteName = code => ok(client.rpc('invite_name', { code }));
export const acceptInvite = code => ok(client.rpc('accept_invite', { code }));
export const removeCoach = id => ok(client.from('coaches').delete().eq('owner', user.id).eq('coach', id));

/* ---------- workouts ---------- */
export async function loadWorkouts(people) {
  const rows = await ok(client.from('workouts').select('*').in('owner', people.map(ownerOf)).order('added_at', { ascending: false }));
  return rows.map(r => ({ id: r.id, person: personOf(r.owner), name: r.name, fileName: r.file_name, addedAt: r.added_at,
    desc: r.description, days: r.days, planNotes: r.plan_notes, sheets: r.sheets }));
}
export const saveWorkout = w => ok(client.from('workouts').upsert({ owner: ownerOf(w.person), id: w.id, name: w.name, file_name: w.fileName || '',
  added_at: w.addedAt, description: w.desc || '', days: w.days || null, plan_notes: w.planNotes || [], sheets: w.days ? [] : w.sheets || [] }));
export const deleteWorkout = w => ok(client.from('workouts').delete().eq('owner', ownerOf(w.person)).eq('id', w.id));

/* ---------- logged sets, one row per workout and day ---------- */
export async function loadSession(s) {
  const row = await ok(client.from('sessions').select('log').eq('owner', ownerOf(s.person)).eq('workout_id', s.workoutId).eq('date', s.date).maybeSingle());
  return row && row.log;
}
export const saveSession = (s, log) => ok(client.from('sessions').upsert({ owner: ownerOf(s.person), workout_id: s.workoutId, date: s.date, log, updated_at: new Date().toISOString() }));
