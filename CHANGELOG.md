# Changelog

## 0.2.0: the full companion (milestones 1 to 11)
Architecture
- Split the single HTML file into ES modules with a design system (new palette, light and dark), custom icon set, bottom sheets, toasts, transitions, loading/empty/error states.
- IndexedDB storage with schema validation on every load and import; one-time, non-destructive migration from v0.1.x.
- Backups: plain and AES-256-GCM encrypted, restore with validation, share via Capacitor.
- PIN screen lock.
- Service worker rewritten: per-build cache, full offline precache, update replaces the cache.
Features
- Home: dashboard with live countdown, one-tap marking of the current prayer, upcoming prayers not markable, daily Quran verse, goals, Friday card, welcome-back card, customisable sections.
- Salah: city time zones (fixes times for non-local cities), Isha after midnight, high-latitude handling, Qada counter, reason tags and kinder insights, month calendar, official-timetable comparison, per-prayer reminders, alert styles, exact-alarm status.
- Quran: full verified text (114 surahs), English (Saheeh International) and French (Hamidullah), search, juz, bookmarks, notes, revision list, Khatmah plans, memorization mode, night mode, optional online audio.
- Worship: tasbih with multiple counters and quiet mode; 22 Quranic duas in 10 categories.
- Journey: goals by category, journal with prompts and search, insights, Friday review.
- More: Qibla compass, Hijri calendar with offset and converter, Ramadan section, Zakat calculator, optional mosque finder, About and sources.
- English, French and Arabic with real RTL.
Quality
- 40 unit/static tests, 42 + 8 end-to-end checks in headless Chromium, run in CI.
Not included (see QA_CHECKLIST.md): hadith adhkar, education lessons, Adhan audio, Mushaf pages, biometric lock, offline audio, real-device verification.

## 0.1.1: stabilization
Signing key in CI, service-worker fix, local fonts, backup off, restore from backup, tests.
