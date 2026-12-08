import english from './english.mjs';

const preferenceKey = 'clintempo-language';
export let language = 'sq';

export function translate(message, locale = language) {
  return locale === 'en' && Object.hasOwn(english, message) ? english[message] : message;
}

const entities = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
const encode = (value) => value.replace(/[&<>"']/g, (character) => entities[character]);
const textParts = /(\uE000\d+\uE001)/;
const tagPattern = /<\/?[a-z][\w:-]*(?=[\s/>])(?:[^>"']|"[^"]*"|'[^']*')*>/gi;
const displayAttributes = /(\s(?:aria-label|placeholder|title|alt|aria-description)=")([^"]*)"/g;

function markupText(text) {
  return text.split(textParts).map((part) => {
    const message = part.trim().replace(/\s+/g, ' ');
    const translated = translate(message);
    return translated === message ? part : part.replace(part.trim(), () => encode(translated));
  }).join('');
}

// Only the authored text of a template is localized. Interpolated content can
// contain patient data or already-rendered markup and is never altered here.
export function html(template, ...values) {
  const tagged = typeof template !== 'string';
  if (language === 'sq') return tagged ? String.raw({ raw: template }, ...values) : template;
  const raw = tagged ? template.reduce((result, segment, index) =>
    index ? result + '\uE000' + (index - 1) + '\uE001' + segment : segment, '') : template;
  let markup = raw;
  if (language === 'en') {
    const textWithOptionValues = raw.replace(/<option>([^<]+)<\/option>/g, (option, label) =>
      label.includes('\uE000') || translate(label) === label ? option : '<option value="' + encode(label) + '">' + label + '</option>');
    let end = 0;
    markup = '';
    for (const tag of textWithOptionValues.matchAll(tagPattern)) {
      markup += markupText(textWithOptionValues.slice(end, tag.index));
      markup += tag[0].replace(displayAttributes, (_, opening, value) => opening + markupText(value) + '"');
      end = tag.index + tag[0].length;
    }
    markup += markupText(textWithOptionValues.slice(end));
  }
  return tagged ? markup.replace(/\uE000(\d+)\uE001/g, (_, index) => String(values[index])) : markup;
}

export function mountLanguage(onChange) {
  const picker = document.querySelector('#language');
  const translations = [];
  const collect = (value, update) => translations.push(() => update(translate(value)));
  const walker = document.createTreeWalker(document.documentElement, NodeFilter.SHOW_TEXT);
  while (walker.nextNode()) {
    const node = walker.currentNode;
    const source = node.data.trim();
    if (source && Object.hasOwn(english, source)) collect(source, (value) => { node.data = value; });
  }
  for (const name of ['aria-label', 'placeholder', 'content']) {
    for (const item of document.querySelectorAll('[' + name + ']')) {
      const source = item.getAttribute(name);
      if (Object.hasOwn(english, source)) collect(source, (value) => item.setAttribute(name, value));
    }
  }
  const apply = (value) => {
    language = value === 'en' ? 'en' : 'sq';
    document.documentElement.lang = language;
    picker.value = language;
    for (const update of translations) update();
  };
  let saved;
  try { saved = localStorage.getItem(preferenceKey); } catch {}
  const requested = new URLSearchParams(location.search).get('lang');
  apply(requested ?? saved);
  if (requested === 'en' || requested === 'sq') {
    try { localStorage.setItem(preferenceKey, language); } catch {}
    const current = new URL(location.href);
    current.searchParams.delete('lang');
    history.replaceState(null, '', current);
  }
  picker.addEventListener('change', () => {
    const previous = language;
    apply(picker.value);
    try { localStorage.setItem(preferenceKey, language); } catch {}
    onChange(previous);
  });
}
