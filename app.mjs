import { html, language, mountLanguage, translate as t } from './i18n.mjs';
import { audioContextFields, audioTypes, boneFrequencies, codes, demoDay as fixtureDay, earFields, earOptions, entHistoryForms, examFields, examSections, frequencies, groups, reportTypes, speechFields, visits as sampleVisits } from './fixtures.mjs';
import { activityCsv, summarizeActivity } from './activity.mjs';

const workspace = document.querySelector('#workspace');
const queue = document.querySelector('#queue-results');
const queueSearch = document.querySelector('#queue-search');
const storageKey = 'klinika-orl-demo-v1';
mountLanguage(() => {
  if (!clinicMode || clinic || startupError) refreshLanguage();
});
const clinicMode = Boolean(document.querySelector('meta[name="orl-clinic"]'));
let clinic;
let clinicRequest;
let startupError;
if (clinicMode) {
  const client = await import('./clinic-client.mjs');
  clinicRequest = client.clinicRequest;
  try {
    clinic = await client.openClinic();
  } catch (error) {
    if (error.status === 401) location.replace('/account');
    startupError = error;
  }
}
const visits = clinicMode ? [] : sampleVisits;
const demoDay = clinicMode ? new Intl.DateTimeFormat('sv-SE', {
  timeZone: 'Europe/Belgrade', year: 'numeric', month: '2-digit', day: '2-digit',
}).format(new Date()) : fixtureDay;
const tabs = [['ekzaminimi', 'Ekzaminimi'], ['diagnozat', 'Diagnozat'], ['plani', 'Plani'], ['rezultatet', 'Rezultatet'], ['raporti', 'Raporti'], ['historiku', 'Historiku']];
const directories = ['paneli', 'profili', 'terminet', 'pacientet', 'kartela', 'regjistrimi', 'arkivi', 'aktiviteti', 'radha-e-rezultateve', 'arka'];
const sides = [['ad', 'Djathtas', 'AD'], ['as', 'Majtas', 'AS']];
const treatmentFields = [['therapy', 'Terapia'], ['recommendations', 'Rekomandimet'], ['followUp', 'Kontrolli i radhës']];
const referralFields = [['referralTo', 'Shërbimi pritës'], ['referralReason', 'Arsyeja e udhëzimit']];
const certificateFields = [['certificatePurpose', 'Qëllimi dhe teksti për vërtetimin']];
const certificateKinds = [
  ['pushim', 'Raport për pushim mjekësor'], ['pune', 'Vërtetim për punë'], ['shkolle', 'Vërtetim për shkollë'],
  ['sport', 'Vërtetim për aktivitet sportiv'], ['mjekesor', 'Vërtetim mjekësor'], ['referim', 'Udhëzim te specialisti'],
  ['patente', 'Vërtetim për patentë shoferi'], ['patente-orl', 'Vërtetim ORL për patentë shoferi'],
  ['zhurme', 'Vërtetim i audiometrisë për punë në zhurmë'],
];
const specializedLinks = [
  ['receta', 'Receta'], ['pushim', 'Vërtetim'], ['referim', 'Udhëzim'], ['analizat', 'Fleta e analizave'],
  ['patente-orl', 'Vërtetim ORL për patentë'], ['zhurme', 'Audiometria për punë në zhurmë'],
];
const fitnessChoices = ['I/e aftë', 'I/e aftë me kufizime', 'I/e paaftë'];
const followUpIntervals = [
  ['Pa kontrollë', 0], ['pas 3 ditësh', 3], ['pas 1 jave', 7], ['pas 2 javësh', 14],
  ['pas 1 muaji', 0, 1], ['pas 3 muajsh', 0, 3], ['pas 6 muajsh', 0, 6], ['pas 1 viti (kontrolli vjetor)', 0, 12],
];
const examShortcuts = [
  ['Otit medial akut', ['veshet', 'timpanometria']], ['Otit i jashtëm akut', ['veshet']],
  ['Otit seroz (OME) te fëmija', ['ankesat', 'veshet', 'timpanometria']], ['Tapë cerumeni', ['veshet', 'procedurat']],
  ['Sinusit akut', ['ankesat', 'hunda']], ['Rinit alergjik', ['hunda', 'pyetesoret']],
  ['Faringjit / tonsilit', ['fyti', 'faringjiti']], ['Epistaksë', ['hunda', 'procedurat']],
  ['Vertigo pozicionale (BPPV)', ['vestibulari', 'procedurat']], ['Ngjirje e zërit', ['ankesat', 'laringu', 'pyetesoret']],
  ['Rënie e dëgjimit', ['ankesat', 'audiometria', 'timpanometria']],
];
const perforationStates = {
  '': 'Pa shënim',
  present: 'U vërejt',
  absent: 'Nuk u vërejt',
  'not-assessed': 'Nuk u vlerësua',
};
const quadrants = [
  ['upper-front', 'Përpara lart'], ['upper-back', 'Prapa lart'],
  ['lower-front', 'Përpara poshtë'], ['lower-back', 'Prapa poshtë'],
];
let filter = 'all';
let memory = clinic?.store ?? {};
let storageError = false;
let savingClinic = false;
let activeVisit;
let activeDraft;

function escape(text = '') {
  return String(text).replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
}

function readStore() {
  if (clinicMode) return memory;
  if (storageError && Object.keys(memory).length) return memory;
  try {
    const raw = localStorage.getItem(storageKey);
    const store = raw ? JSON.parse(raw) : {};
    if (!store || typeof store !== 'object' || Array.isArray(store)) throw new Error('Invalid demo data');
    return store;
  } catch {
    storageError = true;
    return memory;
  }
}

function draftFor(visit, store = readStore()) {
  return { fields: visit.seed ?? {}, diagnoses: [], finalizedAt: '', ...store[visit.id] };
}

function allVisits(store = readStore()) {
  return [...visits.map((visit) => ({ ...visit, day: demoDay })), ...(store.appointments ?? [])]
    .map((visit) => ({ ...visit, ...store.chartNotes?.[visit.patientId] }));
}

function allPatients(store = readStore()) {
  return [...visits, ...(store.patients ?? [])].map((patient) => ({ ...patient, ...store.chartNotes?.[patient.patientId] }));
}

function visitReason(visit) {
  return visits.some(({ id }) => id === visit.id) ? t(visit.reason) : visit.reason;
}

function sideLabel(label, name) {
  return language === 'en' ? t(label) + ', ' + t(name).toLowerCase() : label + ' ' + name.toLowerCase();
}

function chronological(a, b) {
  return (a.day + a.time).localeCompare(b.day + b.time);
}

function storedBirthDate(day) {
  return day.split('-').reverse().join('.');
}

function dateLabel(day) {
  return language === 'en' && isDay(day) ? longDates.en.format(new Date(day)) : storedBirthDate(day);
}

function birthLabel(value) {
  const iso = value.split('.').reverse().join('-');
  return language === 'en' && isDay(iso) ? dateLabel(iso) : value;
}

const longDates = Object.fromEntries(['sq', 'en'].map((locale) =>
  [locale, new Intl.DateTimeFormat(locale === 'en' ? 'en-GB' : 'sq', { dateStyle: 'long', timeZone: 'UTC' })]));

function isDay(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(value);
  return !Number.isNaN(date.valueOf()) && date.toISOString().slice(0, 10) === value;
}

function patientRoute(patientId) {
  return '#' + new URLSearchParams({ faqe: 'kartela', pacienti: patientId });
}

function agendaRoute(day, patientId = '') {
  return '#' + new URLSearchParams({ faqe: 'terminet', dita: day, pacienti: patientId });
}

function visitFollowUpDate(visit, followUp) {
  const [, days, months] = followUpIntervals.find(([label]) => label === followUp) ?? followUpIntervals[0];
  const date = new Date(visit.day);
  if (months) {
    const day = date.getUTCDate();
    date.setUTCDate(1);
    date.setUTCMonth(date.getUTCMonth() + months);
    const lastDay = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 0)).getUTCDate();
    date.setUTCDate(Math.min(day, lastDay));
  } else {
    date.setUTCDate(date.getUTCDate() + days);
  }
  return date.toISOString().slice(0, 10);
}

function updateDraft(change, requirePersistence = false, changeStore = (value) => value) {
  const store = readStore();
  const draft = draftFor(activeVisit, store);
  if (draft.finalizedAt) {
    render();
    return false;
  }
  const next = change(draft);
  const nextStore = changeStore({ ...store, [activeVisit.id]: next }, next);
  if (clinic) {
    if (requirePersistence) return saveStoredData(nextStore, document.querySelector('#visit-error'));
    memory = nextStore;
    activeDraft = next;
    clinic.stage(nextStore);
    return true;
  }
  try {
    localStorage.setItem(storageKey, JSON.stringify(nextStore));
    storageError = false;
  } catch {
    storageError = true;
    if (requirePersistence) {
      document.querySelector('#visit-error').textContent = t('Vizita mbetet e hapur. Shfletuesi nuk mund ta ruante përfundimin. Provo përsëri.');
      return false;
    }
  }
  memory = nextStore;
  activeDraft = next;
  return true;
}

function route(id, page = 'ekzaminimi', group = '', report = '', fieldKey = '') {
  return '#' + new URLSearchParams(Object.fromEntries(
    Object.entries({ vizita: id, faqe: page, fusha: group, dokumenti: report, te: fieldKey }).filter(([, value]) => value),
  ));
}

function currentRoute() {
  const params = new URLSearchParams(location.hash.slice(1));
  const day = params.get('dita') ?? '';
  return {
    id: params.get('vizita') ?? visits[0]?.id,
    page: params.get('faqe') ?? (clinicMode ? 'paneli' : 'ekzaminimi'),
    group: params.get('fusha') ?? 'veshet',
    report: params.get('dokumenti') ?? 'orl',
    day: isDay(day) ? day : demoDay,
    patientId: params.get('pacienti') ?? '',
  };
}

function icon(name) {
  const paths = {
    calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M8 3v4m8-4v4M3 10h18"/>',
    person: '<circle cx="12" cy="8" r="3"/><path d="M5 21v-2a7 7 0 0 1 14 0v2"/>',
    report: '<path d="M6 3h8l4 4v14H6zM14 3v5h4M9 12h6m-6 4h6"/>',
    arrow: '<path d="M5 12h14m-6-6 6 6-6 6"/>',
    ear: '<path d="M6 9a6 6 0 1 1 12 0c0 4-4 5-4 8a3 3 0 0 1-6 0m1-8a3 3 0 0 1 6 0c0 2-3 2-3 4"/>',
    clock: '<circle cx="12" cy="12" r="8"/><path d="M12 8v4l3 2"/>',
    alert: '<path d="M12 3 2 20h20L12 3zm0 6v4m0 3v.5"/>',
    check: '<path d="m5 12 4 4L19 6"/>',
    list: '<path d="M9 6h11M9 12h11M9 18h11M4 6h.5M4 12h.5M4 18h.5"/>',
    vial: '<path d="M8 3h8m-7 0v6l-4 8a3 3 0 0 0 2.7 4h8.6a3 3 0 0 0 2.7-4l-4-8V3M7 14h10"/>',
    payment: '<rect x="3" y="6" width="18" height="12" rx="2"/><path d="M3 10h18m-14 4h3"/>',
  };
  return html`<svg class="icon" aria-hidden="true" viewBox="0 0 24 24">${paths[name]}</svg>`;
}

function initials(name) {
  return name.split(' ').map((word) => word[0]).join('');
}

function renderQueue() {
  const { id, page, day: scheduleDay } = currentRoute();
  const store = readStore();
  const booked = allVisits(store);
  const day = page === 'terminet' ? scheduleDay : booked.find((visit) => visit.id === id)?.day ?? demoDay;
  document.querySelector('#queue-day').textContent = dateLabel(day);
  const term = queueSearch.value.trim().toLocaleLowerCase('sq');
  const entries = booked.filter((visit) => {
    const closed = Boolean(draftFor(visit, store).finalizedAt);
    const matches = (visit.name + ' ' + visit.patientId + ' ' + visit.birth + ' ' + birthLabel(visit.birth)).toLocaleLowerCase('sq').includes(term);
    return visit.day === day && matches && (filter === 'all' || (filter === 'done' ? closed : !closed));
  }).sort(chronological);
  queue.innerHTML = entries.length ? entries.map((visit) => {
    const draft = draftFor(visit, store);
    const closed = draft.finalizedAt;
    const active = visit.id === id && !directories.includes(page);
    return html`<a class="queue-row" href="${route(visit.id, closed ? 'raporti' : 'ekzaminimi')}" ${active ? 'aria-current="true"' : ''}>
      <span class="queue-time">${visit.time}</span><span class="queue-copy"><strong>${escape(visit.name)}</strong><small>${visit.patientId} / ${escape(birthLabel(visit.birth))}</small><small>${closed ? t('Përfunduar') : draft.diagnoses.length ? t('Draft në punë') : t(visit.type)}</small></span>
      ${active ? icon('arrow') : ''}</a>`;
  }).join('') : html('<p class="queue-empty">S’u gjet asnjë vizitë. Ndryshoni filtrin ose kërkimin.</p>');
  for (const control of document.querySelectorAll('[data-filter]')) {
    control.setAttribute('aria-pressed', String(control.dataset.filter === filter));
  }
}

function field(key, label, placeholder = '', multiline = false, accessibilityLabel = label) {
  const current = activeDraft.fields[key];
  const value = escape(key === 'complaint' && current === activeVisit.seed?.complaint ? t(current) : current);
  const attr = `id="f-${key}" data-field="${key}" aria-label="${escape(t(accessibilityLabel))}" placeholder="${escape(t(placeholder))}" ${activeDraft.finalizedAt ? 'readonly' : ''}`;
  const control = multiline ? html`<textarea ${attr} rows="3">${value}</textarea>` : html`<input type="text" ${attr} value="${value}">`;
  return html`<label class="field" for="f-${key}"><span>${escape(t(label))}</span>${control}</label>`;
}

function choices(key, label, options, accessibilityLabel = label) {
  const selected = activeDraft.fields[key] ?? '';
  const values = ['', ...options];
  if (selected && !values.includes(selected)) values.push(selected);
  return html`<label class="field"><span>${escape(t(label))}</span><select id="f-${key}" data-field="${key}"
    aria-label="${escape(t(accessibilityLabel))}" ${activeDraft.finalizedAt ? 'disabled' : ''}>
    ${values.map((value) => html`<option value="${escape(value)}" ${selected === value ? 'selected' : ''}>${escape(options.includes(value) ? t(value) : value || '—')}</option>`).join('')}
  </select></label>`;
}

function examControl(key, label, type, accessibilityLabel = label) {
  return Array.isArray(type) ? choices(key, label, type, accessibilityLabel) :
    field(key, label, 'Shëno gjetjet', type !== 'text', accessibilityLabel);
}

function percentField(side, name) {
  const key = side + '-perforation-percent';
  return html`<label class="field"><span>Perforimi (% e membranës)</span>
    <input type="number" min="0" max="100" step="any" id="f-${key}" data-field="${key}" aria-label="Përqindja e perforimit ${t(name).toLowerCase()}"
      value="${escape(activeDraft.fields[key])}" ${activeDraft.finalizedAt ? 'readonly' : ''}></label>`;
}

function perforationEditor(side, name) {
  const key = side + '-perforation-status';
  const selected = activeDraft.fields[key] ?? '';
  const locked = activeDraft.finalizedAt ? 'disabled' : '';
  return html`<label class="field"><span>Perforimi</span>
    <select data-field="${key}" aria-label="Perforimi ${t(name).toLowerCase()}" ${locked}>
      ${Object.entries(perforationStates).map(([value, label]) => html`<option value="${value}" ${selected === value ? 'selected' : ''}>${escape(t(label))}</option>`).join('')}
    </select></label>
    ${percentField(side, name)}
    ${choices(side + '-perforation-location', 'Vendi i perforimit', earOptions.location, sideLabel('Vendi i perforimit', name))}
    <fieldset id="${side}-quadrants" class="quadrant-field" ${selected === 'present' ? '' : 'hidden'}>
      <legend>Kuadrantet e prekura</legend>
      <p class="subtle">Skemë orientuese e membranës. Zgjidh zonën e vërejtur.</p>
      <div class="ear-map">
      ${membraneDiagram(side)}
      <div class="quadrant-grid">
      ${membraneQuadrants(side).map(([quadrant, label]) => {
        const fieldKey = side + '-quadrant-' + quadrant;
        return html`<label class="quadrant-option"><input type="checkbox" data-field="${fieldKey}" aria-label="${t(name)}, ${t(label).toLowerCase()}"
          ${activeDraft.fields[fieldKey] === 'yes' ? 'checked' : ''} ${locked}><span>${escape(t(label))}</span></label>`;
      }).join('')}
      </div></div>
    </fieldset>`;
}

function membraneQuadrants(side) {
  return side === 'as' ? quadrants : [quadrants[1], quadrants[0], quadrants[3], quadrants[2]];
}

