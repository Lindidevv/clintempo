import { mountLanguage, translate as t } from './i18n.mjs';
import { clinicRequest } from './clinic-client.mjs';

const form = document.querySelector('#account-form');
const title = document.querySelector('#account-form-title');
const submit = document.querySelector('#account-submit');
const error = document.querySelector('#account-error');
const notice = document.querySelector('#account-notice');
const links = document.querySelectorAll('[data-account-mode]');
const hash = new URLSearchParams(location.hash.slice(1));
const verification = hash.get('verify');
const reset = hash.get('reset');
const routes = {
  login: ['Hyr në klinikë', 'Hyr'],
  register: ['Krijo klinikën tënde', 'Krijo llogari'],
  recover: ['Ndihmë me hyrjen', 'Dërgo lidhjen'],
  resend: ['Kërko lidhje të re verifikimi', 'Dërgo lidhjen e verifikimit'],
  reset: ['Zgjidh fjalëkalimin e ri', 'Ruaj fjalëkalimin'],
  verify: ['Verifiko emailin', 'Konfirmo emailin'],
  inbox: ['Kontrollo emailin', ''],
};
const actions = {
  login: ['register', 'recover', 'resend'],
  register: ['login', 'resend'],
  recover: ['login', 'resend'],
  resend: ['login', 'register'],
  reset: ['login', 'recover'],
  verify: ['login', 'resend'],
  inbox: ['resend', 'login'],
};
const mailNotice = {
  verify: 'Kontrollo emailin te {email} për lidhjen e verifikimit nga ClinTempo. Shiko edhe te Spam ose Junk.',
  resend: 'Nëse një llogari te {email} pret verifikim, do të marrësh një lidhje të re. Shiko edhe te Spam ose Junk.',
  recover: 'Nëse një llogari përdor adresën {email}, do të marrësh një lidhje nga ClinTempo. Shiko edhe te Spam ose Junk.',
};
let mode;
let busy = false;
let email = '';
let noticeKey = '';
let errorMessage = '';

function render() {
  [title.textContent, submit.textContent] = routes[mode].map((label) => t(label));
  form.hidden = mode === 'inbox';
  for (const field of form.querySelectorAll('[data-account-fields]')) {
    const shown = field.dataset.accountFields.split(' ').includes(mode);
    field.hidden = !shown;
    field.querySelector('input').disabled = !shown;
  }
  const password = form.elements.password;
  password.autocomplete = mode === 'login' ? 'current-password' : 'new-password';
  password.minLength = mode === 'login' ? 0 : 15;
  document.querySelector('#password-help').hidden = !['register', 'reset'].includes(mode);
  for (const link of links) link.hidden = !actions[mode].includes(link.dataset.accountMode);
  notice.textContent = t(noticeKey).replace('{email}', () => email || t('adresën që përdore'));
  error.textContent = t(errorMessage);
}

function navigate(next, message = '') {
  mode = next;
  noticeKey = message;
  errorMessage = '';
  history.replaceState(null, '', '/account#' + next);
  if (email) form.elements.email.value = email;
  render();
  (form.hidden ? title : form.querySelector('input:not([disabled])') ?? submit).focus();
}

document.querySelector('.account-actions').addEventListener('click', (event) => {
  const link = event.target.closest('[data-account-mode]');
  if (!link) return;
  event.preventDefault();
  if (busy) return;
  if (!form.elements.email.disabled) email = form.elements.email.value.trim();
  navigate(link.dataset.accountMode);
});

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  if (busy) return;
  busy = true;
  submit.disabled = true;
  form.setAttribute('aria-busy', 'true');
  noticeKey = '';
  errorMessage = '';
  render();
  const action = mode;
  try {
    const body = Object.fromEntries(new FormData(form));
    if (body.email) email = body.email.trim();
    if (action === 'verify') body.token = verification;
    if (action === 'reset') body.token = reset;
    const result = await clinicRequest('/api/' + action, 'POST', body);
    if (action === 'login' || (action === 'register' && !result.verification)) {
      location.replace('/#faqe=paneli');
      return;
    }
    form.reset();
    if (action === 'register' || action === 'resend') {
      const message = action === 'register' ? mailNotice.verify :
        result.delivery ? mailNotice.resend : 'Dërgimi i emailit nuk është konfiguruar në këtë instalim.';
      navigate('inbox', message);
    } else {
      const message = action === 'verify' ? 'Emaili u verifikua. Tani mund të hysh në klinikë.' :
        action === 'reset' ? 'Fjalëkalimi u ndryshua. Hyr me fjalëkalimin e ri.' :
        result.delivery ? mailNotice.recover : 'Dërgimi i emailit nuk është konfiguruar në këtë instalim.';
      navigate('login', message);
    }
  } catch (failure) {
    if (failure.code === 'email_unverified' || (action === 'register' && failure.code === 'email_unavailable')) {
      form.elements.password.value = '';
      navigate('resend');
    }
    errorMessage = failure.sourceMessage ?? failure.message;
    render();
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
  if (mode) render();
}

mountLanguage(updateLanguage);
updateLanguage('sq');
const requestedMode = location.hash.slice(1);
mode = verification ? 'verify' : reset ? 'reset' :
  ['register', 'recover', 'resend', 'inbox'].includes(requestedMode) ? requestedMode : 'login';
if (mode === 'inbox') noticeKey = mailNotice.verify;
render();
