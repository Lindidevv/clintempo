
import { createServer } from 'node:http';
import { createCipheriv, createDecipheriv, createHash, randomBytes, randomUUID, scrypt, timingSafeEqual } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { promisify } from 'node:util';
import { fileURLToPath } from 'node:url';
import { translate } from './i18n.mjs';
import { serve, securityHeaders } from './server.mjs';
import { postgresStore, sqliteStore } from './clinic-db.mjs';

const derive = promisify(scrypt);
const hash = (value) => createHash('sha256').update(value).digest('hex');
const opaqueToken = () => randomBytes(32).toString('base64url');
const secureToken = /^[\w-]{43}$/;
const sessionLifetime = 12 * 60 * 60 * 1000;
const sessionIdle = 60 * 60 * 1000;
const localSnapshotLimit = 12 * 1024 * 1024;
const tables = `
  CREATE TABLE IF NOT EXISTS clinics (
    id TEXT PRIMARY KEY, name TEXT NOT NULL, revision INTEGER NOT NULL DEFAULT 0, snapshot TEXT
  ) STRICT;
  CREATE TABLE IF NOT EXISTS doctors (
    id TEXT PRIMARY KEY, clinic_id TEXT NOT NULL UNIQUE REFERENCES clinics(id), email TEXT NOT NULL UNIQUE,
    name TEXT NOT NULL, specialty TEXT NOT NULL, password TEXT NOT NULL, verified INTEGER NOT NULL
  ) STRICT;
  CREATE TABLE IF NOT EXISTS sessions (
    digest TEXT PRIMARY KEY, doctor_id TEXT NOT NULL REFERENCES doctors(id),
    expires INTEGER NOT NULL, last_seen INTEGER NOT NULL
  ) STRICT;
  CREATE TABLE IF NOT EXISTS account_links (
    digest TEXT PRIMARY KEY, doctor_id TEXT NOT NULL REFERENCES doctors(id), purpose TEXT NOT NULL, expires INTEGER NOT NULL
  ) STRICT;
  CREATE INDEX IF NOT EXISTS sessions_by_doctor ON sessions(doctor_id);
  CREATE INDEX IF NOT EXISTS links_by_doctor ON account_links(doctor_id, purpose);
  CREATE TABLE IF NOT EXISTS activity_log (
    id INTEGER PRIMARY KEY, clinic_id TEXT NOT NULL REFERENCES clinics(id), doctor_id TEXT NOT NULL REFERENCES doctors(id),
    event TEXT NOT NULL, revision INTEGER, happened INTEGER NOT NULL
  ) STRICT;
  CREATE TABLE IF NOT EXISTS throttles (
    bucket TEXT PRIMARY KEY, count INTEGER NOT NULL, expires INTEGER NOT NULL
  ) STRICT;
`;

class RequestError extends Error {
  constructor(status, message, code) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

const fail = (status, message, code) => { throw new RequestError(status, message, code); };
const jsonObject = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);
const emailAddress = (value) => typeof value === 'string' && value.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim())
  ? value.trim().toLowerCase() : '';
const textField = (value, max = 100) => typeof value === 'string' && value.trim().length <= max ? value.trim() : '';
const validPassword = (value) => typeof value === 'string' && value.length >= 15 && value.length <= 128;
const passwordKey = (password, salt) => derive(password, salt, 32, { N: 32768, r: 8, p: 3, maxmem: 64 * 1024 * 1024 });

async function passwordRecord(password) {
  const salt = randomBytes(16);
  return salt.toString('hex') + ':' + (await passwordKey(password, salt)).toString('hex');
}

async function matchesPassword(password, record) {
  const [salt, expected] = record.split(':').map((value) => Buffer.from(value, 'hex'));
  return timingSafeEqual(await passwordKey(password, salt), expected);
}

async function readJson(request, limit = 8192) {
  if (request.headers['content-type']?.split(';')[0] !== 'application/json') fail(415, 'Kërkohet format JSON.');
  const chunks = [];
  let bytes = 0;
  // The limit is enforced for both declared and streamed request bodies.
  if (Number(request.headers['content-length']) > limit) {
    request.resume();
    fail(413, 'Të dhënat janë tepër të mëdha.');
  }
  for await (const chunk of request.iterator({ destroyOnReturn: false })) {
    bytes += chunk.length;
    if (bytes > limit) {
      request.resume();
      fail(413, 'Të dhënat janë tepër të mëdha.');
    }
    chunks.push(chunk);
  }
  try {
    const data = JSON.parse(Buffer.concat(chunks).toString('utf8'));
    if (jsonObject(data)) return data;
  } catch { /* Report malformed JSON below. */ }
  fail(400, 'Kërkesa nuk është e vlefshme.');
}

