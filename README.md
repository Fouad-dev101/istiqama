<p align="center"><img src="docs/logo.png" width="200" alt="Istiqama"></p>

# Istiqama (إستقامة)
A private, shame-free Salah consistency app. Local-first, no accounts, no tracking, no ads. HTML/CSS/vanilla JS wrapped with Capacitor. All tooling is free.

## One-time setup: signing key (required for updatable APKs)
Android only installs an update over an existing app if both APKs are signed with the **same key**. Without your own key, GitHub builds a new random key every run, and every update would force an uninstall (and data loss). Do this once:

1. Create the key (needs Java; keep the file and passwords **safe and backed up, if you lose them you can never update the app**):
   ```
   keytool -genkeypair -v -keystore istiqama-release.jks -alias istiqama -keyalg RSA -keysize 2048 -validity 10000
   ```
2. Convert it to text.
   - Windows PowerShell: `[Convert]::ToBase64String([IO.File]::ReadAllBytes("istiqama-release.jks")) | Set-Clipboard`
   - Mac/Linux: `base64 -w0 istiqama-release.jks`
3. GitHub repo > **Settings > Secrets and variables > Actions > New repository secret**, add four secrets:
   `KEYSTORE_B64` (the text from step 2), `KEYSTORE_PASSWORD`, `KEY_ALIAS` (`istiqama`), `KEY_PASSWORD`.
4. Never commit the `.jks` file (it is in `.gitignore`).

## Get the APK
- Push to `main`, open the **Actions** tab, download the **istiqama-apk** artifact.
- Or release: `git tag v0.1.1 && git push origin v0.1.1`. The signed APK is attached to the GitHub Release automatically.
- If the secrets are missing the build still runs but produces a *debug* APK and prints a warning.

## Moving from v0.1.0 (debug-signed) to v0.1.1+ (your own key)
This one time Android will not update in place, so move your data across:
1. In the **old** app: Settings > **Export my data**, then copy all the text it shows (it is also copied to the clipboard). Paste it into a note on your phone.
2. Uninstall the old app, install the new signed APK.
3. In the new app: Settings > **Restore from backup**, paste, press Restore.
From now on every update installs over the old one and keeps your data.

## Development
```
npm ci
npm test                       # 40 unit/static tests
npm run serve                  # http://localhost:8765 (then, in another terminal:)
npm run e2e                    # needs: pip install playwright && python -m playwright install chromium
npm run data:build             # regenerate + re-verify the Quran data files (only if you change the source)
```
Read `ARCHITECTURE.md` first. `QA_CHECKLIST.md` lists what is verified and, honestly, what is not.

## Privacy
- Data stays on the device (WebView storage). No servers, no analytics.
- Fonts are bundled (SIL OFL, see `www/fonts/LICENSE-*.txt`). The only network features are two optional ones you tap yourself: Quran audio (everyayah.com) and the mosque finder (OpenStreetMap Overpass).
- Android cloud backup of app data is switched off.

## Known limits
See `QA_CHECKLIST.md`. Not yet tested on real devices (reminder delivery above all). Quran data is machine-verified, **human review pending**. Hadith adhkar and education lessons are intentionally absent until sourced and reviewed. Quran data files are CC-BY-SA-4.0 (see `www/data/quran`).