function membraneDiagram(side, selected = []) {
  const paths = [
    'M110 110H20A90 90 0 0 1 110 20Z',
    'M110 110V20A90 90 0 0 1 200 110Z',
    'M110 110V200A90 90 0 0 1 20 110Z',
    'M110 110H200A90 90 0 0 1 110 200Z',
  ];
  return html`<svg class="membrane" viewBox="0 0 220 220" aria-hidden="true">
    <circle class="membrane-rim" cx="110" cy="110" r="96"/>
    ${paths.map((path, index) => html`<path class="membrane-region region-${index + 1}${selected.includes(index) ? ' marked' : ''}" d="${path}"/>`).join('')}
    <path class="membrane-landmark" d="M99 47c5 10 13 20 16 32l-5 31" ${side === 'as' ? 'transform="translate(220 0) scale(-1 1)"' : ''}/>
    <circle class="membrane-center" cx="110" cy="110" r="4"/>
    <text class="membrane-orient" x="7" y="114" text-anchor="middle">${side === 'ad' ? 'P' : 'A'}</text>
    <text class="membrane-orient" x="213" y="114" text-anchor="middle">${side === 'ad' ? 'A' : 'P'}</text>
  </svg>`;
}

function examSection(group, expandedByTemplate = false) {
  const [, title, description] = groups.find(([key]) => key === group) ?? examSections.find(([key]) => key === group) ?? groups[0];
  let content = '';
  if (group === 'veshet') {
    content = html`<div class="laterality">${sides.map(([side, name, abbreviation], index) => html`<section class="ear">
      <header>${icon('ear')}<h3>${t(index ? 'Veshi i majtë' : 'Veshi i djathtë')}</h3><span>${abbreviation}</span></header>
      <div class="ear-fields">
      ${activeDraft.finalizedAt ? '' : html`<button type="button" class="button outline ear-normal" data-normal-ear="${side}" aria-label="Shëno otoskopinë normale ${t(name).toLowerCase()}">Normale</button>`}
      ${earFields.map(([key, label, ...names]) => {
        if (key === 'perforation') return perforationEditor(side, name) + field(side + '-' + key, label, '', false, names[index]);
        return choices(side + '-' + key, label, earOptions[key], names[index]);
      }).join('')}
      ${field(side + '-ear-notes', 'Shënime të tjera për veshin', 'Shëno gjetjet', true, sideLabel('Shënime për veshin', name))}</div>
      </section>`).join('')}</div><div class="single-line">${choices('weber', 'Weber', earOptions.weber)}</div>`;
  } else if (group === 'audiometria') {
    content = audiometry();
  } else if (group === 'timpanometria') {
    content = html`<div id="tymp-trace">${tympanogram()}</div>
      <div class="laterality">${sides.map(([side, name, abbreviation]) => html`<section class="ear"><header>
      ${icon('ear')}<h3>${escape(t(name))}</h3><span>${abbreviation}</span></header><div class="ear-fields">
      ${examFields[group].map(([key, label, type]) => examControl(side + '-' + key, label, type, sideLabel(label, name))).join('')}
      ${field(side + '-trace', 'Matjet (daPa; mL)', '−200; 0,2\n0; 0,9\n200; 0,3', true, sideLabel('Matjet e timpanogramit', name))}
      </div></section>`).join('')}</div>`;
  } else if (group === 'fotot') {
    content = photoEditor();
  } else if (group === 'pajisjet') {
    content = entHistory();
  } else {
    content = html`<div class="form-grid">${examFields[group].map(([key, label, type]) => examControl(key, label, type)).join('')}</div>`;
  }
  if (expandedByTemplate) {
    return html`<details open class="exam-directory template-section" data-template-section="${group}">
      <summary>${escape(t(title))}</summary><div class="content-section">${description ? html`<p class="subtle">${escape(t(description))}</p>` : ''}${content}</div></details>`;
  }
  return html`<section class="content-section"><h2>${escape(t(title))}</h2>${description ? html`<p class="subtle">${escape(t(description))}</p>` : ''}${content}</section>`;
}

function exam(group) {
  const templateSections = [...new Set((activeDraft.templates ?? []).flatMap((index) => examShortcuts[index][1]))];
  return html`<form id="exam-search" class="exam-search" role="search" aria-label="Kërko në ekzaminim">
    <label class="field"><span>Gjej një fushë ose seksion</span><input type="search" name="query" placeholder="P.sh. Rinne ose Timpanometria" autocomplete="off"></label>
    <ul id="exam-matches" class="directory-list" hidden></ul><p id="exam-search-status" class="sr-only" role="status"></p>
  </form><section class="complaint">${field('complaint', 'Ankesa dhe anamneza', 'Përshkruaj arsyen dhe historikun e ankesës', true)}
  <details class="exam-shortcuts" ${activeDraft.templates?.length ? 'open' : ''}><summary>Shabllonet ORL</summary>
    <div class="exam-nav">
      ${examShortcuts
        .map(([label], index) => html`<button type="button" class="button outline" data-orl-template="${index}"
          aria-pressed="${Boolean(activeDraft.templates?.includes(index))}" ${activeDraft.finalizedAt ? 'disabled' : ''}>${escape(t(label))}</button>`).join('')}
    </div>
    ${activeDraft.templates?.length ? html('<p class="subtle">Kontrollo tekstin në anamnezë, diagnozë dhe plan. Kliko sërish një shabllon për ta hequr.</p>') : ''}</details></section>
  <nav class="exam-nav" aria-label="Shkurtoret e ekzaminimit">${groups.map(([key, label]) => html`<a ${key === group ? 'aria-current="page"' : ''} href="${route(activeVisit.id, 'ekzaminimi', key)}">${escape(t(label))}</a>`).join('')}</nav>
  <details class="exam-directory" ${groups.some(([key]) => key === group) ? '' : 'open'}>
    <summary>Të gjitha seksionet ORL</summary>
    <nav aria-label="Seksionet ORL">${examSections.map(([key, label]) =>
      html`<a ${key === group ? 'aria-current="page"' : ''} href="${route(activeVisit.id, 'ekzaminimi', key)}">${escape(t(label))}</a>`,
    ).join('')}</nav>
    <a class="button outline" href="${route(activeVisit.id, 'raporti')}">Raporti ORL A4</a>
  </details>
  ${examSection(group)}${templateSections.filter((key) => key !== group).map((key) => examSection(key, true)).join('')}`;
}

function bindExamSearch() {
  const form = workspace.querySelector('#exam-search');
  if (!form) return;
  const list = form.querySelector('#exam-matches');
  const normalize = (text) => text.normalize('NFD').replace(/\p{M}/gu, '').toLocaleLowerCase('sq').trim();
  const entries = [
    ...examSections.map(([group, label]) => [label, 'Ekzaminimi', route(activeVisit.id, 'ekzaminimi', group)]),
    ...Object.entries(examFields).flatMap(([group, fields]) =>
      fields.flatMap(([key, label]) => group === 'timpanometria'
        ? sides.map(([side, name]) => [sideLabel(label, name), 'Timpanometria', route(activeVisit.id, 'ekzaminimi', group, '', side + '-' + key)])
        : [[label, examSections.find(([id]) => id === group)[1], route(activeVisit.id, 'ekzaminimi', group, '', key)]]),
    ),
    ...sides.flatMap(([side, , abbreviation], index) => earFields.map(([key, , ...names]) =>
      [names[index], t('Veshët /') + ' ' + abbreviation, route(activeVisit.id, 'ekzaminimi', 'veshet', '', side + '-' + key)],
    )),
    ['Diagnozat / ICD-10', 'Vizita', route(activeVisit.id, 'diagnozat')],
    ['Raporti ORL A4', 'Vizita', route(activeVisit.id, 'raporti')],
    ['Rezultatet dhe analizat', 'Vizita', route(activeVisit.id, 'rezultatet')],
    ...[...treatmentFields, ...referralFields].map(([key, label]) => [label, 'Plani', route(activeVisit.id, 'plani', key)]),
  ];
  function search() {
    const terms = normalize(form.elements.query.value).split(/\s+/).filter(Boolean);
    const matches = terms.length ? entries.filter(([label, group]) => terms.every((term) => normalize(t(label) + ' ' + t(group) + ' ' + label + ' ' + group).includes(term))).slice(0, 8) : [];
    list.hidden = !terms.length;
    list.innerHTML = matches.length ? matches.map(([label, group, href]) => html`<li><a href="${href}"><span><strong>${escape(t(label))}</strong><small>${escape(t(group))}</small></span></a></li>`).join('') :
      html('<li class="empty-inline">Nuk u gjet asnjë fushë.</li>');
    form.querySelector('#exam-search-status').textContent = terms.length ? `${matches.length} ${t(t('rezultate'))}` : '';
  }
  form.addEventListener('input', search);
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    list.querySelector('a')?.click();
  });
  list.addEventListener('click', (event) => {
    const link = event.target.closest('a');
    if (link?.hash === location.hash) document.getElementById('f-' + new URLSearchParams(link.hash.slice(1)).get('te'))?.focus();
  });
}

function entHistory() {
  const records = readStore().entHistory?.[activeVisit.patientId] ?? [];
  return entHistoryForms.map(({ key, title, action, fields }) => html`<section class="result-record">
    <h3>${escape(t(title))}</h3>
    ${records.filter((record) => record.group === key).map((record) => html`<dl class="report-fields result-note">${fields.map(([field, label, type]) =>
      record.values[field] ? html`<div><dt>${escape(t(label))}</dt><dd>${type === 'date' ? dateLabel(record.values[field]) : escape((Array.isArray(type) || type === 'checkbox') ? t(record.values[field]) : record.values[field])}</dd></div>` : '',
    ).join('')}</dl>`).join('')}
    ${activeDraft.finalizedAt ? '' : html`<details class="exam-shortcuts"><summary>${escape(t(action))}</summary><form data-ent-history="${key}">
      <div class="form-grid">${fields.map(([field, label, type]) => {
        const name = `name="${field}"`;
        if (type === 'checkbox') return html`<label class="visit-checkbox"><input type="checkbox" ${name} value="Po">${escape(t(label))}</label>`;
        const required = field === 'kind' || field === 'date' ? 'required' : '';
        const control = Array.isArray(type) ? html`<select ${name} aria-label="${escape(t(label))}" ${required}>
          <option value="">—</option>${type.map((option) => html`<option value="${escape(option)}">${escape(t(option))}</option>`).join('')}</select>` :
          type === 'textarea' ? html`<textarea ${name} rows="2" maxlength="1200"></textarea>` : html`<input type="${type}" ${name} maxlength="180" ${required}>`;
        return html`<label class="field"><span>${escape(t(label))}</span>${control}</label>`;
      }).join('')}</div>
      <p class="result-error input-error" role="alert"></p><button type="submit" class="button primary">${escape(t(action))}</button>
    </form></details>`}
  </section>`).join('');
}

function bindEntHistory() {
  for (const form of workspace.querySelectorAll('[data-ent-history]')) {
    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      const store = readStore();
      if (draftFor(activeVisit, store).finalizedAt) return;
      const { patientId } = activeVisit;
      const error = form.querySelector('.result-error');
      const definition = entHistoryForms.find(({ key }) => key === form.dataset.entHistory);
      const data = new FormData(form);
      const values = Object.fromEntries(definition.fields.map(([key]) => [key, data.get(key)?.trim() ?? '']));
      if (!values.kind || !isDay(values.date) || (values.next && !isDay(values.next))) {
        error.textContent = t('Zgjidh llojin dhe shkruaj një datë të vlefshme.');
        return;
      }
      const records = store.entHistory?.[patientId] ?? [];
      const entHistory = { ...store.entHistory, [patientId]: [...records, { group: definition.key, values }] };
      if (await saveStoredData({ ...store, entHistory }, error)) {
        render();
        const heading = workspace.querySelector('.editor h2');
        heading.setAttribute('tabindex', '-1');
        heading.focus();
      }
    });
  }
}

function audiometry() {
  return html`<p class="hint">Kliko grafikun e veshit për të shtuar një pikë. Kliko sërish të njëjtën pikë për ta fshirë.</p>
  <div id="audio-chart" class="audiogram-pair">${sides.map(([side, name, abbreviation]) =>
    html`<section class="audiogram-panel" data-audio-side="${side}" aria-labelledby="audiogram-${side}-title">
      <h3 id="audiogram-${side}-title">${escape(t(name))} (${abbreviation})</h3>
      ${activeDraft.finalizedAt ? '' : html`<fieldset class="audiogram-modes"><legend class="sr-only">Shënimi në grafik · ${t(name).toLowerCase()}</legend>
        ${audioTypes.map(([type, label]) => html`<label class="plot-mode ${side}"><input type="radio" name="audiogram-mode-${side}" value="${type}" ${type === 'air' ? 'checked' : ''}><span aria-hidden="true">${audioGlyph(side, type)}</span>${escape(t(label))}</label>`).join('')}
        <label><input type="checkbox" data-audio-mask aria-label="Me maskim (${abbreviation})">Me maskim</label>
      </fieldset>`}
      <div data-audiogram-plot>${chart(side)}</div>
    </section>`).join('')}</div>
  ${audiometryComparison()}
  <p class="hint">Në fushat më poshtë mund të shkruash 45, 45m (me maskim) ose 110nr (pa përgjigje).</p>
  <div class="audio-sides">${sides.map(([side, name, abbreviation]) =>
    html`<section class="audio-side" aria-labelledby="audio-${side}-title"><h3 id="audio-${side}-title">${escape(t(name))} (${abbreviation})</h3>
      ${audioTypes.map(([type, label]) => html`<fieldset class="thresholds"><legend>${escape(t(label))}</legend><div class="frequency-grid">
      ${(type === 'bone' ? boneFrequencies : frequencies).map((hz) => field(`${side}-${type}-${hz}`, `${hz} Hz`, '—', false, `${t(name)}, ${t(label)}, ${hz} Hz`)).join('')}
      </div></fieldset>`).join('')}<div class="form-grid">
      ${speechFields.map(([key, label]) => field(side + '-' + key, label, '', false, sideLabel(label, name))).join('')}
      </div></section>`).join('')}</div>
      <div class="form-grid single-line">${audioContextFields.map(([key, label, type]) => examControl(key, label, type)).join('')}</div>`;
}

function includedPhotos() {
  return (activeDraft.photos ?? []).filter((photo) => photo.inReport);
}

function photoFigure(photo) {
  const caption = [t(photo.side), photo.title || photo.name].filter(Boolean).join(' / ');
  return html`<figure class="exam-photo"><img src="${escape(photo.src)}" alt="${escape(caption)}"><figcaption>${escape(caption)}</figcaption></figure>`;
}

function photoEditor() {
  return html`<section class="exam-photos">
    ${activeDraft.finalizedAt ? '' : html`<div class="form-grid">
      <label class="field"><span>Ana e fotos</span><select id="photo-side" aria-label="Ana e fotos"><option value="">—</option>
        <option>Djathtas</option><option>Majtas</option><option>Të dyja anët</option></select></label>
      <label class="field"><span>Përshkrimi</span><input type="text" id="photo-title" maxlength="180"></label>
      </div><label class="visit-checkbox"><input type="checkbox" id="new-photo-report">Përfshi foton e re në raport</label>
      <label class="field"><span>${t(clinicMode ? 'Shto foto klinike (PNG, JPEG, WebP)' : 'Shto foto demonstrimi (PNG, JPEG, WebP)')}</span>
      <input type="file" id="photo-file" accept="image/png,image/jpeg,image/webp" aria-describedby="photo-help"></label>
      <p id="photo-help" class="subtle">Deri në 3 foto, secila deri në 400 KB.${clinicMode ? '' : ' ' + t('Përdor vetëm imazhe fiktive.')}</p>
      <p class="input-error" id="photo-error" role="alert"></p>`}
    ${(activeDraft.photos ?? []).map((photo) => html`<div class="photo-row">${photoFigure(photo)}
      ${activeDraft.finalizedAt ? html`<p class="subtle">${photo.inReport ? 'Në raport' : 'Vetëm në vizitë'}</p>` : html`<div class="photo-actions">
        <label><input type="checkbox" data-photo-report="${photo.id}" ${photo.inReport ? 'checked' : ''}> Në raport</label>
        <button type="button" class="button outline" data-photo-remove="${photo.id}">Hiq foton</button></div>`}
    </div>`).join('')}
    ${activeDraft.photos?.length ? '' : html('<p class="empty-inline">Nuk ka foto për këtë vizitë.</p>')}
  </section>`;
}

function bindPhotos() {
  const picker = document.querySelector('#photo-file');
  if (!picker) return;
  picker.addEventListener('change', () => {
    const file = picker.files[0];
    const error = document.querySelector('#photo-error');
    if (!file) return;
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type) || file.size > 400_000 || (activeDraft.photos?.length ?? 0) >= 3) {
      error.textContent = t('Zgjidh PNG, JPEG ose WebP deri në 400 KB. Mund të shtosh deri në 3 foto.');
      picker.value = '';
      return;
    }
    const reader = new FileReader();
    const metadata = { side: document.querySelector('#photo-side').value, title: document.querySelector('#photo-title').value.trim(),
      inReport: document.querySelector('#new-photo-report').checked };
    reader.addEventListener('error', () => { error.textContent = t('Fotoja nuk mund të lexohej.'); });
    reader.addEventListener('load', () => {
      if (!picker.isConnected) return;
      const photo = { id: crypto.randomUUID(), name: file.name, src: reader.result, ...metadata };
      if (updateDraft((draft) => ({ ...draft, photos: [...(draft.photos ?? []), photo].slice(0, 3) }))) render();
    });
    reader.readAsDataURL(file);
  });
  for (const input of workspace.querySelectorAll('[data-photo-report]')) {
    input.addEventListener('change', () => {
      if (updateDraft((draft) => ({ ...draft, photos: draft.photos.map((photo) =>
        photo.id === input.dataset.photoReport ? { ...photo, inReport: input.checked } : photo,
      ) }))) document.querySelector('#save-status').textContent = saveMessage();
    });
  }
  for (const button of workspace.querySelectorAll('[data-photo-remove]')) {
    button.addEventListener('click', () => {
      if (updateDraft((draft) => ({ ...draft, photos: draft.photos.filter((photo) => photo.id !== button.dataset.photoRemove) }))) {
        render();
        document.querySelector('#photo-file')?.focus();
      }
    });
  }
}

function comparableThreshold(raw) {
  const value = raw?.trim();
  if (!value) return 'Pa matje';
  if (value.toUpperCase() === 'NR') return 'NR';
  return parseAudiometry(value) === null ? 'Vlerë e pavlefshme' : value;
}

function comparisonRows(previousFields) {
  const compared = thresholdEntries().flatMap(([key, label]) => {
    const previous = comparableThreshold(previousFields[key]);
    const current = comparableThreshold(activeDraft.fields[key]);
    return previous === 'Pa matje' && current === 'Pa matje' ? [] : [[label, previous, current]];
  });
  return compared.map(([label, previous, current]) =>
    html`<tr><td>${escape(t(label))}</td><td>${escape(t(previous))}</td><td>${escape(t(current))}</td></tr>`,
  ).join('');
}

function priorAudiometry(store = readStore()) {
  const keys = thresholdEntries().map(([key]) => key);
  return allVisits(store).filter((visit) => {
    if (visit.patientId !== activeVisit.patientId || chronological(visit, activeVisit) >= 0) return false;
    const draft = draftFor(visit, store);
    return draft.finalizedAt && keys.some((key) => {
      const value = comparableThreshold(draft.fields[key]);
      return value !== 'Pa matje' && value !== 'Vlerë e pavlefshme';
    });
  }).sort((a, b) => chronological(b, a))[0];
}

function audiometryComparison() {
  const store = readStore();
  const visit = priorAudiometry(store);
  if (!visit) return html('<p class="empty-inline prior-audio">Nuk ka audiometri të mëparshme nga vizitat e përfunduara.</p>');
  const previousFields = draftFor(visit, store).fields;
  return html`<details class="audio-comparison">
    <summary>Krahaso me audiometrinë e mëparshme</summary>
    <div class="section-head comparison-note"><p class="subtle">Pragjet në dB HL. NR: pa përgjigje.</p>
      <a class="button outline" href="${route(visit.id, 'raporti', '', 'audio')}">Hap raportin e mëparshëm</a></div>
    <div id="audio-overlay">${audiogramPair(previousFields)}</div>
    <table class="activity-table">
      <caption class="sr-only">Krahasimi i pragjeve të audiometrisë</caption>
      <thead><tr><th scope="col">Matja</th><th scope="col">Më parë<br>${dateLabel(visit.day)}</th><th scope="col">Tani<br>${dateLabel(activeVisit.day)}</th></tr></thead>
      <tbody id="audio-comparison-values" data-prior-visit="${visit.id}">${comparisonRows(previousFields)}</tbody>
    </table></details>`;
}

const frequencyX = (hz) => 54 + Math.log2(hz / 125) * (290 / 6);
const thresholdY = (db) => 15 + (db + 10) * 1.22;

function audioGlyph(side, type, masked = false) {
  if (type === 'air') return side === 'ad' ? (masked ? '△' : '○') : (masked ? '□' : '×');
  return side === 'ad' ? (masked ? '[' : '‹') : (masked ? ']' : '›');
}

function audiogramPair(previousFields) {
  return html`<div class="audiogram-pair">${sides.map(([side, name, abbreviation]) =>
    html`<section class="audiogram-panel"><h3>${escape(t(name))} (${abbreviation})</h3>${chart(side, previousFields)}</section>`
  ).join('')}</div>`;
}

function chart(side, previousFields) {
  const datasets = previousFields ? [[previousFields, true], [activeDraft.fields, false]] : [[activeDraft.fields, false]];
  const points = datasets.flatMap(([fields, prior]) => audioTypes.map(([type]) => ({
    type, prior,
    points: frequencies.flatMap((hz) => {
      const raw = fields[`${side}-${type}-${hz}`]?.trim();
      const value = parseAudiometry(raw);
      return value?.level == null ? [] : [[frequencyX(hz), thresholdY(value.level), value]];
    }),
  }))).filter((series) => series.points.length);
  return html`<figure class="chart measurement-chart"><svg viewBox="0 0 375 216" aria-hidden="true">
    <text x="54" y="10">dB HL</text><text x="358" y="211" text-anchor="end">Hz</text>
    ${[-10, 0, 20, 40, 60, 80, 100, 120].map((db) => {
      const y = thresholdY(db);
      return html`<path class="gridline" d="M54 ${y}h290"/><text x="45" y="${y + 4}" text-anchor="end">${db}</text>`;
    }).join('')}
    ${frequencies.map((hz) => html`<path class="gridline" d="M${frequencyX(hz)} 15v159"/>
      ${hz === 3000 || hz === 6000 ? '' : html`<text x="${frequencyX(hz)}" y="195" text-anchor="middle">${hz}</text>`}`).join('')}
    ${points.map(({ type, prior, points: series }) => series.map(([x, y, value]) => {
      const isRight = side === 'ad';
      const glyph = audioGlyph(side, type, value.masked);
      return html`<g><text class="audio-symbol ${side}${prior ? ' previous-point' : ''}" x="${x}" y="${y}" text-anchor="middle" dominant-baseline="central">${prior ? '◇' : glyph}</text>
        ${value.noResponse && !prior ? html`<text class="audio-symbol ${side}" x="${x + (isRight ? -7 : 7)}" y="${y + 12}" text-anchor="middle">${isRight ? '↙' : '↘'}</text>` : ''}</g>`;
    }).join('')).join('')}
    </svg><figcaption>${previousFields ? t('Rombi shënon matjen e mëparshme. Tabela e dallon anën dhe llojin.') :
      `${t('Ajër')} ${audioGlyph(side, 'air')} ${t('· Kockë')} ${audioGlyph(side, 'bone')} ${t('· Me maskim')} ${audioGlyph(side, 'air', true)} ${audioGlyph(side, 'bone', true)} ${t('· Shigjeta: pa përgjigje.')}`}
    ${points.length ? '' : html('<span class="legend">Grafiku pret pragjet numerike të vizitës.</span>')}</figcaption></figure>`;
}

function parseTrace(raw = '') {
  const lines = raw.trim() ? raw.trim().split(/\r?\n/) : [];
  const points = [];
  const pressures = new Set();
  for (const line of lines) {
    const match = line.trim().match(/^([−+-]?\d{1,7}(?:[.,]\d{1,6})?)\s*;\s*([+-]?\d{1,7}(?:[.,]\d{1,6})?)$/);
    if (!match || lines.length > 500) return null;
    const pressure = Number(match[1].replace('−', '-').replace(',', '.'));
    const volume = Number(match[2].replace(',', '.'));
    if (!Number.isFinite(pressure) || !Number.isFinite(volume) || pressures.has(pressure)) return null;
    pressures.add(pressure);
    points.push([pressure, volume]);
  }
  return points.sort((a, b) => a[0] - b[0]);
}

function tympanogram() {
  const channels = sides.map(([side, name]) => ({ side, name, points: parseTrace(activeDraft.fields[side + '-trace']) }));
  const values = channels.flatMap(({ points }) => points ?? []);
  const pressureMin = Math.min(-300, ...values.map(([pressure]) => pressure));
  const pressureMax = Math.max(200, ...values.map(([pressure]) => pressure));
  const volumeMin = Math.min(0, ...values.map(([, volume]) => volume));
  const volumeMax = Math.max(1, ...values.map(([, volume]) => volume));
  const x = (pressure) => 54 + (pressure - pressureMin) / (pressureMax - pressureMin) * 290;
  const y = (volume) => 175 - (volume - volumeMin) / (volumeMax - volumeMin) * 153;
  const ticks = (min, max) => Array.from({ length: 6 }, (_, index) => min + (max - min) * index / 5);
  const number = new Intl.NumberFormat(language, { maximumFractionDigits: 2, useGrouping: false });
  return html`<figure class="chart measurement-chart tympanogram"><svg viewBox="0 0 375 216" aria-hidden="true">
    <text x="15" y="14">mL</text><text x="358" y="213" text-anchor="end">daPa</text>
    ${ticks(volumeMin, volumeMax).map((value) => html`<path class="gridline" d="M54 ${y(value)}h290"/>
      <text x="45" y="${y(value) + 4}" text-anchor="end">${number.format(value)}</text>`).join('')}
    ${ticks(pressureMin, pressureMax).map((value) => html`<path class="gridline" d="M${x(value)} 22v153"/>
      <text x="${x(value)}" y="195" text-anchor="middle">${number.format(value)}</text>`).join('')}
    ${channels.map(({ side, points }) => points?.length ? html`<g class="trace ${side}">
      <polyline points="${points.map(([p, v]) => `${x(p)},${y(v)}`).join(' ')}"/>
      ${points.map(([p, v]) => html`<circle cx="${x(p)}" cy="${y(v)}" r="3"/>`).join('')}</g>` : '').join('')}
    </svg><figcaption>Vijë e plotë: djathtas (AD). Vijë e ndërprerë: majtas (AS). Grafik nga pikat e futura.</figcaption>
    ${channels.filter(({ points }) => points === null).map(({ name }) => html`<p class="input-error">${t(name)}: përdor një rresht për çdo çift daPa; mL me presione të ndryshme.</p>`).join('')}
    </figure>`;
}

function parseAudiometry(raw) {
  if (/^nr$/i.test(raw ?? '')) return { level: null, noResponse: true, masked: false };
  const match = raw?.match(/^(-?\d+(?:[.,]\d+)?)(m)?(nr)?$/i);
  if (!match) return null;
  const level = Number(match[1].replace(',', '.'));
  return level >= -10 && level <= 120 ? { level, masked: Boolean(match[2]), noResponse: Boolean(match[3]) } : null;
}

function diagnosisLabel(entry) {
  const original = codes.find(([code]) => code === entry.code)?.[1];
  return original && original === entry.label ? t(original) : entry.label;
}

function diagnosisList(allowEdit = false) {
  if (!activeDraft.diagnoses.length) return html('<p class="empty-inline">Ende s’ka diagnoza të shënuara.</p>');
  return html`<ul class="clinical-list">${activeDraft.diagnoses.map((entry, index) => html`<li>
    <div><strong>${escape(diagnosisLabel(entry))}</strong><small>${escape([entry.code, t(entry.side), t(entry.certainty)].filter(Boolean).join(' / '))}</small></div>
    ${allowEdit ? html`<button class="button quiet" data-remove="${index}" aria-label="Hiq ${escape(diagnosisLabel(entry))}">Hiq</button>` : ''}</li>`).join('')}</ul>`;
}

function diagnoses() {
  return html`<section class="content-section"><h2>Diagnozat e vizitës</h2>${diagnosisList(!activeDraft.finalizedAt)}
    ${activeDraft.finalizedAt ? '' : html`<form id="diagnosis-form" class="diagnosis-form">
      <label class="field"><span>Kërko diagnozën</span><input id="code-search" type="search" placeholder="Shkruaj kodin ICD-10 ose emrin"></label>
      <div id="code-results" class="code-results" role="group" aria-label="Rezultatet e kërkimit"></div>
      <p id="chosen-code" class="subtle" role="status">${t(clinicMode ? 'Katalog i kufizuar ICD-10. Mund të shkruash edhe diagnozën me tekst.' : 'Katalog demonstrues. Mund të shkruash edhe diagnozën me tekst.')}</p>
      <div class="form-grid">
        <label class="field"><span>Diagnoza me tekst</span><input name="custom" maxlength="180"></label>
        <label class="field"><span>Ana e diagnozës</span><select name="side"><option value="">Pa anë të shënuar</option><option>Djathtas</option><option>Majtas</option><option>Dyanësore</option></select></label>
        <label class="field"><span>Vlerësimi</span><select name="certainty"><option value="">Pa status të shënuar</option><option>E dyshuar</option><option>E konfirmuar</option></select></label>
      </div><div class="diagnosis-actions">
      <button class="button primary" type="submit">Shto diagnozën</button>
      <button class="button outline" type="button" data-clear-diagnosis hidden>Pastro draftin</button>
      </div>
    </form>`}
    ${activeDraft.fields.templateDiagnosis ? html`<div class="single-line">
       ${field('templateDiagnosis', 'Diagnozat e propozuara nga shablloni', 'Verifiko para regjistrimit', true)}</div>` : ''}
    <div class="single-line">${field('noDiagnosis', 'Arsyetimi kur s’ka diagnozë', 'Dokumento pse nuk është shënuar diagnozë', true)}</div>
    ${chartCheckbox('chartDiagnosis', 'Shto diagnozat te problemet aktive të pacientit pas përfundimit')}
  </section>`;
}

function chartCheckbox(key, label) {
  return html`<label class="visit-checkbox"><input type="checkbox" data-field="${key}"
    ${activeDraft.fields[key] === 'yes' ? 'checked' : ''} ${activeDraft.finalizedAt ? 'disabled' : ''}>${escape(t(label))}</label>`;
}

function plan() {
  return html`<section class="content-section"><h2>Plani i vizitës</h2>
    <div class="form-grid">
      ${field('assessment', 'Vlerësimi klinik', 'Përmbledh vlerësimin', true)}
      ${field('therapy', 'Terapia', 'Shëno terapinë e vendosur', true)}
      ${field('recommendations', 'Rekomandimet', 'Shëno këshillat për pacientin', true)}
      ${field('tests', 'Ekzaminime dhe udhëzime', 'Shëno kërkesat ose udhëzimet e vizitës', true)}
      ${field('followUp', 'Kontrolli i radhës', 'Shëno afatin dhe udhëzimet', true)}
      ${choices('visitMode', 'Lloji i vizitës', ['Në ordinancë', 'Në shtëpi', 'Me telefon / video'])}
      ${choices('followUpStatus', 'Kontrolla', followUpIntervals.map(([label]) => label))}
    </div>
    ${chartCheckbox('chartTherapy', 'Shto terapinë te barnat e rregullta në kartelë pas përfundimit')}
    <p class="plan-document-link"><a href="${route(activeVisit.id, 'rezultatet')}">Regjistro ose shiko kërkesat për ekzaminim</a></p>
    <p class="plan-document-link"><a href="${route(activeVisit.id, 'raporti', '', 'terapia')}">Shiko përmbledhjen e terapisë</a></p>
    <section class="plan-documents">
      <div class="section-head"><h3>Udhëzimi për shërbim tjetër</h3>
        <a class="button outline" href="${route(activeVisit.id, 'raporti', '', 'udhezimi')}">Shiko udhëzimin</a></div>
      <div class="form-grid">${referralFields.map(([key, label]) => field(key, label, '', key === 'referralReason')).join('')}</div>
    </section>
    <section class="plan-documents">
      <div class="section-head"><h3>Vërtetimi</h3>
        <a class="button outline" href="${route(activeVisit.id, 'raporti', '', 'vertetim')}">Shiko vërtetimin</a></div>
      ${field(...certificateFields[0], 'Plotëso vetëm kur kërkohet vërtetim ORL', true)}
    </section>
  </section>`;
}

function testStatus(test) {
  if (test.review) return t('Shqyrtuar');
  return test.result ? t('Për shqyrtim') : t('Në pritje të rezultatit');
}

function visitResults() {
  const tests = (readStore().tests ?? []).filter((test) => test.visitId === activeVisit.id);
  return html`<section class="content-section results">
    <div class="section-head"><h2>Ekzaminimet e kërkuara</h2>
      <a class="button outline" href="#faqe=radha-e-rezultateve">Radha e rezultateve</a></div>
    ${activeDraft.finalizedAt ? '' : html`<form class="result-form" data-result-action="request">
      <label class="field"><span>Emri i ekzaminimit</span><input name="name" maxlength="120" required></label>
      <p class="result-error input-error" role="alert"></p>
      <button type="submit" class="button primary">Regjistro kërkesën</button>
    </form>`}
    ${tests.length ? tests.map(renderTest).join('') : html('<p class="empty-inline">Nuk ka kërkesa për ekzaminim për këtë vizitë.</p>')}
  </section>`;
}

