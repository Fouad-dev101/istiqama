// Curated references. Only REFERENCES live here: the Arabic text and translations always come from the verified Quran dataset.
export const DAILY = [[2, 152], [2, 153], [2, 186], [2, 255], [2, 286], [3, 139], [3, 173], [4, 103], [11, 114], [13, 28], [14, 7], [17, 78], [20, 14], [20, 132], [23, 1], [29, 45], [33, 41], [39, 53], [40, 60], [65, 3], [70, 23], [93, 3], [94, 5], [94, 6], [2, 45], [2, 238], [7, 205], [24, 35], [29, 69], [3, 159]];
// category -> entries { s, a (first ayah), b (last ayah, optional), kw (normalised Arabic fragment used by tests to confirm the reference is the intended dua) }
export const DUAS = {
  forgiveness: [{ s: 7, a: 23, kw: 'ظلمنا' }, { s: 23, a: 118, kw: 'اغفر وارحم' }, { s: 3, a: 147, kw: 'اغفر لنا ذنوبنا' }, { s: 59, a: 10, kw: 'اغفر لنا ولاخوننا' }],
  hardTimes: [{ s: 21, a: 87, kw: 'لا اله الا انت سبحنك' }, { s: 21, a: 83, kw: 'مسني الضر' }, { s: 2, a: 286, kw: 'لا تواخذنا' }],
  guidance: [{ s: 3, a: 8, kw: 'لا تزغ' }, { s: 18, a: 10, kw: 'من لدنك رحمه' }, { s: 2, a: 201, kw: 'حسنه' }],
  salah: [{ s: 14, a: 40, kw: 'مقيم الصلوه' }, { s: 2, a: 127, kw: 'تقبل منا' }],
  family: [{ s: 17, a: 24, kw: 'ارحمهما' }, { s: 14, a: 41, kw: 'ولولدي' }, { s: 25, a: 74, kw: 'ازوجنا' }],
  knowledge: [{ s: 20, a: 114, kw: 'زدني علما' }, { s: 20, a: 25, b: 28, kw: 'اشرح لي صدري' }],
  provision: [{ s: 28, a: 24, kw: 'فقير' }],
  gratitude: [{ s: 27, a: 19, kw: 'اوزعني' }],
  protection: [{ s: 113, a: 1, b: 5, kw: 'اعوذ برب الفلق' }, { s: 114, a: 1, b: 6, kw: 'اعوذ برب الناس' }],
  travel: [{ s: 43, a: 13, b: 14, kw: 'سبحن الذي سخر' }]
};
export const FRIDAY = { kahf: 18, salawat: [33, 56] };
export const CONTENT_MANIFEST = [
  { id: 'quran', what: 'Quran Arabic text (Uthmani) and translations', source: 'quran-json 3.1.2 (quranenc.com text; Saheeh International and Hamidullah via tanzil.net)', license: 'CC-BY-SA-4.0', verification: 'Machine-verified (counts and cross-check with a second dataset). Human review pending.' },
  { id: 'duas', what: 'Quranic supplications (verse references only; text from the Quran dataset)', source: 'Own selection of references, text from the verified dataset', license: 'n/a', verification: 'References test-checked against expected Arabic wording. Human review pending.' },
  { id: 'tasbih', what: 'Five common dhikr phrases used as counter presets', source: 'Standard phrases, no virtue or hadith claim attached', license: 'n/a', verification: 'Pending human review of spelling.' },
  { id: 'adhkar', what: 'Hadith-based adhkar and duas', source: 'NOT INCLUDED', license: '-', verification: 'Needs a sourced dataset with per-entry references and scholarly review.' },
  { id: 'education', what: 'Islamic education lessons', source: 'NOT INCLUDED', license: '-', verification: 'Needs verified, properly licensed material.' }
];
