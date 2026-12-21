import arabic from './locales/ar.json';
import danish from './locales/da.json';
import german from './locales/de.json';
import spanish from './locales/es.json';
import farsi from './locales/fa.json';
import finnish from './locales/fi.json';
import norwegian from './locales/nb.json';
import swedish from './locales/sv.json';
import turkish from './locales/tr.json';
import { worded } from './worlds';

type Catalog = Readonly<Record<string, string>>;
/** Each language is listed under its own name, so a player can find theirs whatever the game is set to. */
export const languages = {
  en: { name: 'English', messages: {} as Catalog },
  da: { name: 'Dansk', messages: danish as Catalog },
  de: { name: 'Deutsch', messages: german as Catalog },
  es: { name: 'Español', messages: spanish as Catalog },
  nb: { name: 'Norsk', messages: norwegian as Catalog },
  fi: { name: 'Suomi', messages: finnish as Catalog },
  sv: { name: 'Svenska', messages: swedish as Catalog },
  tr: { name: 'Türkçe', messages: turkish as Catalog },
  ar: { name: 'العربية', messages: arabic as Catalog, rtl: true },
  fa: { name: 'فارسی', messages: farsi as Catalog, rtl: true },
} satisfies Record<string, { name: string; messages: Catalog; rtl?: boolean }>;
type Language = keyof typeof languages;
const preferenceKey = 'billiard-language';
let language: Language = 'en';

/** Translates a string exactly as written. Prefer `t`, which first puts it in the world's own words. */
export function translate(source: string, values?: Record<string, string | number>) {
  const catalog = languages[language].messages;
  const translated = Object.prototype.hasOwnProperty.call(catalog, source) ? catalog[source] : source;
  return values ? translated.replace(/\{(\w+)\}/g, (token, name) => String(values[name] ?? token)) : translated;
}

/** Each world words the game its own way; the catalog translates that wording. */
export function t(message: string, values?: Record<string, string | number>) {
  return translate(worded(message), values);
}

export function installLanguagePicker(onChange?: () => void) {
  const picker = document.querySelector<HTMLSelectElement>('#languagePicker')!;
  const staticText: { source: string; write: (value: string) => void }[] = [];
  const walker = document.createTreeWalker(document.documentElement, NodeFilter.SHOW_TEXT);
  while (walker.nextNode()) {
    const node = walker.currentNode as Text;
    const source = node.data.trim();
    if (!source || node.parentElement?.closest('script, style, svg')) continue;
    const original = node.data;
    staticText.push({ source, write: value => { node.data = original.replace(source, () => value); } });
  }
  for (const element of document.querySelectorAll('[title], [aria-label], [aria-roledescription], [alt], [placeholder]')) {
    for (const attribute of ['title', 'aria-label', 'aria-roledescription', 'alt', 'placeholder']) {
      const source = element.getAttribute(attribute);
      if (source) staticText.push({ source, write: value => element.setAttribute(attribute, value) });
    }
  }

  picker.replaceChildren(...Object.entries(languages).map(([code, locale]) => {
    const option = document.createElement('option');
    option.value = code;
    option.lang = code;
    option.textContent = locale.name;
    return option;
  }));
  picker.onchange = () => {
    select(picker.value as Language);
    try { localStorage.setItem(preferenceKey, picker.value); } catch {}
  };
  function select(code: Language) {
    language = code;
    document.documentElement.lang = code;
    document.documentElement.dir = 'rtl' in languages[code] ? 'rtl' : 'ltr';
    picker.value = code;
    for (const entry of staticText) entry.write(t(entry.source));
    onChange?.();
  }
  let saved: string | null = null;
  try { saved = localStorage.getItem(preferenceKey); } catch {}
  select(saved && Object.prototype.hasOwnProperty.call(languages, saved) ? saved as Language : 'en');
}
