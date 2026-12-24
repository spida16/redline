// Sign in and create account.
import { $, show } from './ui.js';
import { loaded, signIn, signUp } from './remote.js';

let creating = false;
function draw() {
  $('au-sub').textContent = creating ? 'Create an account to keep your plans on every device.' : 'Sign in to see your workouts.';
  $('au-namebox').classList.toggle('hidden', !creating);
  $('au-privacy').classList.toggle('hidden', !creating);
  $('au-name').required = creating;
  $('au-pass').autocomplete = creating ? 'new-password' : 'current-password';
  $('au-pass').minLength = creating ? 8 : 0;
  $('au-pass').placeholder = creating ? 'At least 8 characters' : '';
  $('au-go').textContent = creating ? 'Create account' : 'Sign in';
  $('au-switch').textContent = creating ? 'I already have an account' : 'Create an account';
  $('au-msg').textContent = loaded ? '' : 'The app did not load fully. Check your connection and reload the page.';
}
export function openAuth(create) { creating = create; draw(); show('auth'); }
$('au-switch').addEventListener('click', () => { creating = !creating; draw(); });
$('au-form').addEventListener('submit', async e => {
  e.preventDefault();
  if (!loaded) return;
  const email = $('au-email').value.trim(), pass = $('au-pass').value;
  $('au-go').disabled = true; $('au-msg').textContent = '';
  try {
    const data = creating ? await signUp($('au-name').value.trim(), email, pass) : await signIn(email, pass);
    if (data.session) return location.reload();
    creating = false; draw();
    $('au-msg').textContent = 'Almost there. Open the link we sent to your e-mail, then sign in.';
  } catch (err) {
    $('au-msg').textContent = err.name === 'AuthRetryableFetchError' ? 'No connection. Try again.' : err.message;
  }
  $('au-go').disabled = false;
});