function renderTest(test) {
  let content;
  if (!test.result) {
    content = html`<form data-result-action="receive" data-test-id="${test.id}">
      <label class="field"><span>Rezultati i ekzaminimit</span><textarea name="result" rows="3" required maxlength="3000"></textarea></label>
      <p class="result-error input-error" role="alert"></p>
      <button type="submit" class="button outline">Ruaj rezultatin</button></form>`;
  } else {
    const result = html`<dl class="report-fields result-note"><div><dt>Rezultati i regjistruar</dt><dd>${escape(test.result)}</dd></div></dl>`;
    content = test.review ? result + html`<dl class="report-fields result-note">
      <div><dt>Vendimi për ndjekje</dt><dd>${t(test.review.decision === 'follow-up' ? 'Duhet ndjekje' : 'Nuk duhet ndjekje')}</dd></div>
      ${test.review.action ? html`<div><dt>Veprimi i planifikuar</dt><dd>${escape(test.review.action)}</dd></div>` : ''}</dl>` :
      result + html`<form data-result-action="review" data-test-id="${test.id}">
        <label class="field"><span>Vendimi për ndjekje</span><select name="decision" aria-label="Vendimi për ndjekje" required>
          <option value="">Zgjidh vendimin</option><option value="follow-up">Duhet ndjekje</option><option value="no-follow-up">Nuk duhet ndjekje</option>
        </select></label>
        <label class="field"><span>Veprimi i planifikuar</span><textarea name="action" rows="2" maxlength="1000"></textarea></label>
        <p class="result-error input-error" role="alert"></p>
        <button type="submit" class="button primary">Shëno si të shqyrtuar</button></form>`;
  }
  return html`<section class="result-record" id="test-${test.id}">
    <div class="section-head"><h3>${escape(test.name)}</h3><span class="status">${escape(testStatus(test))}</span></div>${content}
  </section>`;
}

function resultsInbox() {
  const store = readStore();
  const byId = new Map(allVisits(store).map((visit) => [visit.id, visit]));
  const tests = (store.tests ?? []).filter((test) => byId.has(test.visitId))
    .sort((a, b) => Number(Boolean(a.review)) - Number(Boolean(b.review)) || Number(Boolean(b.result)) - Number(Boolean(a.result)));
  return html`<section class="directory"><h1>Radha e rezultateve</h1>
    <p class="subtle">Rezultatet për shqyrtim shfaqen të parat.</p>
    ${tests.length ? html`<ul class="directory-list">${tests.map((test) => {
      const visit = byId.get(test.visitId);
      return html`<li><a href="${route(visit.id, 'rezultatet', test.id)}">
        <span><strong>${escape(test.name)}</strong><small>${escape(visit.name)} / ${escape(birthLabel(visit.birth))} / ${dateLabel(visit.day)}</small></span>
        <span>${escape(testStatus(test))} ${icon('arrow')}</span></a></li>`;
    }).join('')}</ul>` : html('<p class="empty-inline">Nuk ka kërkesa të regjistruara. Shto një kërkesë nga vizita.</p>')}
  </section>`;
}

function bindResultForms() {
  for (const form of workspace.querySelectorAll('[data-result-action]')) {
    form.elements.decision?.addEventListener('change', () => {
      form.elements.action.required = form.elements.decision.value === 'follow-up';
    });
    form.addEventListener('submit', (event) => {
      event.preventDefault();
      saveResultForm(form);
    });
  }
}

async function saveResultForm(form) {
  const data = new FormData(form);
  const error = form.querySelector('.result-error');
  const store = readStore();
  const tests = store.tests ?? [];
  const action = form.dataset.resultAction;
  const now = new Date().toISOString();
  const existing = tests.find((test) => test.id === form.dataset.testId && test.visitId === activeVisit.id);
  let entry;
  if (action === 'request') {
    const name = data.get('name').trim();
    if (!name || draftFor(activeVisit, store).finalizedAt) {
      error.textContent = name ? t('Vizita u mbyll. Kërkesa e re nuk u ruajt.') : t('Shëno emrin e ekzaminimit.');
      return;
    }
    entry = { id: crypto.randomUUID(), visitId: activeVisit.id, name, requestedAt: now };
  } else if (!existing || existing.review || Boolean(existing.result) !== (action === 'review')) {
    error.textContent = t('Kërkesa ka ndryshuar. Rihap vizitën për të parë gjendjen e fundit.');
    return;
  } else if (action === 'receive') {
    const result = data.get('result').trim();
    if (!result) {
      error.textContent = t('Shëno rezultatin përpara ruajtjes.');
      return;
    }
    entry = { ...existing, result, receivedAt: now };
  } else {
    const decision = data.get('decision');
    const note = data.get('action').trim();
    if (!['follow-up', 'no-follow-up'].includes(decision) || (decision === 'follow-up' && !note)) {
      error.textContent = t('Zgjidh vendimin dhe shëno veprimin kur duhet ndjekje.');
      return;
    }
    entry = { ...existing, review: { decision, action: note, reviewedAt: now } };
  }
  const updated = existing ? tests.map((test) => test.id === entry.id ? entry : test) : [...tests, entry];
  if (!await saveStoredData({ ...store, tests: updated }, error)) return;
  render();
  const heading = document.getElementById('test-' + entry.id).querySelector('h3');
  heading.setAttribute('tabindex', '-1');
  heading.focus();
}

function history() {
  const rows = activeVisit.history;
  const store = readStore();
  const completed = allVisits(store).filter((visit) => visit.patientId === activeVisit.patientId &&
    visit.id !== activeVisit.id && chronological(visit, activeVisit) < 0 && draftFor(visit, store).finalizedAt)
    .sort((a, b) => chronological(b, a));
  return html`<section class="content-section"><h2>Historiku i pacientit</h2>
    ${rows.length || completed.length ? html`<ul class="clinical-list">
    ${completed.map((visit) => html`<li><div><strong>${escape(visitReason(visit))}</strong><small>${dateLabel(visit.day)}</small></div>
      <a class="button outline" href="${route(visit.id, 'raporti')}">Hap raportin</a></li>`).join('')}
    ${rows.map(([date, title, text]) => html`<li><div><strong>${escape(t(title))}</strong><small>${date}</small><p>${escape(t(text))}</p></div></li>`).join('')}</ul>` :
      html`<p class="empty-inline">${t(clinicMode ? 'Nuk ka vizita të mëparshme.' : 'Nuk ka vizita të mëparshme në dosjen demonstruese.')}</p>`}</section>`;
}

function reportValue(key) {
  const value = documentedValue(activeDraft, key);
  const [, earKey] = /^(?:ad|as)-(.+)$/.exec(key) ?? [];
  const structured = earOptions[earKey === 'perforation-location' ? 'location' : earKey ?? key] ??
    Object.values(examFields).flat().find(([id]) => id === (earKey ?? key))?.[2] ??
    audioContextFields.find(([id]) => id === key)?.[2];
  if ((Array.isArray(structured) && structured.includes(value)) || ['visitMode', 'followUpStatus'].includes(key)) return t(value);
  if (key === 'complaint' && value === activeVisit.seed?.complaint) return t(value);
  return value;
}

function reportEntries(entries) {
  const rows = entries.filter(([key]) => hasField(key));
  return rows.length ? html`<dl class="report-fields">${rows.map(([key, label]) =>
    html`<div><dt>${escape(t(label))}</dt><dd>${escape(reportValue(key))}</dd></div>`,
  ).join('')}</dl>` : '';
}

function reportGroup(title, entries) {
  const records = reportEntries(entries);
  return records ? html`<section class="report-block"><h3>${escape(t(title))}</h3>${records}</section>` : '';
}

function hasField(key) {
  return Boolean(documentedValue(activeDraft, key).trim());
}

function templateLine(key, label, locale) {
  const name = t(label, locale);
  if (key === 'complaint') return t('Shabllon demonstrues për anamnezën:', locale) + ' ' + name + '.';
  if (key === 'therapy') return t('Shabllon demonstrues –', locale) + ' ' + name + ': ' +
    t('plotëso terapinë e verifikuar.', locale);
  return name;
}

function documentedValue(draft, key) {
  const text = draft.fields[key] ?? '';
  if (key !== 'complaint' && key !== 'therapy') return text;
  const placeholders = new Set(examShortcuts.flatMap(([label]) =>
    ['sq', 'en'].map((locale) => templateLine(key, label, locale))));
  return text.split('\n').filter((line) => !placeholders.has(line)).join('\n');
}

function hasPendingDiagnosis(draft) {
  return Boolean(draft.pendingDiagnosis?.code || draft.pendingDiagnosis?.custom?.trim());
}

function audioEntries() {
  return [
    ...thresholdEntries(),
    ...sides.flatMap(([side, name]) => speechFields.map(([key, label]) => [side + '-' + key, t(name) + ', ' + t(label)])),
    ...audioContextFields,
  ];
}

function thresholdEntries() {
  return sides.flatMap(([side, name]) => audioTypes.flatMap(([type, label]) =>
    frequencies.map((hz) => [`${side}-${type}-${hz}`, `${t(name)}, ${t(label).toLowerCase()}, ${hz} Hz`]),
  ));
}

function invalidThreshold(draft) {
  return audioEntries().find(([key]) => {
    const value = draft.fields[key]?.trim();
    return value && /-(air|bone)-/.test(key) && parseAudiometry(value) === null;
  });
}

function otoscopyReport() {
  const bilateral = sides.map(([side, name]) => {
    const findings = reportEntries([
      ...earFields.map(([key, label]) => [side + '-' + key, label]),
      [side + '-perforation-percent', 'Perforimi (% e membranës)'],
      [side + '-perforation-location', 'Vendi i perforimit'],
      [side + '-ear-notes', 'Shënime të tjera për veshin'],
    ]);
    const status = activeDraft.fields[side + '-perforation-status'];
    const layout = membraneQuadrants(side);
    const marked = status === 'present' ? layout.flatMap(([key], index) =>
      activeDraft.fields[side + '-quadrant-' + key] === 'yes' ? [index] : [],
    ) : [];
    const location = marked.map((index) => t(layout[index][1])).join(', ');
    if (!findings && !status) return '';
    return html`<section class="report-block"><h3>Otoskopia ${t(name).toLowerCase()}</h3>
      ${status ? html`<dl class="report-fields">
        <div><dt>Perforimi</dt><dd>${escape(t(perforationStates[status]))}</dd></div>
        ${location ? html`<div><dt>Kuadrantet e prekura</dt><dd>${location}</dd></div>` : ''}
      </dl>` : ''}
      ${marked.length ? html`<div class="report-membrane">${membraneDiagram(side, marked)}</div>` : ''}
      ${findings}</section>`;
  }).join('');
  return (bilateral ? html`<div class="report-bilateral">${bilateral}</div>` : '') + reportGroup('Provat e dëgjimit', [['weber', 'Weber']]);
}

