# QA checklist: Istiqama 0.2.0

Status key: **PASS** = verified by an automated test that actually ran. **NOT VERIFIED** = could not be tested in the build environment (needs a real Android phone or a live service). **NOT BUILT** = deliberately not included yet.

Automated evidence: `npm test` (40 unit/static tests), `python3 tests/e2e/smoke.py` (42 checks in real headless Chromium), `python3 tests/e2e/offline.py` (8 checks). Both e2e suites also run in CI.

## Passing (automated)
| Area | Status | Evidence |
|---|---|---|
| Navigation, 5 tabs, 21 routes, unknown route fallback, rapid navigation | PASS | e2e: every route renders; static test: no dead links |
| No dead buttons (every data-a/data-c/data-i has a handler) | PASS | `project.test.js` |
| Prayer calculation (6 methods, Standard/Hanafi Asr, manual offsets, bounded high-latitude Fajr/Isha) | PASS (sanity windows) | `engine.test.js`. These are regression/sanity checks, **not** a comparison with an official timetable |
| Time zones & DST (times are real instants in the city's zone; Paris DST day; independent of phone TZ) | PASS | `engine.test.js` |
| Isha after midnight belongs to the previous day | PASS | `schedule()` test + e2e |
| Prayer tracking: on time / later / not prayed / not applicable, time, note, reasons, history editing, calendar | PASS | e2e |
| Statistics and supportive insights (no streaks/scores) | PASS | `logic.test.js`, e2e |
| Qada counter | PASS | e2e |
| Reminder schedule building (counts, toggles, lead time, channels, never in the past) | PASS | `logic.test.js` |
| Storage: IndexedDB persistence across reload | PASS | e2e |
| Migration from v0.1.x (localStorage to IndexedDB, nothing lost, old copy kept) | PASS | e2e + `data.test.js` |
| Backup export / restore (plain), encrypted AES-256-GCM backup, wrong passphrase, tampering, hostile or garbage input | PASS | `data.test.js` + e2e (real download and restore) |
| PIN lock (salted PBKDF2): set, lock, wrong PIN, unlock, remove | PASS | e2e |
| Quran: 114 surahs, 6,236 ayahs, 30 juz, translations aligned, checksums, anchors | PASS | `quran-data.test.js` |
| Quran: surah/juz lists, search (reference, name, Arabic and translation text), reader, bookmarks, notes, favourites/revision list, memorization mode, display modes, night mode, Khatmah plan | PASS | e2e |
| Quranic duas (22 entries) reference the intended verses | PASS | `quran-data.test.js` keyword checks |
| Tasbih (presets, custom, undo, reset, target, quiet mode) | PASS | e2e |
| Qibla bearing and distance | PASS | `engine.test.js` (London, New York, Jakarta, Sydney) |
| Hijri calendar (Umm al-Qura), offset, converter both ways, Ramadan info | PASS | `logic.test.js`, e2e |
| Zakat calculator | PASS | `engine.test.js`, e2e |
| Goals (create/edit/pause/archive/delete/check-in/reflection), journal (autosave, search, delete), insights, Friday card, welcome-back card | PASS | e2e |
| Languages EN/FR/AR: identical keys and placeholders, every used key exists | PASS | `i18n.test.js` |
| Real RTL layout in Arabic (mirrored nav, layout) | PASS | e2e (geometry check) + screenshots |
| Light and dark themes | PASS | e2e |
| Offline: installed PWA reloads offline, Quran, tracking and journal work, cache replaced on a new build | PASS | `offline.py` |
| No third-party hosts (only the two optional features) | PASS | `project.test.js` |
| Small screens (320 px) without horizontal overflow, EN and AR | PASS | e2e |
| Basic accessibility: every control has an accessible name, unique ids, aria-current, dialog focus handling | PASS (basic) | e2e |
| Performance: longest surah renders < 1.5 s | PASS (desktop Chromium) | e2e |

## NOT VERIFIED (needs a real Android phone or a live service)
- Reminder **delivery** with the app closed, after reboot, with battery optimisation, and the exact-alarm permission flow. The logic and scheduling are built; delivery has not been observed.
- Notification small icon, channels (sound / vibrate / silent), Android 13+ permission prompt.
- Compass sensor accuracy and permission behaviour on real devices.
- Geolocation permission flow inside the Android WebView.
- Backup **file sharing** through the Capacitor Filesystem + Share plugins (the clipboard fallback is tested on web only).
- Quran **audio** streaming (the everyayah.com URL pattern and reciter folder names were written from memory and could not be checked from the build environment).
- Mosque finder (OpenStreetMap Overpass query) against the live service.
- APK install, in-place update with the persistent signing key, Android back-button behaviour, ES modules and JSON fetch served from Capacitor's local server.
- Real-world prayer-time accuracy for your city against the official timetable (use Settings > Compare with an official timetable).
- Screen reader behaviour (TalkBack) beyond the structural checks above; contrast ratios were not measured.

## NOT BUILT (honest gaps)
- Hadith-based adhkar and duas, and the Islamic education lessons: need sourced, licensed, reviewed content. Not shown rather than risking errors.
- Human review of the Quran data, translations and dua selection: **pending**.
- Adhan audio (needs a licensed recording), offline Quran audio download, background audio playback.
- Mushaf-page reading mode (page layout data and fonts have licence constraints).
- Biometric unlock, at-rest encryption of journal/records (the PIN is a screen lock; backups can be encrypted).
- Map-based Qibla; Qur'an memorization goals beyond the memorization mode, revision list and normal goals.
- City names are not translated; the Hijri calendar uses Umm al-Qura (with manual offset), not local moon sighting.