function clinicKey(dbPath, encoded, publicOrigin) {
  if (encoded) {
    const key = Buffer.from(encoded, 'base64');
    if (key.length !== 32) throw new Error('ORL_DATA_KEY must be a base64-encoded 32-byte key.');
    return key;
  }
  if (publicOrigin) throw new Error('ORL_DATA_KEY is required for an HTTPS installation.');
  if (dbPath === ':memory:') return randomBytes(32);
  const path = dbPath + '.key';
  try {
    writeFileSync(path, randomBytes(32), { flag: 'wx', mode: 0o600 });
  } catch (error) {
    if (error.code !== 'EEXIST') throw error;
  }
  const key = readFileSync(path);
  if (key.length !== 32) throw new Error('Invalid local clinic key.');
  return key;
}

function snapshotCipher(key) {
  return {
    encrypt(state, clinicId, revision) {
      const iv = randomBytes(12);
      const cipher = createCipheriv('aes-256-gcm', key, iv);
      cipher.setAAD(Buffer.from(clinicId + ':' + revision));
      const encrypted = Buffer.concat([cipher.update(JSON.stringify(state)), cipher.final()]);
      return Buffer.concat([iv, cipher.getAuthTag(), encrypted]).toString('base64');
    },
    decrypt(record, clinicId, revision) {
      if (!record) return {};
      const payload = Buffer.from(record, 'base64');
      const cipher = createDecipheriv('aes-256-gcm', key, payload.subarray(0, 12));
      cipher.setAAD(Buffer.from(clinicId + ':' + revision));
      cipher.setAuthTag(payload.subarray(12, 28));
      return JSON.parse(Buffer.concat([cipher.update(payload.subarray(28)), cipher.final()]).toString('utf8'));
    },
  };
}

function validSnapshot(store) {
  if (!jsonObject(store)) return false;
  const appointments = store.appointments ?? [];
  const patients = store.patients ?? [];
  if (!Array.isArray(appointments) || !Array.isArray(patients) || !Array.isArray(store.tests ?? [])) return false;
  const patientIds = new Set();
  for (const patient of patients) {
    if (!jsonObject(patient) || !/^DM-[A-F0-9]{8}$/.test(patient.patientId) || typeof patient.name !== 'string' ||
        !/^\d{2}\.\d{2}\.\d{4}$/.test(patient.birth) || !Array.isArray(patient.history) || patientIds.has(patient.patientId)) return false;
    patientIds.add(patient.patientId);
  }
  const visitIds = new Set();
  for (const visit of appointments) {
    if (!jsonObject(visit) || !/^T-[a-f0-9-]{36}$/.test(visit.id) || !patientIds.has(visit.patientId) ||
        !/^[A-Z0-9-]{10}$/.test(visit.reference) || !/^\d{4}-\d{2}-\d{2}$/.test(visit.day) || !/^\d{2}:\d{2}$/.test(visit.time) ||
        !/^\d{2}\.\d{2}\.\d{4}$/.test(visit.birth) || !['Kontroll', 'Vizitë e parë'].includes(visit.type) ||
        typeof visit.name !== 'string' || typeof visit.reason !== 'string' || !Array.isArray(visit.history) || visitIds.has(visit.id)) return false;
    visitIds.add(visit.id);
  }
  const collections = ['bills', 'chartNotes', 'documents', 'entHistory'];
  if (collections.some((key) => key in store && !jsonObject(store[key]))) return false;
  if ((store.tests ?? []).some((record) => !jsonObject(record) || !/^[a-f0-9-]{36}$/.test(record.id) || !visitIds.has(record.visitId))) return false;
  const known = new Set(['appointments', 'patients', 'tests', ...collections]);
  return Object.entries(store).every(([key, row]) => known.has(key) ||
    (visitIds.has(key) && jsonObject(row) && jsonObject(row.fields) && Array.isArray(row.diagnoses) && typeof row.finalizedAt === 'string'));
}

function finalizedRecordsIntact(previous, next) {
  const nextAppointments = new Map((next.appointments ?? []).map((visit) => [visit.id, JSON.stringify(visit)]));
  return (previous.appointments ?? []).every((visit) => !previous[visit.id]?.finalizedAt ||
    (JSON.stringify(previous[visit.id]) === JSON.stringify(next[visit.id]) && JSON.stringify(visit) === nextAppointments.get(visit.id)));
}

export function createClinicServer({ dbPath = ':memory:', dataKey, publicOrigin, deliverEmail, postgresPool, assetsRoot = new URL('.', import.meta.url) } = {}) {
  if (publicOrigin && (new URL(publicOrigin).protocol !== 'https:' || new URL(publicOrigin).origin !== publicOrigin)) {
    throw new Error('A public clinic installation requires an HTTPS origin.');
  }
  if (dbPath !== ':memory:') mkdirSync(dirname(dbPath), { recursive: true });
  const cipher = snapshotCipher(clinicKey(dbPath, dataKey, publicOrigin));
  const db = postgresPool ? postgresStore(postgresPool, tables) : sqliteStore(dbPath, tables);
  const maxState = postgresPool ? 4_000_000 : localSnapshotLimit;
  const audit = (account, event, revision = null) => db.run('INSERT INTO activity_log (clinic_id, doctor_id, event, revision, happened) VALUES (?, ?, ?, ?, ?)', account.clinic_id, account.id, event, revision, Date.now());
  const cookieName = publicOrigin ? '__Host-orl_session' : 'orl_session';
  const cookie = (token) => cookieName + '=' + token + '; Path=/; HttpOnly; SameSite=Strict' +
    (publicOrigin ? '; Secure' : '') + '; Max-Age=' + (token ? sessionLifetime / 1000 : 0);
  const cookieDigest = (request) => {
    const session = request.headers.cookie?.split(';').map((value) => value.trim()).find((value) => value.startsWith(cookieName + '='))
      ?.slice(cookieName.length + 1);
    return secureToken.test(session ?? '') ? hash(session) : null;
  };
  const accountFor = async (request) => {
    const digest = cookieDigest(request);
    if (!digest) return null;
    const now = Date.now();
    const account = await db.get('SELECT doctors.*, sessions.digest, sessions.last_seen FROM sessions JOIN doctors ON doctors.id = sessions.doctor_id WHERE sessions.digest = ? AND sessions.expires > ? AND sessions.last_seen > ?', digest, now, now - sessionIdle);
    if (account && now - account.last_seen > 60000) await db.run('UPDATE sessions SET last_seen = ? WHERE digest = ?', now, digest);
    return account ?? null;
  };
  const issueSession = async (account, request, response) => {
    const token = opaqueToken();
    await db.transaction(async () => {
      const now = Date.now();
      const current = await db.get('SELECT password, verified FROM doctors WHERE id = ?' + db.lock, account.id);
      if (!current?.verified || current.password !== account.password) fail(401, 'Hyr përsëri me fjalëkalimin aktual.');
      await db.run('DELETE FROM sessions WHERE expires <= ? OR last_seen <= ? OR digest = ?', now, now - sessionIdle, cookieDigest(request));
      await db.run('INSERT INTO sessions VALUES (?, ?, ?, ?)', hash(token), account.id, now + sessionLifetime, now);
      await audit(account, 'signed_in');
    });
    response.setHeader('Set-Cookie', cookie(token));
  };
  const clinicFor = (account, lock = false) => db.get('SELECT * FROM clinics WHERE id = ?' + (lock ? db.lock : ''), account.clinic_id);
  const profileFor = (account, clinic) => ({ email: account.email, name: account.name, specialty: account.specialty, clinic: clinic.name });
  const respond = (response, status, body) => {
    response.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
    response.end(JSON.stringify(body));
  };
  const checkOrigin = (request) => {
    const address = request.socket.localAddress;
    const host = request.headers.host;
    const loopback = ['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(address) &&
      /^(localhost|127\.0\.0\.1|\[::1\])(?::\d{1,5})?$/.test(host ?? '');
    const expected = publicOrigin ?? (loopback ? 'http://' + host : '');
    if (!expected || request.headers.origin !== expected || request.headers['sec-fetch-site'] === 'cross-site') {
      fail(403, 'Origjina e kërkesës nuk u pranua.');
    }
  };
  const throttle = async (request, group, email = '') => {
    const now = Date.now();
    await db.transaction(async () => {
      await db.run('DELETE FROM throttles WHERE expires <= ?', now);
      for (const [label, limit] of [['ip:' + request.socket.remoteAddress, 90], ['email:' + email, 7]]) {
        if (label === 'email:') continue;
        const bucket = hash(group + ':' + label);
        const row = await db.get('INSERT INTO throttles VALUES (?, 1, ?) ON CONFLICT(bucket) DO UPDATE SET count = throttles.count + 1 RETURNING count', bucket, now + 15 * 60000);
        if (row.count > limit) fail(429, 'Shumë përpjekje. Provo përsëri pas 15 minutash.');
      }
    });
  };
  const sendLink = async (account, purpose, request) => {
    if (!deliverEmail) return;
    const token = opaqueToken();
    const now = Date.now();
    await db.run('DELETE FROM account_links WHERE expires <= ?', now);
    await db.run('INSERT INTO account_links VALUES (?, ?, ?, ?)', hash(token), account.id, purpose, now + (purpose === 'verify' ? 24 * 60 : 30) * 60000);
    const locale = request.headers['x-clintempo-language'] === 'en' ? 'en' : 'sq';
    const accountPath = locale === 'en' ? '/account?lang=en' : '/account';
    const url = (publicOrigin ?? 'http://' + request.headers.host) + accountPath + '#' + purpose + '=' + token;
    const subject = translate(purpose === 'verify' ? 'Verifiko emailin në ClinTempo' : 'Rivendos fjalëkalimin në ClinTempo', locale);
    const instructions = translate(purpose === 'verify'
      ? 'Hap lidhjen për të verifikuar adresën e emailit. Lidhja skadon pas 24 orësh.'
      : 'Hap lidhjen për të zgjedhur fjalëkalimin e ri. Lidhja skadon pas 30 minutash.', locale);
    const unsolicited = translate('Nëse nuk e kërkove këtë email, mund ta shpërfillësh.', locale);
    try {
      await deliverEmail({ to: account.email, subject, text: instructions + '\n\n' + url + '\n\n' + unsolicited });
    } catch (error) {
      console.error('ClinTempo mail failed:', purpose, Number.isInteger(error.providerStatus) ? error.providerStatus : 'transport');
      fail(503, 'Emaili nuk mund të dërgohej. Provo përsëri pas pak.', 'email_unavailable');
    }
  };
  const useLink = async (token, purpose) => {
    if (typeof token !== 'string' || !secureToken.test(token)) fail(400, 'Lidhja është e pavlefshme ose ka skaduar.');
    const digest = hash(token);
    const account = await db.get('SELECT doctor_id FROM account_links WHERE digest = ? AND purpose = ? AND expires > ?', digest, purpose, Date.now());
    if (!account) fail(400, 'Lidhja është e pavlefshme ose ka skaduar.');
    // Serialize consumption of sibling links for this account, including simultaneous reset attempts.
    await db.run('UPDATE doctors SET verified = verified WHERE id = ?', account.doctor_id);
    const used = await db.get('DELETE FROM account_links WHERE digest = ? AND purpose = ? AND expires > ? RETURNING doctor_id', digest, purpose, Date.now());
    if (!used) fail(400, 'Lidhja është e pavlefshme ose ka skaduar.');
    await db.run('DELETE FROM account_links WHERE doctor_id = ? AND purpose = ?', used.doctor_id, purpose);
    return used.doctor_id;
  };
  const dummyRecord = '00000000000000000000000000000000:' + '00'.repeat(32);

  async function writeClinicSnapshot(account, clinic, store, event) {
    const revision = clinic.revision + 1;
    const snapshot = cipher.encrypt(store, clinic.id, revision);
    await db.run('UPDATE clinics SET revision = ?, snapshot = ? WHERE id = ?', revision, snapshot, account.clinic_id);
    await audit(account, event, revision);
    return revision;
  }

  async function api(path, request, response) {
    const method = request.method;
    if (method !== 'GET') checkOrigin(request);
    if (method === 'POST' && ['/api/register', '/api/login', '/api/recover', '/api/resend'].includes(path)) {
      if (publicOrigin && !deliverEmail && path !== '/api/login') {
        fail(503, 'Shërbimi i emailit për llogaritë nuk është ende në dispozicion.');
      }
      const data = await readJson(request);
      const email = emailAddress(data.email);
      if (!email) fail(400, 'Shkruaj një adresë të vlefshme emaili.');
      const emailRequest = path === '/api/recover' || path === '/api/resend';
      await throttle(request, emailRequest ? 'account-email' : path, email);
      let account = await db.get('SELECT * FROM doctors WHERE email = ?', email);
      if (emailRequest) {
        if (account && (path === '/api/recover' || !account.verified)) {
          try {
            await sendLink(account, account.verified ? 'reset' : 'verify', request);
          } catch (error) {
            if (error.code !== 'email_unavailable') throw error;
            // Keep the public response the same for existing and unknown accounts.
          }
        }
        return respond(response, 200, { delivery: Boolean(deliverEmail) });
      }
      if (path === '/api/login') {
        if (typeof data.password !== 'string' || data.password.length > 128 ||
            !await matchesPassword(data.password, account?.password ?? dummyRecord) || !account) {
          fail(401, 'Emaili ose fjalëkalimi nuk është i saktë.');
        }
        if (!account.verified) fail(403, 'Verifiko emailin përpara hyrjes.', 'email_unverified');
        await issueSession(account, request, response);
        return respond(response, 200, {});
      }
      const name = textField(data.name);
      const clinic = textField(data.clinic);
      const specialty = textField(data.specialty);
      if (!name || !clinic || !specialty || !validPassword(data.password)) {
        fail(400, 'Plotëso profilin dhe përdor një fjalëkalim me të paktën 15 karaktere.');
      }
      const password = await passwordRecord(data.password);
      try {
        account = await db.transaction(async () => {
          const existing = await db.get('SELECT id FROM doctors WHERE email = ?', email);
          if (existing) return null;
          const id = randomUUID();
          const clinicId = randomUUID();
          await db.run('INSERT INTO clinics (id, name) VALUES (?, ?)', clinicId, clinic);
          await db.run('INSERT INTO doctors VALUES (?, ?, ?, ?, ?, ?, ?)', id, clinicId, email, name, specialty, password, deliverEmail ? 0 : 1);
          return { id, clinic_id: clinicId, email, password };
        });
      } catch (error) {
        if (error.code !== '23505' || error.constraint !== 'doctors_email_key') throw error;
        account = null;
      }
      if (!account) {
        if (deliverEmail) return respond(response, 202, { verification: true });
        fail(409, 'Përdor hyrjen nëse ke tashmë një llogari.');
      }
      if (deliverEmail) {
        await sendLink(account, 'verify', request);
        return respond(response, 202, { verification: true });
      }
      await issueSession(account, request, response);
      return respond(response, 201, {});
    }

    if (method === 'POST' && ['/api/verify', '/api/reset'].includes(path)) {
      const data = await readJson(request);
      await throttle(request, path);
      const reset = path === '/api/reset';
      if (reset && !validPassword(data.password)) fail(400, 'Përdor një fjalëkalim me të paktën 15 karaktere.');
      const password = reset ? await passwordRecord(data.password) : null;
      await db.transaction(async () => {
        const id = await useLink(data.token, reset ? 'reset' : 'verify');
        if (reset) {
          await db.run('UPDATE doctors SET password = ? WHERE id = ?', password, id);
          await db.run('DELETE FROM sessions WHERE doctor_id = ?', id);
        } else await db.run('UPDATE doctors SET verified = 1 WHERE id = ?', id);
      });
      return respond(response, 200, {});
    }

    const account = await accountFor(request);
    if (!account) fail(401, 'Hyr përsëri për të hapur klinikën.');
    if (method !== 'GET' && request.headers['x-orl-clinic'] !== account.clinic_id) {
      fail(403, 'Llogaria aktive ndryshoi. Kërkesa nuk u ruajt.');
    }
    if (method === 'POST' && path === '/api/logout') {
      await db.transaction(async () => {
        await db.run('DELETE FROM sessions WHERE digest = ?', account.digest);
        await audit(account, 'signed_out');
      });
      response.setHeader('Set-Cookie', cookie(''));
      return respond(response, 200, {});
    }
    if (method === 'GET' && path === '/api/clinic') {
      const clinic = await clinicFor(account);
      return respond(response, 200, {
        clinicId: clinic.id, profile: profileFor(account, clinic), revision: clinic.revision,
        store: cipher.decrypt(clinic.snapshot, clinic.id, clinic.revision),
      });
    }
    if (method === 'POST' && path === '/api/patients') {
      const data = await readJson(request);
      const name = textField(data.name, 120).replace(/\s+/gu, ' ');
      const birth = typeof data.birth === 'string' ? data.birth : '';
      const iso = birth.split('.').reverse().join('-');
      const dob = new Date(iso);
      const today = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Belgrade', dateStyle: 'short' }).format(new Date());
      if (!name) fail(400, 'Shkruaj emrin e pacientit.');
      if (!/^\d{2}\.\d{2}\.\d{4}$/.test(birth) || iso.startsWith('0000') || !Number.isFinite(+dob) ||
          dob.toISOString().slice(0, 10) !== iso) fail(400, 'Shëno një datëlindje të vlefshme.');
      if (iso > today) fail(400, 'Datëlindja nuk mund të jetë në të ardhmen.');
      if (!['unknown', 'none', 'recorded'].includes(data.allergyStatus)) fail(400, 'Zgjidh gjendjen e alergjive.');
      const allergy = data.allergyStatus === 'recorded' ? textField(data.allergy, 180) :
        data.allergyStatus === 'none' ? 'Asnjë alergji e raportuar' : 'Pa të dhëna';
      if (!allergy) fail(400, 'Shëno alergjinë e raportuar.');
      const result = await db.transaction(async () => {
        const clinic = await clinicFor(account, true);
        const store = cipher.decrypt(clinic.snapshot, clinic.id, clinic.revision);
        const patients = store.patients ?? [];
        const existing = patients.find((patient) =>
          patient.name.toLocaleLowerCase('sq') === name.toLocaleLowerCase('sq') && patient.birth === birth);
        if (existing) return { patientId: existing.patientId, duplicate: true, revision: clinic.revision, store };
        let patientId;
        do { patientId = 'DM-' + randomBytes(4).toString('hex').toUpperCase(); }
        while (patients.some((patient) => patient.patientId === patientId));
        const chart = {
          patientId, name, birth, allergy, allergyStatus: data.allergyStatus, history: [],
          chronic: textField(data.chronic, 600), regularMedication: textField(data.regularMedication, 600),
        };
        const updated = { ...store, patients: [...patients, chart] };
        if (Buffer.byteLength(JSON.stringify({ revision: clinic.revision, store: updated })) > maxState) {
          fail(413, 'Të dhënat janë tepër të mëdha.');
        }
        const revision = await writeClinicSnapshot(account, clinic, updated, 'patient_registered');
        return { patientId, duplicate: false, revision, store: updated };
      });
      return respond(response, result.duplicate ? 200 : 201, result);
    }
    if (method === 'PUT' && path === '/api/clinic') {
      const data = await readJson(request, maxState);
      if (!Number.isSafeInteger(data.revision) || !validSnapshot(data.store)) fail(400, 'Formati i të dhënave nuk u pranua.');
      const revision = await db.transaction(async () => {
        const clinic = await clinicFor(account, true);
        if (clinic.revision !== data.revision) fail(409, 'Klinika është përditësuar në një skedë ose pajisje tjetër.');
        if (!finalizedRecordsIntact(cipher.decrypt(clinic.snapshot, clinic.id, clinic.revision), data.store)) {
          fail(422, 'Një vizitë e përfunduar nuk mund të ndryshohet.');
        }
        return writeClinicSnapshot(account, clinic, data.store, 'clinic_saved');
      });
      return respond(response, 200, { revision });
    }
    if (method === 'PUT' && path === '/api/profile') {
      const data = await readJson(request);
      const name = textField(data.name);
      const specialty = textField(data.specialty);
      const clinic = textField(data.clinic);
      if (!name || !specialty || !clinic) fail(400, 'Plotëso të gjitha fushat e profilit.');
      await db.transaction(async () => {
        await db.run('UPDATE doctors SET name = ?, specialty = ? WHERE id = ?', name, specialty, account.id);
        await db.run('UPDATE clinics SET name = ? WHERE id = ?', clinic, account.clinic_id);
        await audit(account, 'profile_updated');
      });
      return respond(response, 200, { profile: { name, specialty, clinic, email: account.email } });
    }
    fail(404, 'Faqja nuk u gjet.');
  }

  const serveStatic = serve(assetsRoot).listeners('request')[0];
  const server = createServer(async (request, response) => {
    const path = request.url.split('?')[0];
    for (const [name, value] of Object.entries(securityHeaders)) response.setHeader(name, value);
    response.setHeader('Referrer-Policy', 'no-referrer');
    response.setHeader('Cache-Control', 'no-store');
    if (publicOrigin) response.setHeader('Strict-Transport-Security', 'max-age=31536000');
    try {
      if (request.method === 'GET' && path === '/healthz') {
        await db.get('SELECT 1');
        if (publicOrigin && !deliverEmail) {
          return respond(response, 503, { status: 'degraded', database: 'ok', accountEmail: 'unconfigured' });
        }
        return respond(response, 200, { status: 'ok' });
      }
      if (path.startsWith('/api/')) return await api(path, request, response);
      if (request.method === 'GET' && (path === '/' || path === '/account')) {
        const account = await accountFor(request);
        if (path === '/' && !account) {
          response.writeHead(303, { Location: '/account' });
          return response.end();
        }
        const html = await readFile(new URL(path === '/' ? 'index.html' : 'account.html', assetsRoot), 'utf8');
        response.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
        return response.end(path === '/' ? html.replace('<head>', '<head><meta name="orl-clinic" content="enabled"><link rel="stylesheet" href="/clinic.css">') : html);
      }
      return await serveStatic(request, response);
    } catch (error) {
      if (error instanceof RequestError) return respond(response, error.status, { error: error.message, ...(error.code ? { code: error.code } : {}) });
      console.error('Clinic request failed:', error.code ?? error.name);
      return respond(response, 500, { error: 'Shërbimi nuk e përpunoi kërkesën. Provo përsëri.' });
    }
  });
  server.on('close', () => { void db.close(); });
  return server;
}

export async function clinicRuntimeSettings(publicOrigin = process.env.ORL_PUBLIC_ORIGIN) {
  let deliverEmail;
  const from = process.env.ORL_MAIL_FROM;
  const resendKey = process.env.ORL_RESEND_API_KEY || process.env.RESEND_API_KEY;
  if (resendKey && from) {
    deliverEmail = async (message) => {
      const headers = {
        Authorization: 'Bearer ' + resendKey,
        'Content-Type': 'application/json',
        'Idempotency-Key': randomUUID(),
      };
      const body = JSON.stringify({ ...message, from });
      for (let attempt = 0; attempt < 2; attempt += 1) {
        let response;
        try {
          response = await fetch('https://api.resend.com/emails', {
            method: 'POST', headers, body, signal: AbortSignal.timeout(5000),
          });
        } catch (error) {
          if (attempt === 0) continue;
          throw error;
        }
        if (response.ok) return;
        if (attempt === 0 && response.status >= 500) continue;
        const error = new Error('Transactional email delivery failed.');
        error.providerStatus = response.status;
        throw error;
      }
    };
  } else if (process.env.ORL_SMTP_URL && from) {
    const { default: nodemailer } = await import('nodemailer');
    const transport = nodemailer.createTransport(process.env.ORL_SMTP_URL, { requireTLS: Boolean(publicOrigin), connectionTimeout: 10000, greetingTimeout: 10000, socketTimeout: 15000 });
    deliverEmail = (message) => transport.sendMail({ ...message, from });
  }
  return { publicOrigin, deliverEmail, dataKey: process.env.ORL_DATA_KEY };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const settings = await clinicRuntimeSettings();
  const { publicOrigin } = settings;
  const dbPath = resolve(process.env.ORL_DB_PATH ?? '.orl-data/clinic.sqlite');
  const port = Number(process.env.ORL_PORT ?? process.env.PORT ?? 4427);
  const host = publicOrigin ? process.env.ORL_BIND_HOST ?? '0.0.0.0' : '127.0.0.1';
  createClinicServer({ dbPath, ...settings })
    .listen(port, host, () => console.log('ClinTempo: ' + (publicOrigin ?? 'http://127.0.0.1:' + port)));
}
