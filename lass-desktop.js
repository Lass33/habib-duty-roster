// Lass desktop app (Electron). Opens the live website, so every website update shows here straight away.
// Used by .github/workflows/apps.yml. Settings come from apps.json.
const { app, BrowserWindow, shell, Menu, session, nativeTheme } = require('electron');
const path = require('path');
const cfg = require('./apps.json');
const SITE = new URL(cfg.url);
// Sign-in pages that must stay inside the app (Firebase / Google sign-in).
const INSIDE = [SITE.host, 'accounts.google.com', /\.firebaseapp\.com$/, /\.web\.app$/];
const inside = u => { try { const h = new URL(u).host; return INSIDE.some(x => typeof x === 'string' ? x === h : x.test(h)); } catch (e) { return false; } };
const OFFLINE = `data:text/html;charset=utf-8,${encodeURIComponent(`<!doctype html><html><head><meta name="viewport" content="width=device-width"><title>Lass</title>
<style>body{margin:0;height:100vh;display:grid;place-items:center;background:#05070B;color:#E8EEF6;font:16px system-ui,sans-serif;text-align:center}
b{font-size:28px;letter-spacing:.2em}p{color:#9AA6B6}button{margin-top:12px;background:#22D3EE;color:#05070B;border:0;border-radius:999px;padding:12px 22px;font-weight:700;cursor:pointer}</style></head>
<body><div><b>LASS</b><p>No internet connection.<br>لا يوجد اتصال بالإنترنت.</p><button onclick="location.href='${SITE.href}'">Try again · إعادة المحاولة</button></div></body></html>`)}`;

if (!app.requestSingleInstanceLock()) app.quit();
let win;
function create() {
  win = new BrowserWindow({
    width: 1360, height: 880, minWidth: 380, minHeight: 600, title: cfg.name || 'Lass',
    backgroundColor: nativeTheme.shouldUseDarkColors ? '#05070B' : '#F7F9FC', show: false,
    icon: path.join(__dirname, 'icon.png'), autoHideMenuBar: true,
    webPreferences: { contextIsolation: true, nodeIntegration: false, sandbox: true, spellcheck: true }
  });
  win.once('ready-to-show', () => win.show());
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (inside(url)) return { action: 'allow' };
    shell.openExternal(url); return { action: 'deny' };
  });
  win.webContents.on('will-navigate', (e, url) => { if (!inside(url) && !url.startsWith('data:')) { e.preventDefault(); shell.openExternal(url); } });
  win.webContents.on('did-fail-load', (e, code, desc, url, main) => { if (main && code !== -3) win.loadURL(OFFLINE); });
  win.loadURL(SITE.href);
}
app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });
app.whenReady().then(() => {
  // Only allow what the website needs: notifications and clipboard. Camera/mic are refused.
  session.defaultSession.setPermissionRequestHandler((wc, perm, cb) => cb(['notifications', 'clipboard-sanitized-write', 'fullscreen'].includes(perm)));
  if (process.platform === 'darwin') Menu.setApplicationMenu(Menu.buildFromTemplate([{ role: 'appMenu' }, { role: 'editMenu' }, { role: 'viewMenu' }, { role: 'windowMenu' }]));
  else Menu.setApplicationMenu(null);
  create();
  app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) create(); });
});
app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });
