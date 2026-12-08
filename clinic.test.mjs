
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { access, mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { chromium } from 'playwright-core';
import { PGlite } from '@electric-sql/pglite';
import { createClinicServer } from './clinic-server.mjs';
import { webClinicResponse } from './clinic-web.mjs';

const pass = 'fictitious clinic password 2026';
const testAccount = (label) => ({
  name: 'Dr. ' + label,
  specialty: 'ORL',
  clinic: 'Klinika ' + label,
  email: label.toLowerCase() + '@example.test',
  password: pass,
});

async function start(options = {}) {
  const server = createClinicServer(options).listen(0, '127.0.0.1');
  await once(server, 'listening');
  return {
    base: 'http://127.0.0.1:' + server.address().port,
    stop: async () => {
      const closed = once(server, 'close');
      server.close();
      server.closeAllConnections();
      await closed;
    },
  };
}

async function request(base, path, method = 'GET', body, cookie = '', origin = base, clinicId) {
  const response = await fetch(base + path, {
    method, redirect: 'manual',
    headers: {
      ...(cookie ? { cookie } : {}), ...(method === 'GET' ? {} : { origin }),
      ...(clinicId ? { 'x-orl-clinic': clinicId } : {}),
      ...(body === undefined ? {} : { 'content-type': 'application/json' }),
    },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
  return { response, cookie: response.headers.get('set-cookie')?.split(';')[0], data: await response.json() };
}

test('secure account flow verifies email, expires recovery links after use, and invalidates old sessions', async (t) => {
  const mailbox = [];
  const { base, stop } = await start({ deliverEmail: async (message) => mailbox.push(message) });
  t.after(stop);
  const account = testAccount('Verification');
  const created = await request(base, '/api/register', 'POST', account);
  assert.equal(created.response.status, 202);
  assert.equal(created.cookie, undefined);
  assert.equal((await request(base, '/api/login', 'POST', account)).response.status, 403);
  const token = mailbox[0].text.match(/#verify=([\w-]+)/)[1];
  assert.equal((await request(base, '/api/verify', 'POST', { token })).response.status, 200);
  assert.equal((await request(base, '/api/verify', 'POST', { token })).response.status, 400);
  const signedIn = await request(base, '/api/login', 'POST', account);
  assert.equal(signedIn.response.status, 200);
  assert.match(signedIn.response.headers.get('set-cookie'), /HttpOnly; SameSite=Strict/);
  assert.equal((await request(base, '/api/recover', 'POST', { email: account.email })).response.status, 200);
  const reset = mailbox[1].text.match(/#reset=([\w-]+)/)[1];
  const password = 'a different fictitious password';
  assert.equal((await request(base, '/api/reset', 'POST', { token: reset, password })).response.status, 200);
  assert.equal((await request(base, '/api/clinic', 'GET', undefined, signedIn.cookie)).response.status, 401);
  assert.equal((await request(base, '/api/login', 'POST', account)).response.status, 401);
  assert.equal((await request(base, '/api/login', 'POST', { ...account, password })).response.status, 200);
});

test('clinic storage rejects unauthenticated, cross-origin, and stale edits and survives restart encrypted', async (t) => {
  const directory = await mkdtemp(join(tmpdir(), 'orl-clinic-test-'));
  t.after(() => rm(directory, { recursive: true, force: true }));
  const dbPath = join(directory, 'clinic.sqlite');
  const installation = await start({ dbPath });
  const { base } = installation;
  const first = await request(base, '/api/register', 'POST', testAccount('First'));
  const second = await request(base, '/api/register', 'POST', testAccount('Second'));
  assert.equal(first.response.status, 201);
  assert.equal(second.response.status, 201);
  assert.equal((await request(base, '/api/clinic')).response.status, 401);
  const clinicId = (await request(base, '/api/clinic', 'GET', undefined, first.cookie)).data.clinicId;
  const store = { patients: [{ patientId: 'DM-ABCD0123', name: 'Fictionalpatientuniquemarker', birth: '01.02.1980', history: [] }] };
  assert.equal((await request(base, '/api/clinic', 'PUT', { revision: 0, store }, first.cookie, 'https://other.example', clinicId)).response.status, 403);
  const wrongAccount = await request(base, '/api/clinic', 'PUT', { revision: 0, store }, second.cookie, base, clinicId);
  assert.equal(wrongAccount.response.status, 403);
  const [one, two] = await Promise.all([
    request(base, '/api/clinic', 'PUT', { revision: 0, store }, first.cookie, base, clinicId),
    request(base, '/api/clinic', 'PUT', { revision: 0, store }, first.cookie, base, clinicId),
  ]);
  assert.deepEqual([one.response.status, two.response.status].sort(), [200, 409]);
  assert.deepEqual((await request(base, '/api/clinic', 'GET', undefined, second.cookie)).data.store, {});
  assert.equal((await request(base, '/api/profile', 'PUT', { ...testAccount('Profile'), clinicId: 'ignored' }, first.cookie, base, clinicId)).response.status, 200);
  await installation.stop();
  assert.equal((await readFile(dbPath)).includes(Buffer.from('Fictionalpatientuniquemarker')), false);
  const rebooted = await start({ dbPath });
  try {
    const data = (await request(rebooted.base, '/api/clinic', 'GET', undefined, first.cookie)).data;
    assert.deepEqual(data.store, store);
    assert.equal(data.profile.clinic, 'Klinika Profile');
    const signedOut = await request(rebooted.base, '/api/logout', 'POST', {}, first.cookie, rebooted.base, clinicId);
    assert.equal(signedOut.response.status, 200);
    assert.equal((await request(rebooted.base, '/api/clinic', 'GET', undefined, first.cookie)).response.status, 401);
  } finally {
    await rebooted.stop();
  }
});

async function browserBinary() {
  for (const path of [process.env.ORL_CHROME, 'C:/Program Files/Google/Chrome/Application/chrome.exe',
    'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', '/usr/bin/chromium'].filter(Boolean)) {
    try { await access(path); return path; } catch { /* Try the next local browser. */ }
  }
}

test('a doctor creates a clinic, records and closes a visit, then opens the saved report in a new session',
  { timeout: 45000 }, async (t) => {
  const { base, stop } = await start();
  let browser;
  t.after(async () => {
    try { await browser?.close(); } finally { await stop(); }
  });
  browser = await chromium.launch({ executablePath: await browserBinary(), timeout: 20000 });
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 }, reducedMotion: 'reduce' });
  page.setDefaultTimeout(7500);
  const browserErrors = [];
  page.on('pageerror', (error) => browserErrors.push(error.message));
  await page.goto(base);
  const verifyBrand = async () => {
    const logo = page.getByRole('link', { name: 'ClinTempo', exact: true }).getByRole('img', { name: 'ClinTempo' });
    await logo.waitFor();
    await page.waitForFunction(() => document.querySelector('.brand-logo')?.naturalWidth === 440);
    const faviconPath = await page.locator('link[rel="icon"]').getAttribute('href');
    assert.equal(faviconPath, '/brand/clintempo-favicon.png');
    const favicon = await page.request.get(new URL(faviconPath, base).href);
    assert.equal(favicon.status(), 200);
    assert.equal(favicon.headers()['content-type'], 'image/png');
  };
  await verifyBrand();
  await page.getByRole('link', { name: 'Krijo llogari' }).click();
  await page.getByLabel('Emri i plotë').fill('Dr. Shembull');
  await page.getByLabel('Emri i klinikës').fill('Klinika Fiktive');
  await page.getByLabel('Emaili').fill('fiktive@example.test');
  await page.getByLabel('Fjalëkalimi', { exact: true }).fill(pass);
  await page.getByRole('button', { name: 'Krijo llogari' }).click();
  await page.getByRole('heading', { name: 'Klinika Fiktive' }).waitFor();
  await verifyBrand();
  await page.locator('#language').selectOption('en');
  await page.getByRole('link', { name: 'Dashboard', exact: true }).waitFor();
  await page.getByRole('link', { name: 'Register patient', exact: true }).waitFor();
  assert.equal(await page.getByText('Arta Berisha').count(), 0);
  await page.getByRole('link', { name: 'Register patient', exact: true }).click();
  assert.equal(await page.getByText(/fictional data/i).count(), 0);
  await page.getByRole('button', { name: 'Save patient record' }).click();
  assert.equal(await page.getByLabel('Full name').getAttribute('aria-invalid'), 'true');
  await page.getByLabel('Full name').fill('Pacient Krejt Fiktiv');
  await page.getByLabel('Date of birth').fill('2099-12-02');
  await page.getByRole('button', { name: 'Save patient record' }).click();
  await page.getByText('Date of birth cannot be in the future.').waitFor();
  await page.getByLabel('Date of birth').fill('2004-12-02');
  await page.getByLabel('Allergy status').selectOption('recorded');
  await page.getByRole('button', { name: 'Save patient record' }).click();
  await page.getByText('Enter the reported allergy.').waitFor();
  await page.getByLabel('Allergy status').selectOption('none');
  await page.getByRole('button', { name: 'Save patient record' }).click();
  await page.getByRole('heading', { name: 'Pacient Krejt Fiktiv' }).waitFor();
  await page.getByText('2 December 2004', { exact: false }).waitFor();
  await page.locator('#language').selectOption('sq');
  await page.getByRole('link', { name: 'Rezervo termin' }).click();
  await page.getByLabel('Ora e terminit').fill('11:25');
  await page.getByLabel('Arsyeja e terminit').fill('Vizitë fiktive');
  await page.getByRole('button', { name: 'Ruaj terminin' }).click();
  await page.getByRole('heading', { name: 'Pacient Krejt Fiktiv' }).waitFor();
  const visitHash = new URL(page.url()).hash;
  await page.getByLabel('Ankesa dhe anamneza').fill('Anamnezë fiktive');
  await page.getByLabel('Shënime për veshin djathtas').fill('Gjetje fiktive e ruajtur në server');
  await page.getByRole('link', { name: 'Diagnozat', exact: true }).first().click();
  await page.getByLabel('Arsyetimi kur s’ka diagnozë').fill('Vetëm provë funksionale');
  await page.getByRole('link', { name: 'Raporti', exact: true }).first().click();
  await page.getByRole('button', { name: 'Përfundo vizitën' }).click();
  await page.getByRole('button', { name: 'Konfirmo përfundimin' }).click();
  await page.getByText('Vizitë e përfunduar', { exact: true }).waitFor();
  assert.equal(await page.evaluate(() => localStorage.getItem('klinika-orl-demo-v1')), null);
  const cookie = (await page.context().cookies()).find(({ name }) => name === 'orl_session');
  const snapshot = (await request(base, '/api/clinic', 'GET', undefined, cookie.name + '=' + cookie.value)).data;
  assert.equal(snapshot.store.patients[0].birth, '02.12.2004');
  assert.equal(snapshot.store.patients[0].allergyStatus, 'none');
  const visitId = new URLSearchParams(visitHash.slice(1)).get('vizita');
  snapshot.store[visitId].fields.complaint = 'Ndryshim i palejuar';
  const amended = await request(base, '/api/clinic', 'PUT', snapshot, cookie.name + '=' + cookie.value, base, snapshot.clinicId);
  assert.equal(amended.response.status, 422);
  await page.getByRole('link', { name: 'Profili', exact: true }).click();
  await page.getByLabel('Emri i plotë').fill('Dr. Shembull i përditësuar');
  await page.getByRole('button', { name: 'Ruaj profilin' }).click();
  await page.getByText('Profili u ruajt.').waitFor();
  await page.getByRole('button', { name: 'Dil nga llogaria' }).click();
  await page.getByRole('heading', { name: 'Hyr në klinikë' }).waitFor();
  await page.context().close();
  const returning = await browser.newPage();
  await returning.goto(base);
  await returning.getByLabel('Emaili').fill('fiktive@example.test');
  await returning.getByLabel('Fjalëkalimi', { exact: true }).fill(pass);
  await returning.getByRole('button', { name: 'Hyr', exact: true }).click();
  await returning.getByText('Dr. Shembull i përditësuar · Otorinolaringologji', { exact: true }).waitFor();
  await returning.getByRole('link', { name: 'Arkivi', exact: true }).click();
  await returning.locator('#workspace').getByRole('link', { name: /Pacient Krejt Fiktiv/ }).click();
  await returning.getByRole('article').getByText('Gjetje fiktive e ruajtur në server').waitFor();
  const stranger = await browser.newPage();
  await stranger.goto(base + '/account#register');
  await stranger.getByLabel('Emri i plotë').fill('Dr. Tjetër');
  await stranger.getByLabel('Emri i klinikës').fill('Klinika Tjetër');
  await stranger.getByLabel('Emaili').fill('tjeter@example.test');
  await stranger.getByLabel('Fjalëkalimi', { exact: true }).fill(pass);
  await stranger.getByRole('button', { name: 'Krijo llogari' }).click();
  await stranger.getByRole('heading', { name: 'Klinika Tjetër' }).waitFor();
  await stranger.goto(base + '/' + visitHash);
  await stranger.getByRole('heading', { name: 'Vizita nuk u gjet' }).waitFor();
  assert.equal(await stranger.getByText('Pacient Krejt Fiktiv').count(), 0);
  assert.deepEqual(browserErrors, []);
});


test('the PostgreSQL backend provisions accounts, scopes writes and preserves committed state', async (t) => {
  const postgres = new PGlite();
  // PGlite runs the PostgreSQL engine in-process. The adapter uses the same SQL as a hosted pg Pool.
  const query = (sql, params) => sql.includes('CREATE TABLE') ? postgres.exec(sql) : postgres.query(sql, params);
  const pool = { query, connect: async () => ({ query, release() {} }), end: async () => {} };
  const { base, stop } = await start({ postgresPool: pool });
  t.after(async () => { await stop(); await postgres.close(); });
  const owner = await request(base, '/api/register', 'POST', testAccount('Postgres'));
  assert.equal(owner.response.status, 201);
  const before = (await request(base, '/api/clinic', 'GET', undefined, owner.cookie)).data;
  assert.equal(before.revision, 0);
  const patient = { patientId: 'DM-ABCD5678', name: 'Pacient fiktiv Postgres', birth: '01.02.1980', history: [] };
  const store = { patients: [patient] };
  const saved = await request(base, '/api/clinic', 'PUT', { revision: 0, store }, owner.cookie, base, before.clinicId);
  assert.deepEqual(saved.data, { revision: 1 });
  const other = await request(base, '/api/register', 'POST', testAccount('SecondPG'));
  assert.equal(other.response.status, 201);
  assert.equal((await request(base, '/api/clinic', 'PUT', { revision: 0, store }, other.cookie, base, before.clinicId)).response.status, 403);
  assert.deepEqual((await request(base, '/api/clinic', 'GET', undefined, other.cookie)).data.store, {});
  assert.deepEqual((await request(base, '/api/clinic', 'GET', undefined, owner.cookie)).data.store, store);
  assert.equal((await request(base, '/api/clinic', 'PUT', { revision: 0, store }, owner.cookie, base, before.clinicId)).response.status, 409);
  const result = await postgres.query('SELECT snapshot FROM clinics WHERE id = $1', [before.clinicId]);
  assert.equal(result.rows[0].snapshot.includes(patient.name), false);
});


test('the Netlify web handler serves account pages and secure sessions over the configured origin', async () => {
  const origin = 'https://clinic.example.test';
  const mailbox = [];
  const server = createClinicServer({
    publicOrigin: origin,
    dataKey: Buffer.alloc(32, 7).toString('base64'),
    deliverEmail: async (message) => mailbox.push(message),
  });
  const nodeHandler = server.listeners('request')[0];
  const get = (path, headers) => webClinicResponse(nodeHandler, new Request(origin + path, { headers }), '192.0.2.10');
  const post = (path, body) => webClinicResponse(nodeHandler, new Request(origin + path, {
    method: 'POST', headers: { origin, 'content-type': 'application/json' }, body: JSON.stringify(body),
  }), '192.0.2.10');
  try {
    assert.equal((await get('/')).headers.get('location'), '/account');
    assert.match(await (await get('/account')).text(), /Hyr në klinikë/);
    assert.equal((await get('/manrope-latin.woff2')).headers.get('content-type'), 'font/woff2');
    const account = testAccount('Netlify');
    assert.equal((await post('/api/register', account)).status, 202);
    const token = mailbox[0].text.match(/#verify=([\w-]+)/)[1];
    assert.equal((await post('/api/verify', { token })).status, 200);
    const session = await post('/api/login', account);
    const cookie = session.headers.get('set-cookie');
    assert.match(cookie, /^__Host-orl_session=.+; Path=\/; HttpOnly; SameSite=Strict; Secure/);
    const result = await get('/api/clinic', { cookie: cookie.split(';')[0] });
    assert.equal((await result.json()).profile.clinic, 'Klinika Netlify');
  } finally {
    server.emit('close');
  }
});
test('a hosted clinic remains closed to unverified registration until account email is configured', async () => {
  const origin = 'https://clinic.example.test';
  const server = createClinicServer({ publicOrigin: origin, dataKey: Buffer.alloc(32, 7).toString('base64') });
  const handle = server.listeners('request')[0];
  const fetchClinic = (path, options) => webClinicResponse(handle, new Request(origin + path, options), '192.0.2.10');
  try {
    const health = await fetchClinic('/healthz');
    assert.equal(health.status, 503);
    assert.deepEqual(await health.json(), { status: 'degraded', database: 'ok', accountEmail: 'unconfigured' });
    assert.equal((await fetchClinic('/account')).status, 200);
    const registration = await fetchClinic('/api/register', {
      method: 'POST', headers: { origin, 'content-type': 'application/json' }, body: JSON.stringify(testAccount('NoMail')),
    });
    assert.equal(registration.status, 503);
    assert.equal(registration.headers.get('set-cookie'), null);
  } finally {
    server.emit('close');
  }
});

test('English registration and recovery send localized links and keep the account form in English', async (t) => {
  const mailbox = [];
  const { base, stop } = await start({ deliverEmail: async (message) => mailbox.push(message) });
  t.after(stop);
  const browser = await chromium.launch({ executablePath: await browserBinary() });
  t.after(() => browser.close());
  const page = await browser.newPage();
  await page.goto(base + '/account#register');
  await page.locator('#language').selectOption('en');
  const account = testAccount('English');
  await page.getByLabel('Full name').fill(account.name);
  await page.getByLabel('Clinic name').fill(account.clinic);
  assert.equal(await page.getByLabel('Specialty').inputValue(), 'Otolaryngology');
  await page.getByLabel('Email').fill(account.email);
  await page.getByLabel('Password').fill(account.password);
  await page.getByRole('button', { name: 'Create an account' }).click();
  await page.getByRole('heading', { name: 'Check your email', exact: true }).waitFor();
  await page.getByRole('status').getByText(/verification link.*Spam or Junk/).waitFor();
  assert.equal(mailbox[0].subject, 'Verify your ClinTempo email address');
  await page.getByRole('link', { name: 'Didn’t get the email? Resend it' }).click();
  assert.equal(await page.getByLabel('Email').inputValue(), account.email);
  await page.getByRole('button', { name: 'Send verification link' }).click();
  await page.getByRole('status').getByText(/we’ll send a new link.*Spam or Junk/).waitFor();
  assert.equal(mailbox.length, 2);
  const verifyLink = mailbox[1].text.match(/http\S+/)[0];
  assert.match(verifyLink, /\/account\?lang=en#verify=/);
  const fresh = await browser.newPage();
  await fresh.goto(verifyLink);
  assert.equal(await fresh.locator('html').getAttribute('lang'), 'en');
  await fresh.getByRole('button', { name: 'Confirm email' }).click();
  await fresh.getByRole('status').getByText('Your email is verified. You can now sign in.').waitFor();
  await fresh.getByRole('link', { name: 'Trouble signing in?' }).click();
  await fresh.getByLabel('Email').fill(account.email);
  await fresh.getByRole('button', { name: 'Send link' }).click();
  await fresh.getByRole('status').getByText(/we’ll send a ClinTempo link.*Spam or Junk/).waitFor();
  assert.equal(mailbox[2].subject, 'Reset your ClinTempo password');
  assert.match(mailbox[2].text, /\/account\?lang=en#reset=/);
});


test('a rejected email can be requested again and using one verification invalidates the others', async (t) => {
  const mailbox = [];
  let send = false;
  const { base, stop } = await start({
    deliverEmail: async (message) => {
      if (!send) throw new Error('Synthetic provider failure');
      mailbox.push(message);
    },
  });
  t.after(stop);
  const account = testAccount('Retry');
  const failed = await request(base, '/api/register', 'POST', account);
  assert.equal(failed.response.status, 503);
  assert.equal(failed.data.code, 'email_unavailable');
  const login = await request(base, '/api/login', 'POST', account);
  assert.equal(login.response.status, 403);
  assert.equal(login.data.code, 'email_unverified');

  send = true;
  const first = await request(base, '/api/resend', 'POST', { email: account.email });
  const unknown = await request(base, '/api/resend', 'POST', { email: 'unregistered@example.test' });
  assert.equal(first.response.status, 200);
  assert.deepEqual(unknown.data, first.data);
  assert.equal(mailbox.length, 1);
  await request(base, '/api/resend', 'POST', { email: account.email });
  const [older, current] = mailbox.map((message) => message.text.match(/#verify=([\w-]+)/)[1]);
  assert.equal((await request(base, '/api/verify', 'POST', { token: current })).response.status, 200);
  assert.equal((await request(base, '/api/verify', 'POST', { token: older })).response.status, 400);
  assert.equal((await request(base, '/api/login', 'POST', account)).response.status, 200);
  const verified = await request(base, '/api/resend', 'POST', { email: account.email });
  assert.deepEqual(verified.data, unknown.data);
  assert.equal(mailbox.length, 2);
});


test('patient registration survives a newer clinic revision, prevents duplicates, and keeps navigation responsive', { timeout: 35000 }, async (t) => {
  const { base, stop } = await start();
  t.after(stop);
  const owner = await request(base, '/api/register', 'POST', testAccount('RegistrationRace'));
  const { data: initial } = await request(base, '/api/clinic', 'GET', undefined, owner.cookie);
  const browser = await chromium.launch({ executablePath: await browserBinary(), timeout: 20000 });
  t.after(() => browser.close());
  const page = await browser.newPage();
  await page.context().addCookies([{ name: 'orl_session', value: owner.cookie.split('=')[1], url: base }]);
  await page.goto(base + '/?lang=en#faqe=regjistrimi');
  await page.getByLabel('Full name').fill('Registration race first record');
  await page.getByLabel('Date of birth').fill('2007-06-27');
  await page.getByLabel('Allergy status').selectOption('none');

  let release;
  const untilReleased = new Promise((resolve) => { release = resolve; });
  t.after(release);
  await page.route('**/api/patients', async (route) => {
    await untilReleased;
    await route.continue();
  });
  await page.getByRole('button', { name: 'Save patient record' }).click();
  await page.locator('.clinic-saving').getByText('Saving to clinic…', { exact: true }).waitFor();
  const newer = await request(base, '/api/clinic', 'PUT', {
    revision: initial.revision,
    store: { chartNotes: {}, patients: [{
      patientId: 'DM-12345678', name: 'Registration race other record', birth: '02.12.2004', history: [],
    }] },
  }, owner.cookie, base, initial.clinicId);
  assert.equal(newer.response.status, 200);
  await page.getByRole('link', { name: 'Patients', exact: true }).click();
  await page.getByRole('heading', { name: 'Patients', exact: true }).waitFor();
  release();
  await page.getByText('Registration race first record', { exact: true }).waitFor();
  await page.getByText('Registration race other record', { exact: true }).waitFor();
  assert.match(new URL(page.url()).hash, /faqe=pacientet/);
  assert.equal(await page.locator('body').evaluate((body) => body.inert), false);

  const duplicate = await request(base, '/api/patients', 'POST', {
    name: 'registration race first record', birth: '27.06.2007', allergyStatus: 'none',
  }, owner.cookie, base, initial.clinicId);
  assert.equal(duplicate.response.status, 200);
  assert.equal(duplicate.data.duplicate, true);
  assert.equal(duplicate.data.store.patients.length, 2);
  assert.equal(duplicate.data.store.patients[1].patientId, duplicate.data.patientId);
  await page.getByText('Registration race first record', { exact: true }).click();
  await page.getByText('June 2007', { exact: false }).waitFor();
});
