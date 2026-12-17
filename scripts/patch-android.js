// Patches the freshly generated android/ project (run after `cap add android`).
// Fails loudly if an expected pattern is missing, so we never silently ship a wrong build.
const fs = require('fs');
const die = m => { console.error('PATCH FAILED: ' + m); process.exit(1); };

/* ---- AndroidManifest.xml ---- */
const mf = 'android/app/src/main/AndroidManifest.xml';
let x = fs.readFileSync(mf, 'utf8');
const perms = ['android.permission.POST_NOTIFICATIONS', 'android.permission.SCHEDULE_EXACT_ALARM', 'android.permission.USE_EXACT_ALARM',
  'android.permission.RECEIVE_BOOT_COMPLETED', 'android.permission.ACCESS_COARSE_LOCATION', 'android.permission.ACCESS_FINE_LOCATION'];
for (const p of perms) if (!x.includes(p)) x = x.replace('</manifest>', `    <uses-permission android:name="${p}" />\n</manifest>`);
// Privacy: stop Android from copying app data (prayer log, journal) into the user's cloud backup.
if (/android:allowBackup="/.test(x)) x = x.replace(/android:allowBackup="[^"]*"/, 'android:allowBackup="false"');
else if (/<application/.test(x)) x = x.replace('<application', '<application android:allowBackup="false"');
else die('no <application> tag in manifest');
if (!/android:allowBackup="false"/.test(x)) die('allowBackup not disabled');
fs.writeFileSync(mf, x);

/* ---- app/build.gradle: version + release signing ---- */
const gf = 'android/app/build.gradle';
let g = fs.readFileSync(gf, 'utf8');
const pkg = JSON.parse(fs.readFileSync('package.json', 'utf8'));
const code = parseInt(process.env.GITHUB_RUN_NUMBER || '1', 10);
if (!/versionCode\s+\d+/.test(g) || !/versionName\s+"[^"]*"/.test(g)) die('versionCode/versionName not found');
g = g.replace(/versionCode\s+\d+/, `versionCode ${code}`).replace(/versionName\s+"[^"]*"/, `versionName "${pkg.version}"`);
if (process.env.KEYSTORE_PATH) {
  if (!/buildTypes\s*\{\s*release\s*\{/.test(g)) die('buildTypes.release block not found');
  const signing = `signingConfigs {
        release {
            storeFile file(System.getenv("KEYSTORE_PATH"))
            storePassword System.getenv("KEYSTORE_PASSWORD")
            keyAlias System.getenv("KEY_ALIAS")
            keyPassword System.getenv("KEY_PASSWORD")
        }
    }
    `;
  g = g.replace(/buildTypes\s*\{\s*release\s*\{/, m => signing + m + '\n            signingConfig signingConfigs.release');
  console.log('Release signing configured.');
} else {
  console.warn('No KEYSTORE_PATH: release signing NOT configured (debug build only).');
}
fs.writeFileSync(gf, g);
console.log(`Patched: allowBackup=false, versionName ${pkg.version}, versionCode ${code}`);
