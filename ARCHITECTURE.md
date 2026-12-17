# Architecture

Vanilla JavaScript (native ES modules, no bundler, no framework), Capacitor for Android, GitHub Actions for builds. Everything is free.

```
www/
  index.html            shell only
  css/                  design-system.css (tokens, themes) + components.css (layout, components, motion; logical properties for RTL)
  fonts/                self-hosted OFL fonts
  data/quran/           verified dataset + manifest.json (provenance, checksums, verification) + licence
  js/
    app.js              bootstrap, router render loop, onboarding, lock screen, global event delegation
    core/               state (in-memory + IndexedDB write-through), db, schema (defaults, sanitize, legacy conversion), backup (plain/encrypted),
                        i18n + lang/{en,fr,ar}, icons, ui (sheets, toasts, components), router, ctx, theme
    salah/              engine (pure prayer maths, time zones), stats (pure), notify (schedule builder + Capacitor), view
    quran/              data loader/search, meta, refs (curated verse/dua references), view (list, reader, audio, khatmah)
    worship/            tasbih + quranic duas
    growth/             goals, journal, insights
    more/               hijri, tools (qibla, zakat), view (qibla, calendar, ramadan, zakat, mosque, about), settings
  sw.js                 offline cache (stamped by CI)
scripts/                build-quran-data, stamp-build, patch-android
tests/                  unit (node:test) and e2e (Playwright, Python)
```

**Pure vs UI.** Anything with logic (engine, stats, hijri, tools, schema, backup, notify.buildSchedule) imports nothing from the DOM and is unit-tested in Node. Views return HTML strings; user actions are routed by `data-a` / `data-c` / `data-i` attributes to handlers registered in `actions` / `changes` / `inputs`. A test fails if any attribute has no handler.

**Data.** `state.js` keeps the whole state in memory and writes changes through to IndexedDB (stores: `kv`, `days`, `journal`) in batches. Every piece of data, stored or imported, goes through `schema.sanitize()`: unknown keys are dropped, numbers clamped, dates validated. `meta.schema` is the schema version; add a migration step in `state.init()` when it changes, and never delete the old data before the new data is verified.

**Time.** Prayer times are instants computed for a civil date in the location's IANA time zone, so they do not depend on the phone's zone. The day for logging flips at Fajr (Isha after midnight belongs to the previous day).

**Religious content rules.** Quran text and translations only come from the verified dataset (checksums enforced by tests). Duas are references into that dataset (tests check each reference contains the expected wording). Nothing religious is generated. `quran/refs.js` holds the content manifest shown in About.

**Adding a language.** Add `core/lang/xx.js` with the same keys (the test enforces it), register it in `i18n.js`, and add the option to the language selectors.