function reportTable(title, columns, rows) {
  const present = rows.filter(([, ...values]) => values.some((value) => value?.trim()));
  if (!present.length) return '';
  return html`<table class="measurement-table">
    <caption>${escape(t(title))}</caption><thead><tr><th scope="col">Matja</th>
    ${columns.map((column) => html`<th scope="col">${escape(t(column))}</th>`).join('')}</tr></thead>
    <tbody>${present.map(([label, ...values]) => html`<tr><th scope="row">${escape(t(label))}</th>
      ${values.map((value) => html`<td>${escape(value?.trim() || '—')}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
}

function hearingReport() {
  const thresholds = reportTable('Pragjet tonale (dB HL)', ['AD ajër', 'AS ajër', 'AD kockë', 'AS kockë'],
    frequencies.map((hz) => [hz + ' Hz', ...audioTypes.flatMap(([type]) => sides.map(([side]) => activeDraft.fields[`${side}-${type}-${hz}`]))]));
  const speech = reportTable('Audiometria e të folurit', ['Djathtas (AD)', 'Majtas (AS)'],
    speechFields.map(([key, label]) => [label, ...sides.map(([side]) => activeDraft.fields[side + '-' + key])]));
  return `${audiogramPair()}${thresholds}${speech}${reportGroup('Të dhënat e testit', audioContextFields)}`;
}

function patientReportHeader(title, draft) {
  return html`<header><span>${clinicMode ? escape(clinic.profile.clinic) : t('Shembull demonstrues')}${draft ? ' / Draft' : ''}</span><h2>${escape(t(title))}</h2>
    <dl class="report-identity">
      <div><dt>Pacienti</dt><dd>${escape(activeVisit.name)}</dd></div>
      <div><dt>Datëlindja</dt><dd>${escape(birthLabel(activeVisit.birth))}</dd></div>
      <div><dt>Kartela</dt><dd>${activeVisit.patientId}</dd></div>
      <div><dt>Vizita / data</dt><dd>${activeVisit.reference ?? activeVisit.id} / ${dateLabel(activeVisit.day)}</dd></div>
    </dl></header>`;
}

function planDocument(type) {
  const documents = {
    udhezimi: {
      title: 'Të dhënat e udhëzimit',
      fields: referralFields,
      missing: 'Shëno shërbimin pritës dhe arsyen te Plani për të plotësuar udhëzimin.',
      focus: referralFields.find(([key]) => !hasField(key))?.[0],
      ready: referralFields.every(([key]) => hasField(key)),
    },
    terapia: {
      title: 'Terapia dhe kontrolli',
      fields: treatmentFields,
      missing: 'Shëno terapinë ose kontrollin e radhës te Plani për të plotësuar përmbledhjen.',
      focus: 'therapy',
      ready: treatmentFields.some(([key]) => hasField(key)),
    },
    vertetim: {
      title: 'Vërtetimi',
      fields: certificateFields,
      missing: 'Shëno qëllimin dhe tekstin për vërtetimin te Plani.',
      focus: 'certificatePurpose',
      ready: hasField('certificatePurpose'),
    },
  };
  return documents[type];
}

function documentMenu(type) {
  return html`<nav class="exam-nav report-nav" aria-label="Dokumentet e specializuara">
    ${specializedLinks.map(([key, label]) => html`<a href="${route(activeVisit.id, 'dokumente', key)}" ${key === type ? 'aria-current="page"' : ''}>${escape(t(label))}</a>`).join('')}
    <a href="${route(activeVisit.id, 'raporti')}">Raporti ORL A4</a>
  </nav>`;
}

function certificateFieldsFor(kind) {
  if (kind === 'pushim') return [['from', 'Pushimi fillon më', 'date'], ['days', 'Ditë pushim', 'number']];
  if (kind === 'referim') return [['specialist', 'Te cili specialist', 'text'], ['urgency', 'Urgjenca', ['E zakonshme', 'Me përparësi', 'Urgjente']]];
  if (kind === 'patente' || kind === 'patente-orl') return [['category', 'Kategoria', 'text'], ['fitness', 'Konstatimi', fitnessChoices]];
  if (kind === 'zhurme') return [['fitness', 'Konstatimi', fitnessChoices]];
  return [];
}

function documentDraft(kind) {
  const fields = activeDraft.fields;
  const defaults = kind === 'referim' ? { specialist: fields.referralTo, urgency: 'E zakonshme', note: fields.referralReason } :
    { note: fields.certificatePurpose };
  return { ...defaults, ...readStore().documents?.[activeVisit.id]?.[kind] };
}

function documentInput(key, label, type, value = '') {
  const name = `name="${key}"`;
  const input = Array.isArray(type) ? html`<select ${name} aria-label="${escape(t(label))}"><option value="">Zgjidhni…</option>
    ${type.map((choice) => html`<option value="${escape(choice)}" ${value === choice ? 'selected' : ''}>${escape(t(choice))}</option>`).join('')}</select>` :
    type === 'area' ? html`<textarea ${name} maxlength="1500">${escape(value)}</textarea>` :
      html`<input ${name} type="${type}" ${type === 'number' ? 'min="1" max="365"' : ''} value="${escape(value)}">`;
  return html`<label class="field"><span>${escape(t(label))}</span>${input}</label>`;
}

function documentSheet(title, body) {
  return html`<article class="report-sheet" aria-label="Parapamja e dokumentit">
    ${patientReportHeader(title, true)}${body}</article>`;
}

function specializedDocument(kind) {
  const certificate = certificateKinds.find(([key]) => key === kind);
  const draft = documentDraft(kind);
  let editor = '';
  let body = '';
  let title = certificate?.[1] ?? (kind === 'analizat' ? 'Fleta e analizave' : 'Receta');
  let ready = false;
  if (certificate) {
    const fields = certificateFieldsFor(kind);
    const noteLabel = kind === 'referim' ? 'Arsyeja e udhëzimit / pyetja për specialistin' : 'Shënim / qëllimi';
    const note = html`<div><dt>${escape(t(noteLabel))}</dt><dd>${escape(draft.note)}</dd></div>`;
    editor = html`<form id="document-form" data-kind="${kind}" class="document-editor">
      <div class="form-grid">${fields.map(([key, label, type]) => documentInput(key, label, type, draft[key])).join('')}</div>
      ${documentInput('note', noteLabel, 'area', draft.note)}
      <label class="visit-checkbox"><input type="checkbox" name="includeDiagnosis" value="yes" ${draft.includeDiagnosis === 'yes' ? 'checked' : ''}> Shëno diagnozën në vërtetim</label>
      <p class="result-error input-error" role="alert"></p>
      <div class="directory-actions"><button class="button outline" type="submit" value="preview">Përditëso parapamjen</button>
      <button class="button primary" type="submit" value="print">Ruaj dhe printo</button></div>
    </form>`;
    body = html`<dl class="report-fields">${fields.filter(([key]) => draft[key]).map(([key, label, type]) =>
      html`<div><dt>${escape(t(label))}</dt><dd>${type === 'date' && isDay(draft[key]) ? dateLabel(draft[key]) : escape(Array.isArray(type) ? t(draft[key]) : draft[key])}</dd></div>`,
    ).join('')}${draft.note?.trim() ? note : ''}</dl>`;
    if (draft.includeDiagnosis === 'yes' && activeDraft.diagnoses.length) body += diagnosisList();
    if (kind === 'zhurme' && audioEntries().some(([key]) => hasField(key))) body += hearingReport();
  } else if (kind === 'analizat') {
    const tests = (readStore().tests ?? []).filter((entry) => entry.visitId === activeVisit.id);
    ready = tests.length > 0;
    body = ready ? html`<ul>${tests.map((entry) => html`<li>${escape(entry.name)}</li>`).join('')}</ul>` : html('<p>Nuk ka analiza të kërkuara.</p>');
  } else {
    ready = hasField('therapy');
    body = ready ? reportGroup('Terapia e shënuar nga mjeku', [['therapy', 'Terapia']]) : html('<p>Nuk ka terapi të shënuar te Plani.</p>');
  }
  return html`<section class="content-section report-content">
    <div class="section-head"><h2>Dokumentet</h2>${!certificate && ready ? html('<button class="button outline" type="button" data-print>Printo</button>') : ''}</div>
    ${documentMenu(kind)}
    ${certificate ? html`<label class="field document-kind"><span>Lloji i vërtetimit</span><select id="certificate-kind" aria-label="Lloji i vërtetimit">
      ${certificateKinds.map(([key, label]) => html`<option value="${key}" ${key === kind ? 'selected' : ''}>${escape(t(label))}</option>`).join('')}
    </select></label>` : ''}
    ${editor}${documentSheet(title, body)}
  </section>`;
}

function bindSpecializedDocument() {
  const picker = document.querySelector('#certificate-kind');
  picker?.addEventListener('change', async () => {
    // Save the current certificate draft before switching to another kind.
    const form = document.querySelector('#document-form');
    if (await saveCertificate(form)) location.hash = route(activeVisit.id, 'dokumente', picker.value);
  });
  const form = document.querySelector('#document-form');
  form?.addEventListener('input', () => { void saveCertificate(form, false, false); });
  form?.addEventListener('submit', async (event) => {
    event.preventDefault();
    const print = event.submitter?.value === 'print';
    if (!await saveCertificate(form, print)) return;
    render();
    if (print) window.print();
    else workspace.querySelector('#document-form button[value="preview"]').focus();
  });
}

function saveCertificate(form, printing = false, waitForServer = true) {
  const kind = form.dataset.kind;
  const values = Object.fromEntries([...new FormData(form)].map(([key, value]) => [key, value.trim()]));
  const error = form.querySelector('.result-error');
  if (printing && certificateFieldsFor(kind).some(([key]) => !values[key])) {
    error.textContent = t('Plotëso fushat e vërtetimit para printimit.');
    return false;
  }
  if (printing && kind === 'zhurme' && !thresholdEntries().some(([key]) => parseAudiometry(activeDraft.fields[key]?.trim())?.level != null)) {
    error.textContent = t('Shëno matjet e audiometrisë përpara printimit.');
    return false;
  }
  const store = readStore();
  const documents = { ...store.documents, [activeVisit.id]: { ...store.documents?.[activeVisit.id], [kind]: values } };
  return saveStoredData({ ...store, documents }, error, waitForServer);
}

function report(type) {
  const documentType = reportTypes.find(([key]) => key === type)?.[1] ?? reportTypes[0][1];
  const audio = audioEntries();
  const measurements = audio.some(([key]) => hasField(key));
  const planReport = planDocument(type);
  const invalid = ['orl', 'audio'].includes(type) ? invalidThreshold(activeDraft) : null;
  const malformedTrace = (type === 'orl' || type === 'tymp') &&
    sides.some(([side]) => parseTrace(activeDraft.fields[side + '-trace']) === null);
  const traceEntered = sides.some(([side]) => (parseTrace(activeDraft.fields[side + '-trace'])?.length ?? 0) > 0);
  const pendingDiagnosis = type === 'orl' && hasPendingDiagnosis(activeDraft);
  const ready = planReport?.ready ?? (!invalid && !malformedTrace && !pendingDiagnosis &&
    (type !== 'audio' || measurements) && (type !== 'tymp' || traceEntered));
  let body = '';
  if (type === 'audio') {
    body = measurements ? hearingReport() : html('<p>Shëno matjet në Audiometri për të plotësuar këtë raport.</p>');
  } else if (type === 'tymp') {
    body = traceEntered || malformedTrace ? tympanogram() + reportGroup('Pikat e regjistruara (daPa; mL)', sides.map(([side, name]) => [side + '-trace', name])) :
      html('<p>Shëno pikat e matjes te Timpanometria.</p>');
  } else if (planReport) {
    body = reportGroup(planReport.title, planReport.fields) + (planReport.ready ? '' : html`<p>${escape(t(planReport.missing))}</p>`);
  } else {
    body = reportGroup('Anamneza', [['complaint', 'Ankesa dhe anamneza']]) +
      otoscopyReport() +
      (measurements ? html`<section class="report-block"><h3>Audiometria</h3>${hearingReport()}</section>` : '') +
      reportTable('Timpanometria', ['Djathtas (AD)', 'Majtas (AS)'], examFields.timpanometria.map(([key, label]) =>
        [label, ...sides.map(([side]) => reportValue(side + '-' + key))],
      )) +
      (traceEntered || malformedTrace ? html`<section class="report-block"><h3>Timpanogrami</h3>${tympanogram()}
        ${reportEntries(sides.map(([side, name]) => [side + '-trace', name + ' (daPa; mL)']))}</section>` : '') +
      examSections.filter(([key]) => key in examFields && key !== 'timpanometria')
        .map(([key, label]) => reportGroup(label, examFields[key])).join('') +
      (includedPhotos().length ? html`<section class="report-block"><h3>Fotot e endoskopisë / otoskopisë</h3>
        <div class="report-photos">${includedPhotos().map(photoFigure).join('')}</div></section>` : '') +
      html`<section class="report-block"><h3>Diagnozat</h3>${activeDraft.diagnoses.length ? diagnosisList() :
        reportEntries([['noDiagnosis', 'Arsyetimi kur s’ka diagnozë']]) || html('<p>Ende s’ka diagnoza të shënuara.</p>')}</section>` +
      reportGroup('Plani', [['assessment', 'Vlerësimi klinik'], ['tests', 'Ekzaminime dhe udhëzime'], ...treatmentFields,
        ['visitMode', 'Lloji i vizitës'], ['followUpStatus', 'Kontrolla']]) +
      reportGroup('Udhëzimi për shërbim tjetër', referralFields);
  }
  const source = type === 'audio' || invalid ? route(activeVisit.id, 'ekzaminimi', 'audiometria') :
    type === 'tymp' || malformedTrace ? route(activeVisit.id, 'ekzaminimi', 'timpanometria') : route(activeVisit.id, 'plani', planReport?.focus);
  return html`<section class="content-section report-content">
    <div class="section-head"><div><h2>Dokumentet e vizitës</h2><p class="subtle">Parapamje nga të dhënat e vizitës</p></div>
      ${ready ? html('<button class="button outline" type="button" data-print>Shtyp / Ruaj PDF</button>') :
        activeDraft.finalizedAt ? html('<span class="subtle">Dokumenti nuk u plotësua gjatë vizitës.</span>') :
        pendingDiagnosis ? html`<a class="button outline" href="${route(activeVisit.id, 'diagnozat')}">Shiko diagnozën në draft</a>` :
        html`<a class="button outline" href="${source}">Plotëso të dhënat</a>`}</div>
    ${!ready && invalid ? html`<p class="input-error">Vlerë e pavlefshme për ${invalid[1]}. Përdor −10 deri në 120, m për maskim ose nr për pa përgjigje.</p>` : ''}
    <nav class="exam-nav report-nav" aria-label="Lloji i dokumentit">${reportTypes.map(([key, label]) =>
      html`<a ${key === type ? 'aria-current="page"' : ''} href="${route(activeVisit.id, 'raporti', '', key)}">${escape(t(label))}</a>`,
    ).join('')}<a href="${route(activeVisit.id, 'dokumente', 'receta')}">Dokumente të tjera</a></nav>
    <article class="report-sheet" aria-label="Parapamja e dokumentit">
      ${patientReportHeader(documentType, !activeDraft.finalizedAt)}
      ${body}
    </article>
  </section>`;
}

function allergySummary(patient) {
  const recorded = patient.allergyStatus === 'recorded' || (!patient.allergyStatus && patient.allergy !== 'Pa të dhëna');
  return html`<div class="allergy ${recorded ? '' : 'neutral'}">
    ${icon(recorded ? 'alert' : 'report')}<div><strong>Alergjitë</strong><p>${escape(patient.allergyStatus === 'recorded' ? patient.allergy : t(patient.allergy))}</p></div>
  </div>`;
}

function visitContext() {
  const parts = [
    ['diagnozat', 'Diagnozat', activeDraft.diagnoses.length ? activeDraft.diagnoses.map(diagnosisLabel).join(', ') : t('Pa diagnozë të shënuar'), 'person'],
    ['raporti', 'Raporti', activeDraft.finalizedAt ? t('Dokumenti i vizitës') : t('Parapamje e draftit'), 'report'],
    ['historiku', 'Historiku', activeVisit.history.length ? t('Vizita e fundit:') + ' ' + activeVisit.history[0][0] : t('Pa vizita të mëparshme'), 'clock'],
  ];
  return html`<aside class="visit-context" aria-label="Konteksti i vizitës">
    ${allergySummary(activeVisit)}
    <section class="quick"><h2>Shkurtoret e vizitës</h2>
      ${parts.map(([page, label, description, glyph]) => html`<a href="${route(activeVisit.id, page)}">${icon(glyph)}<span><strong>${escape(t(label))}</strong><small>${escape(description)}</small></span>${icon('arrow')}</a>`).join('')}
    </section>
    <section class="visit-meta"><h2>Të dhënat e vizitës</h2>
      <dl><div><dt>Arsyeja</dt><dd>${escape(visitReason(activeVisit))}</dd></div><div><dt>Lloji</dt><dd>${escape(t(activeVisit.type))}</dd></div><div><dt>Ora e terminit</dt><dd>${activeVisit.time}</dd></div></dl>
    </section>
    <section class="visit-meta"><h2>Kartela mjekësore</h2>
      <dl><div><dt>Problemet aktive</dt><dd>${escape(activeVisit.chronic || t('Pa të dhëna'))}</dd></div><div><dt>Barnat e rregullta</dt><dd>${escape(activeVisit.regularMedication || t('Pa të dhëna'))}</dd></div></dl>
      <a class="button outline" href="${patientRoute(activeVisit.patientId)}">Hap kartelën</a>
    </section>
  </aside>`;
}

function saveMessage() {
  if (clinic) {
    if (clinic.error) return t('Ndryshimet nuk u ruajtën');
    if (clinic.dirty) return t('Duke ruajtur në klinikë…');
    return activeDraft.finalizedAt ? t('Vizita është mbyllur') : t('Drafti është ruajtur në klinikë');
  }
  if (storageError) return t('Ruajtja në pajisje nuk funksionon. Shënimet mbeten vetëm në këtë faqe.');
  return activeDraft.finalizedAt ? t('Vizita është mbyllur') : t('Drafti ruhet në këtë shfletues');
}

function refreshChangedReport() {
  const latest = draftFor(activeVisit);
  if (JSON.stringify(latest) === JSON.stringify(activeDraft)) return false;
  render();
  document.querySelector('#visit-error').textContent = t('Vizita ndryshoi në një skedë tjetër. Kontrollo dokumentin e përditësuar.');
  const heading = workspace.querySelector('.editor h2');
  heading.setAttribute('tabindex', '-1');
  heading.focus();
  return true;
}

function encounter(page, group, type) {
  const documentKind = ['receta', 'analizat', ...certificateKinds.map(([key]) => key)].includes(group) ? group : 'receta';
  const views = { ekzaminimi: () => exam(group), diagnozat: diagnoses, plani: plan, rezultatet: visitResults, raporti: () => report(type),
    dokumente: () => specializedDocument(documentKind), historiku: history, pagesa: checkout };
  const tabIcons = { ekzaminimi: 'ear', diagnozat: 'list', plani: 'check', rezultatet: 'vial', raporti: 'report', historiku: 'clock', pagesa: 'payment' };
  return html`<div class="visit-heading"><header class="patient">
    <div class="patient-title">
      <span class="patient-initials" aria-hidden="true">${escape(initials(activeVisit.name))}</span>
      <div><h1>${escape(activeVisit.name)}</h1><p>${escape(birthLabel(activeVisit.birth))} <span class="meta-separator"></span> Kartela ${activeVisit.patientId}</p></div>
    </div>
    <div class="visit-id"><span class="status">${icon(activeDraft.finalizedAt ? 'check' : 'clock')}${t(activeDraft.finalizedAt ? 'Vizitë e përfunduar' : 'Vizitë në punë')}</span><small>Vizita ${activeVisit.reference ?? activeVisit.id} / ${dateLabel(activeVisit.day)}</small></div>
  </header>
  <nav class="visit-nav" aria-label="Seksionet e vizitës">${(activeDraft.finalizedAt ? [...tabs, ['pagesa', 'Pagesa']] : tabs).map(([key, label]) =>
    html`<a ${key === page || (key === 'raporti' && page === 'dokumente') ? 'aria-current="page"' : ''} href="${route(activeVisit.id, key)}">${icon(tabIcons[key])}${escape(t(label))}</a>`,
  ).join('')}</nav></div>
  <div class="encounter"><div class="editor">${views[page]()}</div>${visitContext()}</div>
  <footer class="visit-footer"><span id="save-status" role="status">${icon('check')}${saveMessage()}</span>
    <span id="visit-error" role="alert"></span>
    ${activeDraft.finalizedAt ? (page === 'raporti' ? html`<a class="button outline" href="${route(activeVisit.id, 'pagesa')}">Hap faturën</a>` : '') : page === 'raporti' && type === 'orl'
      ? html('<button class="button primary" type="button" data-finish>Përfundo vizitën</button>')
      : html`<a class="button primary" href="${route(activeVisit.id, 'raporti')}">${t(page === 'raporti' ? 'Shiko raportin ORL' : 'Shiko raportin')} ${icon('arrow')}</a>`}
  </footer>
  <dialog id="finish-dialog" aria-labelledby="finish-title"><form method="dialog">
    <h2 id="finish-title">Përfundo vizitën?</h2><p>Kontrollo pacientin dhe të dhënat e vizitës përpara konfirmimit.</p>
    <p><strong>${escape(activeVisit.name)}</strong><br>${escape(birthLabel(activeVisit.birth))} / ${activeVisit.patientId}</p>
    <p>Shënimet e kësaj vizite mbyllen për redaktim.</p>
    ${activeDraft.fields.chartDiagnosis || activeDraft.fields.chartTherapy ?
      html('<p>Shënimet e zgjedhura nga diagnozat ose terapia shtohen edhe në kartelën e pacientit.</p>') : ''}
    <div class="dialog-actions"><button class="button outline" autofocus value="cancel">Kthehu</button><button class="button primary" value="confirm">Konfirmo përfundimin</button></div>
  </form></dialog>`;
}

function directory(page) {
  const store = readStore();
  const archive = page === 'arkivi';
  const entries = archive ? allVisits(store).filter((visit) => draftFor(visit, store).finalizedAt)
    .sort((a, b) => chronological(b, a)) : allPatients(store);
  return html`<section class="directory"><div class="section-head"><h1>${t(archive ? 'Arkivi i raporteve' : 'Pacientët')}</h1>
    ${archive ? html('<div class="directory-actions"><a class="button outline" href="#faqe=radha-e-rezultateve">Radha e rezultateve</a><a class="button outline" href="#faqe=arka">Arka</a></div>') : html('<a class="button primary" href="#faqe=regjistrimi">Regjistro pacient</a>')}</div>
    <p class="subtle">${t(archive ? (clinicMode ? 'Raportet e vizitave të përfunduara në klinikë.' : 'Raportet e vizitave të përfunduara në këtë shfletues.') : clinicMode ? 'Kartelat e klinikës tënde.' : 'Kartelat e pacientëve demonstrues.')}</p>
    ${entries.length ? html`<ul class="directory-list">${entries.map((entry) => html`<li><a href="${archive ? route(entry.id, 'raporti') : patientRoute(entry.patientId)}">
      <span><strong>${escape(entry.name)}</strong><small>${escape(birthLabel(entry.birth))} / ${entry.patientId}</small></span><span>${archive ? dateLabel(entry.day) : t('Kartela')} ${icon('arrow')}</span></a></li>`).join('')}</ul>` :
      archive ? html('<p class="empty-inline">Përfundo një vizitë që raporti të shfaqet këtu.</p>') :
      html('<p class="empty-inline">Nuk ka pacientë të regjistruar.</p>')}
  </section>`;
}

const currencies = Object.fromEntries(['sq', 'en'].map((locale) =>
  [locale, new Intl.NumberFormat(locale === 'en' ? 'en-GB' : 'sq', { style: 'currency', currency: 'EUR' })]));
const paymentMethods = { cash: 'Para në dorë', card: 'Kartë', transfer: 'Transfertë' };
const serviceCatalog = [
  ['Audiometri e të folurit', 2000], ['Audiometri tonale', 2000], ['Ekzaminim ORL', 2000], ['Endoskopi nazale', 2000],
  ['Heqja e qepjeve', 1000], ['Heqje e trupit të huaj (vesh / hundë)', 1500], ['Infuzion', 1500],
  ['Inhalim me nebulizator', 500], ['Injeksion', 500], ['Kauterizim i hundës', 2000], ['Konsultë specialistike', 3000],
  ['Kontroll ORL', 1000], ['Laringoskopi fleksibile', 2500], ['Lavazh i veshit', 1000],
  ['Manovra e ripozicionimit (Epley)', 1500], ['Matja e glukozës', 300], ['Matja e tensionit', 300],
  ['Mikroaspirim i veshit', 1500], ['Pastrim dhe lidhje plage', 1000], ['Tamponadë e hundës', 1500],
  ['Test i shpejtë strep A', 500], ['Timpanometri', 2000], ['Vërtetim ORL për patentë shoferi', 1000],
  ['Vizitë e përgjithshme', 2000], ['Vizitë kontrolluese', 1000], ['Vizitë në shtëpi', 3500],
];

function euro(cents) {
  return currencies[language].format(cents / 100);
}

function parseEuro(raw) {
  const match = raw.trim().match(/^(\d{1,6})(?:[,.](\d{1,2}))?$/);
  return match ? Number(match[1]) * 100 + Number((match[2] ?? '').padEnd(2, '0')) : 0;
}

function paymentSummary(bill) {
  const paid = bill.payments.reduce((total, payment) => total + payment.cents, 0);
  return { paid, balance: bill.cents - paid, state: paid === bill.cents ? 'Paguar plotësisht' : paid ? 'Pjesërisht e paguar' : 'Në pritje të pagesës' };
}

function invoiceLines(bill) {
  return bill?.lines ?? (bill ? [{ service: bill.service, cents: bill.cents }] : []);
}

function checkout() {
  const bill = readStore().bills?.[activeVisit.id];
  const followUp = activeDraft.fields.followUpStatus;
  const nextDay = visitFollowUpDate(activeVisit, followUp);
  let content;
  if (!bill) {
    content = html`<form class="result-form" id="checkout-form" data-action="charge">
      <div class="form-grid">
        <label class="field"><span>Përshkrimi i shërbimit</span><input name="service" maxlength="120" required></label>
        <label class="field"><span>Tarifa (€)</span><input name="amount" inputmode="decimal" maxlength="9" required></label>
      </div><p class="result-error input-error" role="alert"></p>
      <button type="submit" class="button primary">Regjistro tarifën</button>
    </form>`;
  } else {
    const { paid, balance, state } = paymentSummary(bill);
    content = html`<section class="result-record">
      <div class="section-head"><h3>Llogaria</h3><span class="status">${escape(t(state))}</span></div>
      <ul class="clinical-list">${invoiceLines(bill).map(({ service, cents }) =>
        html`<li><strong>${escape(service)}</strong><span>${euro(cents)}</span></li>`,
      ).join('')}</ul>
      <dl class="activity-totals"><div><dt>Tarifa</dt><dd>${euro(bill.cents)}</dd></div><div><dt>Paguar</dt><dd>${euro(paid)}</dd></div>
        <div><dt>Mbetur</dt><dd>${euro(balance)}</dd></div></dl>
      ${bill.payments.length ? html`<ul class="clinical-list">${bill.payments.map((payment) =>
        html`<li><span>${escape(t(paymentMethods[payment.method]))}</span><strong>${euro(payment.cents)}</strong></li>`,
      ).join('')}</ul>` : html('<p class="empty-inline">Nuk ka pagesa të regjistruara.</p>')}
      ${balance ? html`<form class="result-form" id="checkout-form" data-action="payment">
        <div class="form-grid">
          <label class="field"><span>Pagesa (€)</span><input name="amount" inputmode="decimal" maxlength="9" required></label>
          <label class="field"><span>Mënyra e pagesës</span><select name="method" aria-label="Mënyra e pagesës">
            ${Object.entries(paymentMethods).map(([key, value]) => html`<option value="${key}">${escape(t(value))}</option>`).join('')}
          </select></label>
        </div><p class="result-error input-error" role="alert"></p>
        <button type="submit" class="button primary">Regjistro pagesën</button>
      </form>` : ''}
    </section>`;
  }
  return html`<section class="content-section results checkout"><div class="section-head"><h2>Pagesa e vizitës</h2>
    <a class="button outline" href="#faqe=arka">Radha e arkës</a></div>
    <p class="subtle">${t(clinicMode ? 'Pagesat regjistrohen këtu pasi të merren.' : 'Regjistër demonstrues. Asnjë pagesë reale nuk kryhet këtu.')}</p>
    <form class="result-form" id="checkout-catalog" data-action="catalog"><h3>Çka u bë sot</h3>
      <label class="field single-line"><span>Shërbimi</span><select name="service" aria-label="Shërbimi" required>
      <option value="">Zgjidhni shërbimin</option>${serviceCatalog.map(([service, cents], index) =>
        html`<option value="${index}">${escape(t(service))} – ${euro(cents)}</option>`,
      ).join('')}</select></label><p class="result-error input-error" role="alert"></p>
      <button class="button outline" type="submit">Shto</button>
    </form>${content}
    <section class="result-record"><h3>Kontrolla</h3>
      ${followUp ? html`<p class="subtle">${escape(t(followUp))}${nextDay !== activeVisit.day ? ' / ' + dateLabel(nextDay) : ''}</p>` : ''}
      <a class="button outline single-line" href="${agendaRoute(nextDay, activeVisit.patientId)}">Cakto kontrollën</a>
    </section></section>`;
}

function cashierQueue() {
  const store = readStore();
  const rows = allVisits(store).filter((visit) => draftFor(visit, store).finalizedAt)
    .map((visit) => ({ visit, bill: store.bills?.[visit.id] }))
    .sort((a, b) => chronological(b.visit, a.visit));
  return html`<section class="directory"><h1>Radha e arkës</h1><p class="subtle">Vizitat e përfunduara dhe gjendja e pagesës.</p>
    ${rows.length ? html`<ul class="directory-list">${rows.map(({ visit, bill }) =>
      html`<li><a href="${route(visit.id, 'pagesa')}"><span><strong>${escape(visit.name)}</strong>
        <small>${visit.patientId} / ${dateLabel(visit.day)}</small></span>
        <span>${bill ? t(paymentSummary(bill).state) : t('Pa tarifë')} ${icon('arrow')}</span></a></li>`,
    ).join('')}</ul>` : html('<p class="empty-inline">Vizitat shfaqen këtu pas përfundimit.</p>')}</section>`;
}

function bindCheckout() {
  for (const form of workspace.querySelectorAll('#checkout-form, #checkout-catalog')) form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const submit = form.querySelector('button[type="submit"]');
    if (submit.disabled) return;
    const data = new FormData(form);
    const visitId = activeVisit.id;
    const error = form.querySelector('.result-error');
    submit.disabled = true;
    const storePayment = async () => {
      if (!form.isConnected || activeVisit?.id !== visitId) return;
      const action = form.dataset.action;
      const catalogItem = action === 'catalog' && data.get('service') !== '' ? serviceCatalog[Number(data.get('service'))] : null;
      const cents = catalogItem?.[1] ?? (action === 'catalog' ? 0 : parseEuro(data.get('amount')));
      const store = readStore();
      const previous = store.bills?.[visitId];
      let bill;
      if (!cents) {
        error.textContent = t('Shkruaj një shumë pozitive në euro me deri dy shifra dhjetore.');
        return;
      }
      if (!draftFor(activeVisit, store).finalizedAt) return;
      if (action === 'charge' || action === 'catalog') {
        const service = catalogItem?.[0] ?? data.get('service').trim();
        if (!service) {
          error.textContent = t('Shëno përshkrimin e shërbimit.');
          return;
        }
        bill = { lines: [...invoiceLines(previous), { service, cents }], cents: (previous?.cents ?? 0) + cents, payments: previous?.payments ?? [] };
      } else {
        const method = data.get('method');
        if (!previous || !Object.hasOwn(paymentMethods, method)) return;
        if (cents > paymentSummary(previous).balance) {
          error.textContent = t('Pagesa tejkalon shumën e mbetur.');
          return;
        }
        bill = { ...previous, payments: [...previous.payments, { cents, method, recordedAt: new Date().toISOString() }] };
      }
      if (!await saveStoredData({ ...store, bills: { ...store.bills, [visitId]: bill } }, error)) return;
      render();
      const heading = workspace.querySelector('.checkout h2');
      heading.setAttribute('tabindex', '-1');
      heading.focus();
    };
    try {
      if (navigator.locks) await navigator.locks.request((clinic?.id ?? storageKey) + ':checkout', storePayment);
      else await storePayment();
    } catch {
      error.textContent = t('Regjistri i arkës nuk u përditësua. Provo përsëri.');
    } finally {
      submit.disabled = false;
    }
  });
}

function patientChart(patientId) {
  const store = readStore();
  const patient = allPatients(store).find((entry) => entry.patientId === patientId);
  if (!patient) return html('<section class="directory"><h1>Kartela nuk u gjet</h1><p><a class="button outline" href="#faqe=pacientet">Shiko pacientët</a></p></section>');
  const appointments = allVisits(store).filter((visit) => visit.patientId === patientId).sort((a, b) => chronological(b, a));
  return html`<section class="directory patient-chart">
    <div class="section-head"><div><h1>${escape(patient.name)}</h1><p class="subtle">${escape(birthLabel(patient.birth))} / Kartela ${patient.patientId}</p></div>
      <a class="button primary" href="${agendaRoute(demoDay, patientId)}">Rezervo termin</a></div>
    ${allergySummary(patient)}
    <dl class="report-fields chart-details">
      <div><dt>Problemet aktive</dt><dd>${escape(patient.chronic || t('Pa të dhëna'))}</dd></div>
      <div><dt>Barnat e rregullta</dt><dd>${escape(patient.regularMedication || t('Pa të dhëna'))}</dd></div>
    </dl>
    <h2>Vizitat dhe terminet</h2>
    ${appointments.length ? html`<ul class="directory-list">${appointments.map((visit) => {
      const done = draftFor(visit, store).finalizedAt;
      return html`<li><a href="${route(visit.id, done ? 'raporti' : 'ekzaminimi')}">
        <span><strong>${escape(visitReason(visit))}</strong><small>${dateLabel(visit.day)} / ${visit.time}</small></span>
        <span>${t(done ? 'Raporti' : 'Vizita')} ${icon('arrow')}</span></a></li>`;
    }).join('')}</ul>` : html('<p class="empty-inline">Ende s’ka vizita ose termine.</p>')}
    ${patient.history.length ? html`<h2>Historiku i kartelës</h2><ul class="clinical-list">${patient.history.map(([date, title, text]) =>
      html`<li><div><strong>${escape(t(title))}</strong><small>${date}</small><p>${escape(t(text))}</p></div></li>`,
    ).join('')}</ul>` : ''}
  </section>`;
}

function registration() {
  return html`<section class="directory"><h1>Regjistro pacient</h1>
    ${clinicMode ? '' : html('<p class="subtle">Përdor vetëm të dhëna fiktive për demonstrim.</p>')}
    <form id="register-patient" class="appointment-form" novalidate>
      <div class="form-grid">
        <label class="field"><span>Emri dhe mbiemri</span><input name="name" maxlength="120" required></label>
        <label class="field"><span>Datëlindja</span><input name="birth" type="date" max="${demoDay}" required></label>
      </div>
      <div class="form-grid">
        <label class="field"><span>Gjendja e alergjive</span><select name="allergyStatus" aria-label="Gjendja e alergjive">
          <option value="unknown">Pa të dhëna</option><option value="none">Asnjë alergji e raportuar</option><option value="recorded">Alergji e raportuar</option>
        </select></label>
        <label class="field" id="allergy-detail" hidden><span>Alergjia e raportuar</span><input name="allergy" maxlength="180"></label>
        <label class="field"><span>Problemet aktive</span><textarea name="chronic" rows="2" maxlength="600"></textarea></label>
        <label class="field"><span>Barnat e rregullta</span><textarea name="medication" rows="2" maxlength="600"></textarea></label>
      </div>
      <p class="input-error" id="registration-error" role="alert"></p>
      <button type="submit" class="button primary">Ruaj kartelën</button>
    </form>
  </section>`;
}

function bindRegistration() {
  const form = document.querySelector('#register-patient');
  const error = document.querySelector('#registration-error');
  const clearError = () => {
    error.textContent = '';
    for (const field of form.querySelectorAll('[aria-invalid]')) {
      field.removeAttribute('aria-invalid');
      field.removeAttribute('aria-describedby');
    }
  };
  const showError = (field, message) => {
    const input = form.elements[field];
    input.setAttribute('aria-invalid', 'true');
    input.setAttribute('aria-describedby', error.id);
    error.textContent = t(message);
    input.focus();
  };
  const toggleAllergy = () => {
    const hasAllergy = form.elements.allergyStatus.value === 'recorded';
    document.querySelector('#allergy-detail').hidden = !hasAllergy;
    form.elements.allergy.disabled = !hasAllergy;
    form.elements.allergy.required = hasAllergy;
  };
  toggleAllergy();
  form.elements.allergyStatus.addEventListener('change', toggleAllergy);
  form.addEventListener('input', clearError);
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    clearError();
    const values = new FormData(form);
    const name = values.get('name').trim().replace(/\s+/gu, ' ');
    const date = values.get('birth');
    const allergyStatus = values.get('allergyStatus');
    const allergy = (values.get('allergy') ?? '').trim();
    if (!name) return showError('name', 'Shkruaj emrin e pacientit.');
    if (!isDay(date) || date.startsWith('0000')) return showError('birth', 'Shëno një datëlindje të vlefshme.');
    if (date > demoDay) return showError('birth', 'Datëlindja nuk mund të jetë në të ardhmen.');
    if (!['unknown', 'none', 'recorded'].includes(allergyStatus)) {
      return showError('allergyStatus', 'Zgjidh gjendjen e alergjive.');
    }
    if (allergyStatus === 'recorded' && !allergy) return showError('allergy', 'Shëno alergjinë e raportuar.');
    const tooLong = [...form.elements].find((input) =>
      !input.disabled && input.maxLength > 0 && input.value.length > input.maxLength);
    if (tooLong) return showError(tooLong.name, 'Shkurto tekstin në këtë fushë.');
    const birth = storedBirthDate(date);
    const chart = {
      name, birth, history: [], allergyStatus,
      allergy: allergyStatus === 'recorded' ? allergy : allergyStatus === 'none' ? 'Asnjë alergji e raportuar' : 'Pa të dhëna',
      chronic: values.get('chronic').trim(), regularMedication: values.get('medication').trim(),
    };
    const showDuplicate = (target, id) => {
      target.innerHTML = html`Ekziston një kartelë me këtë emër dhe datëlindje. <a class="button outline" href="${patientRoute(id)}">Hap kartelën ekzistuese</a>`;
    };
    if (clinic) {
      const locationAtSubmit = location.hash;
      const result = await saveClinicData(() => clinic.registerPatient(chart), error);
      if (!result) return;
      memory = result.store;
      if (location.hash !== locationAtSubmit) {
        render();
        return;
      }
      if (result.duplicate) {
        showDuplicate(document.querySelector('#registration-error'), result.patientId);
        return;
      }
      location.hash = patientRoute(result.patientId);
      return;
    }
    const store = readStore();
    const duplicate = allPatients(store).find((patient) => patient.name.toLocaleLowerCase('sq') === name.toLocaleLowerCase('sq') &&
      patient.birth === birth);
    if (duplicate) {
      showDuplicate(error, duplicate.patientId);
      return;
    }
    const patientId = 'DM-' + crypto.randomUUID().slice(0, 8).toUpperCase();
    const next = { ...store, patients: [...(store.patients ?? []), { ...chart, patientId }] };
    if (await saveStoredData(next, error)) location.hash = patientRoute(patientId);
  });
}

async function saveClinicData(operation, error) {
  if (savingClinic) return undefined;
  savingClinic = true;
  workspace.inert = true;
  window.dispatchEvent(new Event('clinic-save-state'));
  try {
    return await operation();
  } catch (failure) {
    if (error.isConnected) error.textContent = t(failure.sourceMessage ?? failure.message);
    return undefined;
  } finally {
    savingClinic = false;
    workspace.inert = false;
    window.dispatchEvent(new Event('clinic-save-state'));
  }
}

async function saveStoredData(store, error, waitForServer = true) {
  if (clinic) {
    if (!waitForServer) {
      memory = store;
      clinic.stage(store);
      return true;
    }
    if (!await saveClinicData(() => clinic.commit(store), error)) return false;
    memory = store;
    return true;
  }
  try {
    localStorage.setItem(storageKey, JSON.stringify(store));
  } catch {
    error.textContent = t('Të dhënat nuk u ruajtën. Provo përsëri.');
    return false;
  }
  memory = store;
  storageError = false;
  return true;
}

function schedule(day, selectedPatient = '') {
  const store = readStore();
  const entries = allVisits(store).filter((visit) => visit.day === day).sort(chronological);
  return html`<section class="directory agenda">
    <div class="section-head"><h1>Terminet ORL</h1><button class="button outline" type="button" id="new-appointment">Termin i ri</button></div>
    <label class="field agenda-day"><span>Shfaq terminet për datën</span><input id="agenda-day" type="date" value="${day}"></label>
    <p class="subtle"><time datetime="${day}">${longDates[language].format(new Date(day))}</time></p>
    <div id="agenda-entries">${entries.length ? html`<ul class="directory-list">${entries.map((visit) => {
      const completed = draftFor(visit, store).finalizedAt;
      return html`<li><a href="${route(visit.id, completed ? 'raporti' : 'ekzaminimi')}">
        <span><strong>${escape(visit.name)}</strong><small>${visit.patientId} / ${escape(birthLabel(visit.birth))}</small></span>
        <span>${visit.time} ${completed ? ' / ' + t('Përfunduar') : ''} ${icon('arrow')}</span></a></li>`;
    }).join('')}</ul>` : html('<p class="empty-inline">Nuk ka termine për këtë datë.</p>')}</div>
    <form id="book-appointment" class="appointment-form">
      <h2>Rezervo një termin</h2>
      <div class="form-grid">
        <label class="field"><span>Pacienti</span><select name="patient" aria-label="Pacienti" required><option value="">Përzgjidh pacientin</option>
          ${allPatients(store).map((patient) => html`<option value="${patient.patientId}" ${patient.patientId === selectedPatient ? 'selected' : ''}>${escape(patient.name)} / ${escape(birthLabel(patient.birth))}</option>`).join('')}
        </select></label>
        <label class="field"><span>Lloji i terminit</span><select name="type"><option>Kontroll</option><option>Vizitë e parë</option></select></label>
        <label class="field"><span>Data e terminit</span><input type="date" name="day" value="${day}" required></label>
        <label class="field"><span>Ora e terminit</span><input type="time" name="time" required></label>
      </div>
      <label class="field"><span>Arsyeja e terminit</span><input name="reason" maxlength="180" required></label>
      <p id="appointment-error" role="alert"></p>
      <button type="submit" class="button primary">Ruaj terminin</button>
    </form>
  </section>`;
}

function bindSchedule() {
  const form = document.querySelector('#book-appointment');
  document.querySelector('#new-appointment').addEventListener('click', () => form.elements.patient.focus());
  const dateFilter = document.querySelector('#agenda-day');
  dateFilter.addEventListener('change', () => {
    if (isDay(dateFilter.value)) location.hash = agendaRoute(dateFilter.value, form.elements.patient.value);
  });
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const error = document.querySelector('#appointment-error');
    const data = new FormData(form);
    const store = readStore();
    const patient = allPatients(store).find((entry) => entry.patientId === data.get('patient'));
    const day = data.get('day');
    const time = data.get('time');
    const reason = data.get('reason').trim();
    const type = data.get('type');
    if (!patient || !isDay(day) || !/^([01]\d|2[0-3]):[0-5]\d$/.test(time) || !reason ||
        !['Kontroll', 'Vizitë e parë'].includes(type)) {
      error.textContent = t('Plotëso pacientin, datën, orën dhe arsyen e terminit.');
      return;
    }
    if (allVisits(store).some((visit) => visit.day === day && visit.time === time)) {
      error.textContent = t('Ky orar është i zënë. Zgjidh një orë tjetër.');
      return;
    }
    const id = 'T-' + crypto.randomUUID();
    const reference = id.slice(0, 10).toUpperCase();
    const appointment = { ...patient, id, reference, day, time, reason, type, seed: {} };
    const next = { ...store, appointments: [...(store.appointments ?? []), appointment] };
    if (!await saveStoredData(next, error)) return;
    filter = 'all';
    queueSearch.value = '';
    location.hash = route(id);
  });
}

function activityRange() {
  const params = new URLSearchParams(location.hash.slice(1));
  const from = params.get('nga') ?? '';
  const through = params.get('deri') ?? '';
  return isDay(from) && isDay(through) && from <= through ? { from, through } : { from: demoDay, through: demoDay };
}

function currentActivity(range) {
  const store = readStore();
  return summarizeActivity(allVisits(store), store, range.from, range.through);
}

function activityResults({ rows, planned, completed, patients }) {
  return html`<div id="activity-results">
    <dl class="activity-totals">
      <div><dt>Vizita të planifikuara</dt><dd>${planned}</dd></div>
      <div><dt>Vizita të përfunduara</dt><dd>${completed}</dd></div>
      <div><dt>Pacientë të planifikuar</dt><dd>${patients}</dd></div>
    </dl>
    <div class="section-head activity-section-title"><h2>Vizitat sipas ditës</h2>
      <button type="button" id="export-activity" class="button outline" ${rows.length ? '' : 'disabled'}>Shkarko CSV</button></div>
    ${rows.length ? html`<table class="activity-table">
      <caption class="sr-only">Vizitat e planifikuara, të përfunduara dhe të hapura sipas ditës</caption>
      <thead><tr><th scope="col">Data</th><th scope="col">Planifikuar</th><th scope="col">Përfunduar</th><th scope="col">Hapur</th></tr></thead>
      <tbody>${rows.map(({ day, planned, completed, open }) => html`<tr><td><a href="${agendaRoute(day)}">${dateLabel(day)}</a></td>
        <td>${planned}</td><td>${completed}</td><td>${open}</td></tr>`).join('')}</tbody>
    </table>` : html('<p class="empty-inline">S’ka vizita në këtë periudhë.</p>')}
  </div>`;
}

function activity() {
  const range = activityRange();
  return html`<section class="directory activity">
    <h1>Aktiviteti i ordinancës</h1>
    <p class="subtle">${t(clinicMode ? 'Vizitat e klinikës sipas datës së terminit.' : 'Numërim sipas datës së terminit për vizitat në këtë shfletues.')}</p>
    <form id="activity-filter" class="activity-filter">
      <label class="field"><span>Nga data</span><input type="date" name="from" value="${range.from}" required></label>
      <label class="field"><span>Deri më</span><input type="date" name="through" value="${range.through}" required></label>
      <button type="submit" class="button primary">Zbato periudhën</button>
      <p id="activity-error" class="input-error" role="alert"></p>
    </form>
    ${activityResults(currentActivity(range))}
  </section>`;
}

function bindActivity() {
  const form = document.querySelector('#activity-filter');
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const from = form.elements.from.value;
    const through = form.elements.through.value;
    if (!isDay(from) || !isDay(through) || from > through) {
      document.querySelector('#activity-error').textContent = t('Data e fillimit duhet të jetë para ose e njëjtë me datën e fundit.');
      return;
    }
    document.querySelector('#activity-error').textContent = '';
    location.hash = '#' + new URLSearchParams({ faqe: 'aktiviteti', nga: from, deri: through });
  });
  bindActivityExport();
}

function bindActivityExport() {
  document.querySelector('#export-activity').addEventListener('click', () => {
    const range = activityRange();
    const { rows } = currentActivity(range);
    if (!rows.length) return;
    const file = new Blob(['\ufeff', activityCsv(rows, language)], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(file);
    const link = document.createElement('a');
    link.href = url;
    link.download = `aktiviteti-orl-${range.from}_${range.through}.csv`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  });
}

function clinicDashboard() {
  const store = readStore();
  const agenda = allVisits(store).filter((visit) => visit.day === demoDay).sort(chronological);
  const done = agenda.filter((visit) => draftFor(visit, store).finalizedAt).length;
  return html`<section class="directory clinic-dashboard">
    <div class="section-head"><div><h1>${escape(clinic.profile.clinic)}</h1><p class="subtle">${escape(clinic.profile.name)} · ${escape(clinic.profile.specialty)}</p></div>
      <a class="button outline" href="#faqe=profili">Profili im</a></div>
    <div class="directory-actions">
      <a class="button primary" href="#faqe=regjistrimi">Regjistro pacient</a>
      <a class="button outline" href="${agendaRoute(demoDay)}">Hap terminet</a>
      <a class="button quiet" href="#faqe=arkivi">Arkivi i raporteve</a>
    </div>
    <dl class="clinic-counts">
      <div><dt>Termine sot</dt><dd>${agenda.length}</dd></div>
      <div><dt>Përfunduar sot</dt><dd>${done}</dd></div>
      <div><dt>Kartela</dt><dd>${allPatients(store).length}</dd></div>
    </dl>
    <h2>Radha e sotme</h2>
    ${agenda.length ? html`<ul class="directory-list">${agenda.map((visit) => {
      const closed = Boolean(draftFor(visit, store).finalizedAt);
      return html`<li><a href="${route(visit.id, closed ? 'raporti' : 'ekzaminimi')}">
        <span><strong>${escape(visit.name)}</strong><small>${visit.patientId}</small></span>
        <span>${visit.time} · ${t(closed ? 'Përfunduar' : 'Hap vizitën')} ${icon('arrow')}</span></a></li>`;
    }).join('')}</ul>` : html('<p class="subtle">Nuk ka termine për sot. Regjistro një pacient për të nisur.</p>')}
  </section>`;
}

function clinicProfile() {
  const profile = clinic.profile;
  return html`<section class="directory">
    <div class="section-head"><h1>Profili i mjekut</h1><button type="button" class="button outline" id="clinic-sign-out">Dil nga llogaria</button></div>
    <form id="clinic-profile">
      ${[['name', 'Emri i plotë', 'name'], ['specialty', 'Specialiteti', 'off'], ['clinic', 'Emri i klinikës', 'organization']].map(([key, label, autocomplete]) =>
        html`<label class="field"><span>${escape(t(label))}</span><input name="${key}" value="${escape(profile[key])}" autocomplete="${autocomplete}" maxlength="100" required></label>`
      ).join('')}
      <label class="field"><span>Emaili</span><input type="email" value="${escape(profile.email)}" readonly></label>
      <p id="profile-note" class="subtle" role="status"></p>
      <p id="profile-error" class="input-error" role="alert"></p>
      <div class="directory-actions"><button class="button primary" type="submit">Ruaj profilin</button></div>
    </form>
  </section>`;
}

function bindClinicProfile() {
  const form = document.querySelector('#clinic-profile');
  const error = form.querySelector('#profile-error');
  const note = form.querySelector('#profile-note');
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const submit = form.querySelector('button');
    submit.disabled = true;
    note.textContent = '';
    error.textContent = '';
    try {
      await clinic.saveProfile(Object.fromEntries(new FormData(form)));
      for (const key of ['name', 'specialty', 'clinic']) form.elements[key].value = clinic.profile[key];
      note.textContent = t('Profili u ruajt.');
    } catch (failure) {
      error.textContent = t(failure.message);
    } finally {
      submit.disabled = false;
    }
  });
  document.querySelector('#clinic-sign-out').addEventListener('click', async (event) => {
    const button = event.currentTarget;
    button.disabled = true;
    try {
      await clinic.flush();
      await clinicRequest('/api/logout', 'POST', {}, clinic.id);
      location.replace('/account');
    } catch (failure) {
      error.textContent = t(failure.message);
      button.disabled = false;
    }
  });
}

function initializeClinic() {
  const globalNav = document.querySelector('#global-nav');
  globalNav.querySelector('a').href = '#faqe=paneli';
  globalNav.querySelector('a').textContent = t('Paneli');
  const profile = document.createElement('a');
  profile.href = '#faqe=profili';
  profile.textContent = t('Profili');
  globalNav.insertBefore(profile, document.querySelector('#show-queue'));
  document.querySelector('.demo').remove();
  const banner = document.createElement('section');
  banner.className = 'clinic-sync';
  banner.hidden = true;
  banner.innerHTML = html('<p role="alert"></p><button type="button" class="button outline">Provo ruajtjen përsëri</button>');
  const saving = document.createElement('p');
  saving.className = 'clinic-saving';
  saving.setAttribute('role', 'status');
  workspace.after(saving, banner);
  const retry = banner.querySelector('button');
  retry.addEventListener('click', () => { void clinic.flush().catch(() => {}); });
  window.addEventListener('clinic-save-state', () => {
    saving.textContent = savingClinic ? t('Duke ruajtur në klinikë…') : '';
    banner.hidden = !clinic.error;
    banner.querySelector('p').textContent = clinic.error ?
      t(clinic.error.message) + ' ' + t('Ndryshimet e paruajtura janë ende në këtë skedë.') : '';
    retry.disabled = [400, 401, 403, 409, 413, 422].includes(clinic.error?.status);
    const status = document.querySelector('#save-status');
    if (status && status.textContent.trim() !== saveMessage()) {
      status.innerHTML = icon(clinic.error ? 'alert' : 'check') + escape(saveMessage());
    }
  });
  window.addEventListener('beforeunload', (event) => {
    if (!clinic.dirty) return;
    event.preventDefault();
    event.returnValue = true;
  });
  window.addEventListener('pageshow', (event) => { if (event.persisted) location.reload(); });
}

function refreshLanguage() {
  if (startupError) {
    displayStartupError();
    return;
  }
  if (clinic) {
    const nav = document.querySelector('#global-nav');
    nav.querySelector('a').textContent = t('Paneli');
    nav.querySelector('a[href="#faqe=profili"]').textContent = t('Profili');
    document.querySelector('.clinic-sync button').textContent = t('Provo ruajtjen përsëri');
    window.dispatchEvent(new Event('clinic-save-state'));
  }
  const unsavedControls = () => [...workspace.querySelectorAll('form input, form select, form textarea, #photo-side, #photo-title, #new-photo-report, [data-audio-mask], .plot-mode input')]
    .filter((control) => !control.dataset.field && control.type !== 'file' && control.id !== 'code-search');
  const values = unsavedControls().map(({ name, type, value, checked }) => ({ name, type, value, checked }));
  const details = [...workspace.querySelectorAll('details')].map(({ open }) => open);
  const scroll = window.scrollY;
  render();
  for (const [index, control] of unsavedControls().entries()) {
    const previous = values[index];
    if (!previous || previous.name !== control.name || previous.type !== control.type) continue;
    if (control.type === 'checkbox' || control.type === 'radio') control.checked = previous.checked;
    else control.value = previous.value;
    if (control.form?.id === 'exam-search' && control.value) control.dispatchEvent(new Event('input', { bubbles: true }));
    if (control.form?.id === 'register-patient' && control.name === 'allergyStatus') control.dispatchEvent(new Event('change'));
  }
  for (const [index, element] of [...workspace.querySelectorAll('details')].entries()) {
    if (details[index] !== undefined) element.open = details[index];
  }
  window.scrollTo(0, scroll);
}

function render() {
  const { id, page, group, report: type, day, patientId } = currentRoute();
  if (startupError) return;
  if (!clinic && ['paneli', 'profili'].includes(page)) {
    location.hash = route(visits[0].id);
    return;
  }
  const isDirectory = directories.includes(page);
  activeVisit = isDirectory ? undefined : allVisits().find((visit) => visit.id === id);
  let content;
  if (isDirectory) {
    const screens = {
      paneli: clinicDashboard, profili: clinicProfile,
      terminet: () => schedule(day, patientId), kartela: () => patientChart(patientId),
      regjistrimi: registration, aktiviteti: activity, 'radha-e-rezultateve': resultsInbox, arka: cashierQueue,
    };
    content = screens[page]?.() ?? directory(page);
  } else if (activeVisit) {
    activeDraft = draftFor(activeVisit);
    const canOpenPage = page === 'dokumente' || (page === 'pagesa' && activeDraft.finalizedAt) || tabs.some(([key]) => key === page);
    const section = canOpenPage ? page : tabs[0][0];
    const examGroup = examSections.some(([key]) => key === group) ? group : groups[0][0];
    const documentType = reportTypes.some(([key]) => key === type) ? type : reportTypes[0][0];
    content = encounter(section, section === 'dokumente' ? group : examGroup, documentType);
  } else {
    content = html`<section class="directory"><h1>Vizita nuk u gjet</h1><p>Zgjidh një vizitë nga radha.</p><a class="button outline" href="${clinicMode ? agendaRoute(day) : route(visits[0].id)}">Hap radhën e vizitave</a></section>`;
  }
  workspace.innerHTML = content;
  const globalNav = document.querySelector('#global-nav');
  const navPage = ['kartela', 'regjistrimi'].includes(page) ? 'pacientet' : ['radha-e-rezultateve', 'arka'].includes(page) ? 'arkivi' : page;
  for (const link of globalNav.querySelectorAll('a')) {
    const target = new URLSearchParams(link.hash.slice(1)).get('faqe');
    if ((isDirectory && target === navPage) || (!isDirectory && target === 'ekzaminimi')) {
      link.setAttribute('aria-current', 'page');
    } else {
      link.removeAttribute('aria-current');
    }
  }
  renderQueue();
  if (page === 'profili' && clinic) bindClinicProfile();
  else if (page === 'terminet') bindSchedule();
  else if (page === 'regjistrimi') bindRegistration();
  else if (page === 'aktiviteti') bindActivity();
  else bindVisit();
}

function bindDiagnosis(form) {
  const pending = activeDraft.pendingDiagnosis ?? {};
  let selected = codes.find(([code]) => code === pending.code);
  const search = form.querySelector('#code-search');
  const results = form.querySelector('#code-results');
  const state = form.querySelector('#chosen-code');
  const clear = form.querySelector('[data-clear-diagnosis]');
  for (const key of ['custom', 'side', 'certainty']) form.elements[key].value = pending[key] ?? '';
  search.value = selected ? selected[0] + ' ' + t(selected[1]) : pending.query ?? '';
  clear.hidden = !hasPendingDiagnosis(activeDraft);
  function remember() {
    updateDraft((draft) => ({ ...draft, pendingDiagnosis: {
      query: search.value, code: selected?.[0] ?? '', custom: form.elements.custom.value,
      side: form.elements.side.value, certainty: form.elements.certainty.value,
    } }));
    clear.hidden = !hasPendingDiagnosis(activeDraft);
    document.querySelector('#save-status').textContent = saveMessage();
  }
  clear.addEventListener('click', () => {
    if (updateDraft((draft) => ({ ...draft, pendingDiagnosis: {} }))) {
      render();
      document.querySelector('#code-search').focus();
    }
  });
  function showMatches() {
    const query = search.value.trim().toLocaleLowerCase('sq');
    const matches = query ? codes.filter(([code, label]) =>
      [label, t(label)].some((name) => (code + ' ' + name).toLocaleLowerCase(language).includes(query))) : [];
    results.innerHTML = matches.map(([code, label]) => html`<button type="button" data-code="${code}"><strong>${code}</strong> ${escape(t(label))}</button>`).join('');
    state.textContent = query && !matches.length ? t(clinicMode ? 'Nuk u gjet asnjë kod. Shkruaj diagnozën me tekst.' : 'Asnjë kod në katalogun demonstrues. Shkruaj diagnozën me tekst.') : '';
  }
  if (selected) state.textContent = t('Përzgjedhur:') + ' ' + search.value;
  else if (search.value) showMatches();
  form.addEventListener('input', (event) => {
    if (event.target === search) {
      selected = undefined;
      showMatches();
    }
    remember();
  });
  results.addEventListener('click', (event) => {
    const choice = event.target.closest('[data-code]');
    if (!choice) return;
    selected = codes.find(([code]) => code === choice.dataset.code);
    search.value = selected[0] + ' ' + t(selected[1]);
    form.elements.custom.value = '';
    state.textContent = t('Përzgjedhur:') + ' ' + search.value;
    results.innerHTML = '';
    remember();
    form.elements.side.focus();
  });
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const values = new FormData(form);
    const custom = values.get('custom').trim();
    const label = custom || selected?.[1];
    const code = custom ? '' : selected?.[0] ?? '';
    if (!label) {
      state.textContent = t('Përzgjidh një rezultat ose shkruaj diagnozën me tekst.');
      search.focus();
      return;
    }
    const entry = { label, code, side: values.get('side'), certainty: values.get('certainty') };
    if (activeDraft.diagnoses.some((item) => item.label === entry.label && item.code === entry.code && item.side === entry.side)) {
      state.textContent = t('Kjo diagnozë me të njëjtën anë është shënuar tashmë.');
      return;
    }
    if (updateDraft((draft) => ({ ...draft, pendingDiagnosis: {}, diagnoses: [...draft.diagnoses, entry] }))) {
      render();
      document.querySelector('#code-search').focus();
    }
  });
}

function bindVisit() {
  bindExamSearch();
  bindResultForms();
  bindCheckout();
  bindSpecializedDocument();
  bindPhotos();
  bindEntHistory();
  for (const button of workspace.querySelectorAll('[data-orl-template]')) {
    button.addEventListener('click', () => {
      const index = Number(button.dataset.orlTemplate);
      const [label] = examShortcuts[index];
      if (!updateDraft((draft) => {
        const active = draft.templates ?? [];
        const undo = active.includes(index);
        const fields = { ...draft.fields };
        const keys = index === 10 ? ['complaint', 'templateDiagnosis'] : ['complaint', 'templateDiagnosis', 'therapy'];
        for (const key of keys) {
          const line = templateLine(key, label, language);
          const text = fields[key] ?? '';
          if (undo) {
            const lines = text.split('\n');
            const match = Math.max(...['sq', 'en'].map((locale) => lines.lastIndexOf(templateLine(key, label, locale))));
            if (match !== -1) lines.splice(match, 1);
            fields[key] = lines.join('\n');
          } else {
            fields[key] = text ? text + '\n' + line : line;
          }
        }
        return { ...draft, fields, templates: undo ? active.filter((item) => item !== index) : [...active, index] };
      })) return;
      render();
      const updated = workspace.querySelector(`[data-orl-template="${index}"]`);
      updated.closest('details').open = true;
      updated.focus();
    });
  }
  for (const button of workspace.querySelectorAll('[data-normal-ear]')) {
    button.addEventListener('click', () => {
      const side = button.dataset.normalEar;
      if (updateDraft((draft) => {
        const fields = { ...draft.fields };
        for (const [key, fallback] of [['canal', 'I pastër'], ['membrane', 'Normale'], ['perforation-status', 'absent']]) {
          if (!fields[`${side}-${key}`]) fields[`${side}-${key}`] = fallback;
        }
        return { ...draft, fields };
      })) {
        render();
        workspace.querySelector(`[data-normal-ear="${side}"]`).focus();
      }
    });
  }
  const form = document.querySelector('#diagnosis-form');
  if (form) bindDiagnosis(form);
  for (const button of workspace.querySelectorAll('[data-remove]')) {
    button.addEventListener('click', () => {
      const selected = activeDraft.diagnoses[Number(button.dataset.remove)];
      if (updateDraft((draft) => ({ ...draft, diagnoses: draft.diagnoses.filter((item) =>
        item.label !== selected.label || item.code !== selected.code || item.side !== selected.side,
      ) }))) {
        render();
        document.querySelector('#code-search').focus();
      }
    });
  }
  workspace.querySelector('[data-print]')?.addEventListener('click', () => {
    if (!refreshChangedReport()) window.print();
  });
  const dialog = document.querySelector('#finish-dialog');
  if (!dialog) return;
  function validate(draft) {
    if (!documentedValue(draft, 'complaint').trim()) return t('Shënoni ankesën ose anamnezën përpara përfundimit.');
    if (hasPendingDiagnosis(draft)) return t('Shto ose pastro diagnozën në draft përpara përfundimit.');
    if (!draft.diagnoses.length && !draft.fields.noDiagnosis?.trim()) return t('Shtoni një diagnozë ose arsyetimin kur s’ka diagnozë.');
    const invalid = invalidThreshold(draft);
    if (invalid) return t('Korrigjo pragun e audiometrisë për') + ' ' + invalid[1] + '.';
    if (sides.some(([side]) => parseTrace(draft.fields[side + '-trace']) === null)) return 'Korrigjo pikat e timpanogramit.';
    if (sides.some(([side]) => {
      const percent = draft.fields[side + '-perforation-percent'];
      return percent && (!Number.isFinite(Number(percent)) || Number(percent) < 0 || Number(percent) > 100);
    })) return t('Përqindja e perforimit duhet të jetë nga 0 deri në 100.');
    return '';
  }
  workspace.querySelector('[data-finish]')?.addEventListener('click', () => {
    if (refreshChangedReport()) return;
    const error = validate(draftFor(activeVisit));
    document.querySelector('#visit-error').textContent = error;
    if (!error) {
      dialog.returnValue = '';
      dialog.showModal();
    }
  });
  dialog.addEventListener('close', async () => {
    if (dialog.returnValue !== 'confirm') return;
    if (refreshChangedReport()) return;
    const error = validate(draftFor(activeVisit));
    document.querySelector('#visit-error').textContent = error;
    if (!error && await updateDraft((draft) => ({ ...draft, finalizedAt: new Date().toISOString() }), true, appendChartNotes)) {
      render();
      workspace.querySelector('h1').setAttribute('tabindex', '-1');
      workspace.querySelector('h1').focus();
    }
  });
}

function appendChartNotes(store, draft) {
  const { patientId } = activeVisit;
  const patient = allPatients(store).find((entry) => entry.patientId === patientId);
  const additions = [
    ['chronic', draft.fields.chartDiagnosis === 'yes' ? draft.diagnoses.map(({ label }) => label) : []],
    ['regularMedication', draft.fields.chartTherapy === 'yes' && documentedValue(draft, 'therapy').trim() ? [documentedValue(draft, 'therapy').trim()] : []],
  ];
  const notes = { ...store.chartNotes?.[patientId] };
  for (const [key, lines] of additions) {
    if (lines.length) notes[key] = [...new Set([patient?.[key], ...lines].filter(Boolean).flatMap((line) => line.split('\n')))].join('\n');
  }
  return Object.keys(notes).length ? { ...store, chartNotes: { ...store.chartNotes, [patientId]: notes } } : store;
}

workspace.addEventListener('input', (event) => {
  const control = event.target;
  const key = control.dataset.field;
  if (!key) return;
  const value = control.type === 'checkbox' ? (control.checked ? 'yes' : '') : control.value;
  const side = key.endsWith('-perforation-status') ? key.split('-')[0] : '';
  if (!updateDraft((draft) => {
    const fields = { ...draft.fields, [key]: value };
    if (side && value !== 'present') {
      for (const [quadrant] of quadrants) delete fields[side + '-quadrant-' + quadrant];
    }
    return { ...draft, fields };
  })) return;
  if (side) {
    const grid = document.getElementById(side + '-quadrants');
    grid.hidden = value !== 'present';
    if (grid.hidden) for (const option of grid.querySelectorAll('input')) option.checked = false;
  }
  const status = document.querySelector('#save-status');
  const message = saveMessage();
  if (!status.textContent.includes(message)) status.textContent = message;
  const trace = document.querySelector('#tymp-trace');
  if (trace && key.endsWith('-trace')) trace.innerHTML = tympanogram();
  const audioChart = document.querySelector('#audio-chart');
  if (audioChart && /-(air|bone)-/.test(key)) {
    const raw = event.target.value.trim();
    const valid = !raw || parseAudiometry(raw) !== null;
    event.target.setAttribute('aria-invalid', String(!valid));
    const side = key.split('-')[0];
    const plot = audioChart.querySelector(`[data-audio-side="${side}"] [data-audiogram-plot]`);
    if (plot) plot.innerHTML = chart(side);
    const comparison = document.querySelector('#audio-comparison-values');
    if (comparison) {
      const store = readStore();
      const prior = allVisits(store).find((visit) => visit.id === comparison.dataset.priorVisit);
      if (prior) {
        const previous = draftFor(prior, store).fields;
        comparison.innerHTML = comparisonRows(previous);
        document.querySelector('#audio-overlay').innerHTML = audiogramPair(previous);
      }
    }
  }
});
workspace.addEventListener('click', (event) => {
  const chart = event.target.closest('#audio-chart svg');
  if (chart && !activeDraft.finalizedAt) {
    const panel = chart.closest('[data-audio-side]');
    const side = panel.dataset.audioSide;
    const type = panel.querySelector(`input[name="audiogram-mode-${side}"]:checked`)?.value;
    const matrix = chart.getScreenCTM();
    if (!type || !matrix) return;
    const point = new DOMPoint(event.clientX, event.clientY).matrixTransform(matrix.inverse());
    if (point.x < 48 || point.x > 350 || point.y < 9 || point.y > 180) return;
    const available = type === 'bone' ? boneFrequencies : frequencies;
    const hz = available.reduce((best, value) =>
      Math.abs(frequencyX(value) - point.x) < Math.abs(frequencyX(best) - point.x) ? value : best,
    );
    const db = Math.min(120, Math.max(-10, Math.round(((point.y - 15) / 1.22 - 10) / 5) * 5));
    const input = document.getElementById(`f-${side}-${type}-${hz}`);
    const value = String(db) + (panel.querySelector('[data-audio-mask]').checked ? 'm' : '');
    input.value = input.value.trim().toLowerCase() === value ? '' : value;
    input.dispatchEvent(new Event('input', { bubbles: true }));
    if (input.value && matchMedia('(prefers-reduced-motion: no-preference)').matches) {
      const ring = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
      ring.setAttribute('class', `plot-confirmation ${side}`);
      ring.setAttribute('cx', frequencyX(hz));
      ring.setAttribute('cy', thresholdY(db));
      ring.setAttribute('r', 9);
      ring.addEventListener('animationend', () => ring.remove(), { once: true });
      panel.querySelector('[data-audiogram-plot] svg').append(ring);
    }
    return;
  }
  const region = event.target.closest('.ear-map .membrane-region');
  if (!region) return;
  const map = region.closest('.ear-map');
  const index = [...map.querySelectorAll('.membrane-region')].indexOf(region);
  const option = map.querySelectorAll('.quadrant-option input')[index];
  if (option.disabled) return;
  option.click();
  option.focus({ preventScroll: true });
});

queueSearch.addEventListener('input', renderQueue);
for (const control of document.querySelectorAll('[data-filter]')) {
  control.addEventListener('click', () => {
    filter = control.dataset.filter;
    renderQueue();
  });
}
window.addEventListener('hashchange', () => {
  if (location.hash === '#workspace') return;
  const oldTab = workspace.querySelector('.visit-nav [aria-current]')?.hash;
  render();
  const currentTab = workspace.querySelector('.visit-nav [aria-current]');
  if (currentTab && currentTab.hash !== oldTab) currentTab.parentElement.dataset.motion = '';
  const { page, group } = currentRoute();
  const requestedField = new URLSearchParams(location.hash.slice(1)).get('te');
  const fieldToFocus = requestedField ? document.getElementById('f-' + requestedField) :
    page === 'plani' ? document.getElementById('f-' + group) : null;
  if (fieldToFocus) {
    fieldToFocus.focus();
    return;
  }
  const resultToFocus = page === 'rezultatet' ? document.getElementById('test-' + group)?.querySelector('h3') : null;
  if (resultToFocus) {
    resultToFocus.setAttribute('tabindex', '-1');
    resultToFocus.focus();
    return;
  }
  const target = workspace.querySelector('.editor h2, .directory h1') ?? workspace;
  target.setAttribute('tabindex', '-1');
  target.focus({ preventScroll: true });
  if (page === 'ekzaminimi' && !groups.some(([key]) => key === group)) target.scrollIntoView({ block: 'start' });
  else if (workspace.getBoundingClientRect().top < 0) workspace.scrollIntoView({ block: 'start' });
});
window.addEventListener('storage', (event) => {
  if (clinicMode || event.key !== storageKey) return;
  const { page, day } = currentRoute();
  if (page === 'regjistrimi') return;
  if (page === 'rezultatet' || page === 'pagesa') {
    if (workspace.querySelector('form:focus-within')) renderQueue();
    else render();
    return;
  }
  if (page === 'aktiviteti') {
    document.querySelector('#activity-results').outerHTML = activityResults(currentActivity(activityRange()));
    bindActivityExport();
    renderQueue();
    return;
  }
  if (page === 'terminet') {
    const updated = document.createElement('template');
    updated.innerHTML = schedule(day);
    document.querySelector('#agenda-entries').replaceWith(updated.content.querySelector('#agenda-entries'));
    renderQueue();
    return;
  }
  if (activeVisit && currentRoute().page === 'raporti' && refreshChangedReport()) return;
  if (!activeVisit || draftFor(activeVisit).finalizedAt || currentRoute().page === 'arkivi') render();
  else renderQueue();
});
document.querySelector('.skip').addEventListener('click', (event) => {
  event.preventDefault();
  workspace.focus();
});
document.querySelector('#show-queue').addEventListener('click', () => queueSearch.focus());
function displayStartupError() {
  workspace.innerHTML = html('<section class="directory"><h1>Klinika nuk u hap</h1><p role="alert">') +
    escape(t(startupError.message)) + html('</p><p><a class="button outline" href="/">Provo përsëri</a></p></section>');
}

if (startupError) displayStartupError();
else {
  if (clinic) initializeClinic();
  document.querySelector('#queue-tools').hidden = false;
  render();
}
