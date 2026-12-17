import en from './lang/en.js'; import fr from './lang/fr.js'; import ar from './lang/ar.js';
export const DICTS = { en, fr, ar };
let lang = 'en';
export const getLang = () => lang;
export const isRTL = () => lang === 'ar';
export function setLang(l) { lang = DICTS[l] ? l : 'en'; document.documentElement.lang = lang; document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr' }
export function t(key, p) {
  let s = (DICTS[lang] && DICTS[lang][key]) || DICTS.en[key] || key;
  if (p) for (const k in p) s = s.split('{' + k + '}').join(p[k]);
  return s;
}
const nf = {}; export const nfmt = n => (nf[lang] || (nf[lang] = new Intl.NumberFormat(lang === 'ar' ? 'ar-u-nu-latn' : lang))).format(n);
export const dateFmt = (ms, opts, tz) => new Intl.DateTimeFormat(lang === 'ar' ? 'ar-u-nu-latn' : lang, { ...opts, timeZone: tz || 'UTC' }).format(new Date(ms));
// civil date key -> readable text (formatted at noon UTC so the date never shifts)
export const keyFmt = (k, opts) => { const [y, m, d] = k.split('-').map(Number); return dateFmt(Date.UTC(y, m - 1, d, 12), opts, 'UTC') };
