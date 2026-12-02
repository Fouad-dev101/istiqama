# Istiqama: Salah consistency app (Android APK)

Free stack: HTML/JS app wrapped with Capacitor, APK built by GitHub Actions. No paid services.

## Get the APK (no Android Studio needed)
1. Create a GitHub repo and push this folder to it (`git init`, `git add .`, `git commit`, `git push`).
2. Open the repo's **Actions** tab. "Build APK" runs on every push (or press "Run workflow").
3. When it's green (about 5 min), open the run, download the **istiqama-apk** artifact, unzip it to get `app-debug.apk`.
4. Send it to your phone, open it, allow "install unknown apps" when asked.

## Build locally instead
Needs Node 20, JDK 17, Android Studio (free).
```
npm install
npx cap add android
npx @capacitor/assets generate --android --iconBackgroundColor "#0A1226" --splashBackgroundColor "#0A1226"
node scripts/patch-android.js
npx cap sync android
npx cap open android      # then Build > Build APK(s)
```

## Edit the app
All code is `www/index.html`. After changes, push again (or `npx cap sync android` locally).

## Notes
- Reminders use native Android notifications, so they fire with the app closed. They are scheduled 5 days ahead each time you open the app, so open it at least every few days.
- Data lives on the phone only (WebView storage). Use Settings > Export before uninstalling.
- The debug APK installs fine for personal use. A Play Store release needs a signed release build.
- No Quran/adhkar yet: add them only from a verified dataset (e.g. Tanzil text).
