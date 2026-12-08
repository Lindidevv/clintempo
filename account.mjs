
import { mountLanguage, translate as t } from './i18n.mjs';
import { clinicRequest } from './clinic-client.mjs';

const form = document.querySelector('#account-form');
const title = document.querySelector('#account-form-title');
const submit = document.querySelector('#account-submit');
const error = document.querySelector('#account-error');
const notice = document.querySelector('#account-notice');
const hash = new URLSearchParams(location.hash.slice(1));
const verification = hash.get('verify');
const reset = hash.get('reset');
const routes = {
  login: ['Hyr në klinikë', 'Hyr'],
  register: ['Krijo klinikën tënde', 'Krijo llogari'],
  recover: ['Ndihmë me hyrjen', 'Dërgo lidhjen'],
  reset: ['Zgjidh fjalëkalimin e ri', 'Ruaj fjalëkalimin'],
  verify: ['Verifiko emailin', 'Konfirmo emailin'],
};
let mode;
let busy = false;

function show(next) {
  mode = next;
  [title.textContent, submit.textContent] = routes[next].map((label) => t(label));
  for (const field of form.querySelectorAll('[data-account-fields]')) {
    const shown = field.dataset.accountFields.split(' ').includes(next);
    field.hidden = !shown;
    field.querySelector('input').disabled = !shown;
  }
  const password = form.elements.password;
  password.autocomplete = next === 'login' ? 'current-password' : 'new-password';
  password.minLength = next === 'login' ? 0 : 15;
  document.querySelector('#password-help').hidden = !['register', 'reset'].includes(next);
  for (const link of document.querySelectorAll('[data-account-mode]')) {
    link.hidden = next === 'login' ? link.dataset.accountMode === 'login' : link.dataset.accountMode !== 'login';
  }
  notice.textContent = '';
  error.textContent = '';
}

document.querySelector('.account-actions').addEventListener('click', (event) => {
  const link = event.target.closest('[data-account-mode]');
  if (!link) return;
  event.preventDefault();
  if (busy) return;
  history.replaceState(null, '', '/account#' + link.dataset.accountMode);
  show(link.dataset.accountMode);
  form.querySelector('input:not([disabled])')?.focus();
});

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  if (busy) return;
  busy = true;
  submit.disabled = true;
  form.setAttribute('aria-busy', 'true');
  error.textContent = '';
  notice.textContent = '';
  try {
    const body = Object.fromEntries(new FormData(form));
    if (mode === 'verify') body.token = verification;
    if (mode === 'reset') body.token = reset;
    const result = await clinicRequest('/api/' + mode, 'POST', body);
    if (mode === 'login' || (mode === 'register' && !result.verification)) {
      location.replace('/#faqe=paneli');
      return;
    }
    const message = mode === 'register' ? 'Kontrollo emailin për të verifikuar adresën.' : mode === 'verify' ?
      'Emaili u verifikua. Tani mund të hysh në klinikë.' : mode === 'reset' ?
      'Fjalëkalimi u ndryshua. Hyr me fjalëkalimin e ri.' : result.delivery ?
      'Nëse adresa ka një llogari, do të marrësh një lidhje me email.' : 'Dërgimi i emailit nuk është konfiguruar në këtë instalim.';
    form.reset();
    history.replaceState(null, '', '/account#login');
    show('login');
    notice.textContent = t(message);
  } catch (failure) {
    error.textContent = t(failure.message);
  } finally {
    busy = false;
    submit.disabled = false;
    form.removeAttribute('aria-busy');
  }
});
function updateLanguage(previous) {
  const specialty = form.elements.specialty;
  const original = t('Otorinolaringologji', previous);
  const localized = t('Otorinolaringologji');
  const useDefault = specialty.value === original;
  specialty.defaultValue = localized;
  if (useDefault) specialty.value = localized;
  if (mode) show(mode);
}

mountLanguage(updateLanguage);
updateLanguage('sq');
show(verification ? 'verify' : reset ? 'reset' : location.hash === '#register' ? 'register' : location.hash === '#recover' ? 'recover' : 'login');


form.hidden = false;
