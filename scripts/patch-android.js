// Adds permissions the app needs: exact alarms (prayer reminders) + location (auto city).
const fs=require('fs');
const f='android/app/src/main/AndroidManifest.xml';
let x=fs.readFileSync(f,'utf8');
const perms=['android.permission.POST_NOTIFICATIONS','android.permission.SCHEDULE_EXACT_ALARM','android.permission.USE_EXACT_ALARM','android.permission.RECEIVE_BOOT_COMPLETED','android.permission.ACCESS_COARSE_LOCATION','android.permission.ACCESS_FINE_LOCATION'];
for(const p of perms){ if(!x.includes(p)) x=x.replace('</manifest>',`    <uses-permission android:name="${p}" />\n</manifest>`); }
fs.writeFileSync(f,x);
console.log('Manifest patched');
