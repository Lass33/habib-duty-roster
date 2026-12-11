// Used by .github/workflows/apps.yml: writes the Capacitor settings for the Android and iPhone apps from apps.json.
// The apps open the live website; www/index.html is only shown when there is no internet.
const fs = require('fs'), c = require('./apps.json');
fs.mkdirSync('www', { recursive: true });
fs.writeFileSync('www/index.html', `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><title>Lass</title>
<style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#05070B;color:#E8EEF6;font:16px -apple-system,system-ui,sans-serif;text-align:center;padding:24px}
b{font-size:30px;letter-spacing:.22em}p{color:#9AA6B6}a{display:inline-block;margin-top:14px;background:#22D3EE;color:#05070B;border-radius:999px;padding:12px 22px;font-weight:700;text-decoration:none}</style></head>
<body><div><b>LASS</b><p>No internet connection.<br>لا يوجد اتصال بالإنترنت.</p><a href="${c.url}">Try again · إعادة المحاولة</a></div></body></html>`);
fs.mkdirSync('assets', { recursive: true });
fs.copyFileSync('../app-store-icon-1024.png', 'assets/icon-only.png');
fs.copyFileSync('../app-store-icon-1024.png', 'assets/logo.png');
fs.copyFileSync('../app-store-icon-1024.png', 'assets/logo-dark.png');
fs.writeFileSync('capacitor.config.json', JSON.stringify({
  appId: c.appId, appName: c.name, webDir: 'www',
  server: { url: c.url, cleartext: false, errorPath: 'index.html',
    allowNavigation: [new URL(c.url).host, '*.firebaseapp.com', '*.web.app', 'accounts.google.com'] },
  android: { backgroundColor: '#05070B', allowMixedContent: false },
  ios: { backgroundColor: '#05070B', contentInset: 'never', limitsNavigationsToAppBoundDomains: false }
}, null, 1));
console.log('Capacitor settings written for', c.url);
