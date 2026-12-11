// Cloudflare Worker for the roster site (v49).
// Serves the website files, plus a small API:
//   GET  /api/config        public settings for the pages (push app id, visitor-stats token, status page link)
//   GET  /api/health        "ok" when the site AND the Firebase database answer (for UptimeRobot)
//   GET  /api/pay-check     checks a Moyasar online payment (needs MOYASAR_SECRET)
//   POST /api/push          sends a phone alert through OneSignal (signed-in staff only; needs ONESIGNAL_KEY)
//   GET  /api/backups       list of nightly database backups in R2 (super admin only)
//   GET  /api/backups/get   download one backup (super admin only)
//   POST /api/backups/run   make a backup now (super admin only)
//   POST /api/sms/booking   booking confirmation text (the patient who booked)      needs SMS_TOKEN, SMS_SENDER (Taqnyat)
//   POST /api/sms/next      "your turn" text (front desk)
//   POST /api/sms/test      test text (hospital admin)
//   POST /api/nphies/status claim status check with NPHIES (finance or admin). Test mode until NPHIES is set up (see SETUP-v49.txt)
//   GET  /fhir/{hospital}/...  HL7 FHIR R4 read-only: staff, departments and duty schedules. No patient data. Needs the hospital's API key.
// Every day at 18:00 Saudi time, patients with a visit tomorrow get a reminder text (if the hospital turned it on; needs FIREBASE_SA).
// Every night at 03:00 Saudi time a full copy of the database is saved to the R2 bucket "roster-backups"
// (needs FIREBASE_SA: the Firebase service-account key, as a Secret). The 30 newest copies are kept.
//
// Settings live in Cloudflare: Workers & Pages -> duty-roster -> Settings -> Variables and Secrets.
//   Plain text: ONESIGNAL_APP_ID, CF_BEACON, STATUS_URL, SMS_SENDER      Secrets: MOYASAR_SECRET, ONESIGNAL_KEY, FIREBASE_SA, SMS_TOKEN

const PROJECT_DEFAULT = 'hmg-roster';
const KEEP = 30;
const json = (o, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });
const project = env => env.FIREBASE_PROJECT || PROJECT_DEFAULT;
const fsBase = env => `https://firestore.googleapis.com/v1/projects/${project(env)}/databases/(default)/documents`;

// ---------- small helpers
const b64u = buf => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const b64uStr = s => b64u(new TextEncoder().encode(s));
const unb64u = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4)), c => c.charCodeAt(0));
const fval = v => v == null ? undefined : 'stringValue' in v ? v.stringValue : 'booleanValue' in v ? v.booleanValue
  : 'integerValue' in v ? Number(v.integerValue) : 'doubleValue' in v ? v.doubleValue
  : 'arrayValue' in v ? (v.arrayValue.values || []).map(fval) : 'mapValue' in v ? fobj(v.mapValue.fields) : null;
const fobj = f => { const o = {}; for (const k in f || {}) o[k] = fval(f[k]); return o; };

// ---------- who is calling? (Firebase sign-in token, checked against Google's public keys)
let JWKS = null, JWKS_AT = 0;
async function verifyIdToken(request, env) {
  const h = request.headers.get('authorization') || '';
  const tok = h.startsWith('Bearer ') ? h.slice(7) : '';
  const parts = tok.split('.');
  if (parts.length !== 3) throw new Error('Not signed in.');
  const head = JSON.parse(new TextDecoder().decode(unb64u(parts[0])));
  const claims = JSON.parse(new TextDecoder().decode(unb64u(parts[1])));
  const now = Math.floor(Date.now() / 1000), p = project(env);
  if (head.alg !== 'RS256' || claims.aud !== p || claims.iss !== 'https://securetoken.google.com/' + p || !claims.sub || claims.exp < now || claims.iat > now + 300)
    throw new Error('Sign-in has expired. Please sign in again.');
  if (!JWKS || Date.now() - JWKS_AT > 3600e3) {
    const r = await fetch('https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com');
    JWKS = (await r.json()).keys || []; JWKS_AT = Date.now();
  }
  const jwk = JWKS.find(k => k.kid === head.kid);
  if (!jwk) throw new Error('Sign-in key not recognised. Please sign in again.');
  const key = await crypto.subtle.importKey('jwk', jwk, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['verify']);
  const ok = await crypto.subtle.verify('RSASSA-PKCS1-v1_5', key, unb64u(parts[2]), new TextEncoder().encode(parts[0] + '.' + parts[1]));
  if (!ok) throw new Error('Sign-in could not be checked.');
  return { uid: claims.sub, token: tok };
}
// Read one document as the caller (the database rules decide what they may see).
async function readAs(env, token, path) {
  const r = await fetch(`${fsBase(env)}/${path}`, { headers: { authorization: 'Bearer ' + token } });
  if (!r.ok) return null;
  const d = await r.json();
  return fobj(d.fields);
}

// ---------- service account (for the nightly backup)
async function saToken(env) {
  if (!env.FIREBASE_SA) throw new Error('FIREBASE_SA is not set in Cloudflare.');
  const sa = JSON.parse(env.FIREBASE_SA);
  const now = Math.floor(Date.now() / 1000);
  const unsigned = b64uStr(JSON.stringify({ alg: 'RS256', typ: 'JWT' })) + '.' + b64uStr(JSON.stringify({
    iss: sa.client_email, scope: 'https://www.googleapis.com/auth/datastore', aud: 'https://oauth2.googleapis.com/token', iat: now, exp: now + 3600 }));
  const der = Uint8Array.from(atob(sa.private_key.replace(/-----[^-]+-----/g, '').replace(/\s+/g, '')), c => c.charCodeAt(0));
  const key = await crypto.subtle.importKey('pkcs8', der, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['sign']);
  const sig = await crypto.subtle.sign('RSASSA-PKCS1-v1_5', key, new TextEncoder().encode(unsigned));
  const r = await fetch('https://oauth2.googleapis.com/token', { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: 'grant_type=urn%3Aietf%3Aparams%3Aoauth%3Agrant-type%3Ajwt-bearer&assertion=' + unsigned + '.' + b64u(sig) });
  const j = await r.json();
  if (!j.access_token) throw new Error('Google refused the service account: ' + (j.error_description || j.error || r.status));
  return { token: j.access_token, project: sa.project_id };
}
async function isSuper(env, uid) {
  const { token } = await saToken(env);
  const r = await fetch(`${fsBase(env)}/meta/owner`, { headers: { authorization: 'Bearer ' + token } });
  if (!r.ok) return false;
  return fobj((await r.json()).fields).uid === uid;
}

// ---------- nightly backup to R2: one query returns every document in the database
async function runBackup(env, by) {
  const at = new Date();
  const key = 'db/' + at.toISOString().replace(/[:.]/g, '-') + '.json';
  const status = { at: at.getTime(), by: by || 'schedule', ok: false, key: '', bytes: 0, err: '' };
  try {
    if (!env.BACKUPS) throw new Error('The R2 bucket is not linked (BACKUPS).');
    const { token } = await saToken(env);
    const r = await fetch(`${fsBase(env)}:runQuery`, { method: 'POST', headers: { authorization: 'Bearer ' + token, 'content-type': 'application/json' },
      body: JSON.stringify({ structuredQuery: { from: [{ allDescendants: true }] } }) });
    if (!r.ok) throw new Error('Database answered ' + r.status + ': ' + (await r.text()).slice(0, 300));
    const buf = await r.arrayBuffer();
    await env.BACKUPS.put(key, buf, { httpMetadata: { contentType: 'application/json' }, customMetadata: { project: project(env), by: status.by } });
    status.ok = true; status.key = key; status.bytes = buf.byteLength;
    const list = await env.BACKUPS.list({ prefix: 'db/', limit: 1000 });
    const old = list.objects.map(o => o.key).sort().reverse().slice(KEEP);
    if (old.length) await env.BACKUPS.delete(old);
  } catch (e) { status.err = String(e && e.message || e).slice(0, 500); }
  if (env.BACKUPS) await env.BACKUPS.put('status.json', JSON.stringify(status), { httpMetadata: { contentType: 'application/json' } });
  return status;
}
async function backupsApi(request, env, path) {
  let who; try { who = await verifyIdToken(request, env); } catch (e) { return json({ error: e.message }, 401); }
  if (!env.FIREBASE_SA) return json({ error: 'Server backups are not set up yet (FIREBASE_SA missing in Cloudflare).' }, 501);
  if (!env.BACKUPS) return json({ error: 'Server backups are not set up yet (R2 bucket not linked).' }, 501);
  try { if (!(await isSuper(env, who.uid))) return json({ error: 'Only the super admin can use server backups.' }, 403); }
  catch (e) { return json({ error: e.message }, 502); }
  if (path === '/api/backups' && request.method === 'GET') {
    const list = await env.BACKUPS.list({ prefix: 'db/', limit: 1000 });
    const st = await env.BACKUPS.get('status.json');
    return json({ items: list.objects.map(o => ({ key: o.key, size: o.size, at: o.uploaded })).sort((a, b) => a.key < b.key ? 1 : -1), last: st ? await st.json() : null });
  }
  if (path === '/api/backups/get' && request.method === 'GET') {
    const k = new URL(request.url).searchParams.get('key') || '';
    if (!/^db\/[0-9TZ-]+\.json$/.test(k)) return json({ error: 'Invalid backup name.' }, 400);
    const o = await env.BACKUPS.get(k);
    if (!o) return json({ error: 'Backup not found.' }, 404);
    return new Response(o.body, { headers: { 'content-type': 'application/json', 'cache-control': 'no-store', 'content-disposition': `attachment; filename="${k.slice(3)}"` } });
  }
  if (path === '/api/backups/run' && request.method === 'POST') return json(await runBackup(env, who.uid));
  return json({ error: 'Not found' }, 404);
}

// ---------- phone alerts (OneSignal). The alert text never contains patient details.
async function push(request, env) {
  if (!env.ONESIGNAL_KEY || !env.ONESIGNAL_APP_ID) return json({ error: 'Phone alerts are not set up yet.' }, 501);
  let who; try { who = await verifyIdToken(request, env); } catch (e) { return json({ error: e.message }, 401); }
  let b = {}; try { b = await request.json(); } catch (e) {}
  const me = await readAs(env, who.token, 'users/' + who.uid);
  if (!me || me.disabled) return json({ error: 'Only staff accounts can send alerts.' }, 403);
  const msg = { app_id: env.ONESIGNAL_APP_ID, target_channel: 'push', url: new URL(request.url).origin + '/',
    headings: { en: 'Duty roster', ar: 'جدول المناوبات' } };
  if (typeof b.to === 'string' && /^[A-Za-z0-9_-]{6,128}$/.test(b.to)) {
    if (b.to === who.uid) return json({ ok: true, skipped: 'self' });
    msg.include_aliases = { external_id: [b.to] };
    msg.contents = { en: 'You have a new notification. Open the app to read it.', ar: 'لديك إشعار جديد. افتح التطبيق لقراءته.' };
  } else if (typeof b.code === 'string' && /^[a-z]{2,10}$/.test(b.code) && typeof b.hosp === 'string' && /^[A-Za-z0-9_-]{1,64}$/.test(b.hosp)) {
    // emergency code: any active staff member of that hospital may call one
    const inH = (me.hosp || 'main') === b.hosp || (me.hosps || []).includes(b.hosp);
    if (!inH || me.role === 'viewer') return json({ error: 'Not a staff member of this hospital.' }, 403);
    const t = String(b.title || '').replace(/[\r\n]+/g, ' ').slice(0, 90);
    msg.filters = [{ field: 'tag', key: 'hosp', relation: '=', value: b.hosp }];
    msg.headings = { en: '🚨 ' + t.split(' — ')[0], ar: '🚨 ' + t.split(' — ')[0] };
    msg.contents = { en: t, ar: t };
    msg.priority = 10; msg.ttl = 600;
  } else if (typeof b.hosp === 'string' && /^[A-Za-z0-9_-]{1,64}$/.test(b.hosp)) {
    const owner = await readAs(env, who.token, 'meta/owner');
    const sup = owner && owner.uid === who.uid;
    const inH = (me.hosp || 'main') === b.hosp || (me.hosps || []).includes(b.hosp);
    if (!sup && !(inH && ['admin', 'head', 'quality'].includes(me.role))) return json({ error: 'Only managers can alert the whole hospital.' }, 403);
    const t = String(b.title || '').replace(/[\r\n]+/g, ' ').slice(0, 80);
    msg.filters = [{ field: 'tag', key: 'hosp', relation: '=', value: b.hosp }];
    msg.contents = { en: 'New announcement' + (t ? ': ' + t : ''), ar: 'إعلان جديد' + (t ? ': ' + t : '') };
  } else return json({ error: 'Nothing to send.' }, 400);
  const r = await fetch('https://api.onesignal.com/notifications?c=push', { method: 'POST',
    headers: { authorization: 'Key ' + env.ONESIGNAL_KEY, 'content-type': 'application/json' }, body: JSON.stringify(msg) });
  let j = {}; try { j = await r.json(); } catch (e) {}
  if (!r.ok) return json({ error: (j.errors && JSON.stringify(j.errors).slice(0, 200)) || ('OneSignal answered ' + r.status) }, 502);
  return json({ ok: true, id: j.id || '' });
}

// ---------- health check for UptimeRobot: the site answers AND the database answers
async function health(env) {
  const t = Date.now();
  let db = false;
  try { const r = await fetch(`${fsBase(env)}/pub/info`); db = r.ok || r.status === 404; } catch (e) {}
  return json({ ok: db, site: true, database: db, ms: Date.now() - t }, db ? 200 : 503);
}

// ---------- text messages (Taqnyat). Phone numbers are never stored by this server.
const ksaPhone = p => { const d = String(p || '').replace(/\D/g, ''); if (/^05\d{8}$/.test(d)) return '966' + d.slice(1); if (/^9665\d{8}$/.test(d)) return d; if (/^5\d{8}$/.test(d)) return '966' + d; return ''; };
async function smsSend(env, to, body) {
  const n = ksaPhone(to); if (!n) throw new Error('Not a Saudi mobile number.');
  const r = await fetch('https://api.taqnyat.sa/v1/messages', { method: 'POST', headers: { authorization: 'Bearer ' + env.SMS_TOKEN, 'content-type': 'application/json', accept: 'application/json' },
    body: JSON.stringify({ recipients: [n], body: body.slice(0, 600), sender: env.SMS_SENDER }) });
  if (!r.ok) throw new Error('SMS provider answered ' + r.status + ': ' + (await r.text()).slice(0, 160));
  return true;
}
const hPath = h => h === 'main' ? '' : 'hospitals/' + h + '/';
async function saGet(env, tok, path) { const r = await fetch(`${fsBase(env)}/${path}`, { headers: { authorization: 'Bearer ' + tok } }); if (!r.ok) return null; return fobj((await r.json()).fields); }
const hhmm = t => String(t || '').replace(/^(\d\d)(\d\d)$/, '$1:$2');
async function smsOnce(env, key) { if (!env.BACKUPS) return true; const k = 'sms/' + key; if (await env.BACKUPS.head(k)) return false; await env.BACKUPS.put(k, '1'); return true; }
async function smsApi(request, env, path) {
  if (!env.SMS_TOKEN || !env.SMS_SENDER) return json({ error: 'Text messages are not set up yet.' }, 501);
  let who; try { who = await verifyIdToken(request, env); } catch (e) { return json({ error: e.message }, 401); }
  let b = {}; try { b = await request.json(); } catch (e) {}
  const h = /^[A-Za-z0-9_-]{1,64}$/.test(b.h || '') ? b.h : 'main';
  if (path === '/api/sms/test') {
    const me = await readAs(env, who.token, 'users/' + who.uid);
    if (!me || me.role !== 'admin' || me.disabled) return json({ error: 'Only a hospital admin can send a test.' }, 403);
    try { await smsSend(env, b.to, 'Test message from the duty roster. رسالة تجريبية.'); return json({ ok: true }); } catch (e) { return json({ error: e.message }, 400); }
  }
  if (!/^[A-Za-z0-9_.-]{3,120}$/.test(b.id || '')) return json({ error: 'Invalid appointment.' }, 400);
  let sa; try { sa = await saToken(env); } catch (e) { return json({ error: e.message }, 501); }
  const ap = await saGet(env, sa.token, hPath(h) + 'appt/' + b.id), info = await saGet(env, sa.token, hPath(h) + 'appt/' + b.id + '/p/info');
  const cfg = (await saGet(env, sa.token, hPath(h) + 'app/config')) || {}, pub = (await saGet(env, sa.token, hPath(h) + 'pub/info')) || {};
  if (!ap || !info || !info.phone) return json({ ok: true, skipped: 'no phone' });
  const doc = ((cfg.staff || []).find(s => s.id === ap.staff) || {}).name || '', hn = pub.name || cfg.hospital || '';
  if (path === '/api/sms/booking') {
    if (ap.uid !== who.uid) return json({ error: 'Not your booking.' }, 403);
    if (!(cfg.sms || {}).confirm) return json({ ok: true, skipped: 'off' });
    if (!(await smsOnce(env, 'b-' + h + '-' + b.id))) return json({ ok: true, skipped: 'sent' });
    await smsSend(env, info.phone, `${hn}: Booked with ${doc} on ${ap.date} at ${hhmm(ap.time)}. تم الحجز مع ${doc} يوم ${ap.date} الساعة ${hhmm(ap.time)}.`);
    return json({ ok: true });
  }
  if (path === '/api/sms/next') {
    const me = await readAs(env, who.token, 'users/' + who.uid);
    const inH = me && ((me.hosp || 'main') === h || (me.hosps || []).includes(h));
    if (!me || me.disabled || !inH || !['admin', 'reception', 'nurse', 'employee', 'head'].includes(me.role)) return json({ error: 'Not allowed.' }, 403);
    if (!(cfg.sms || {}).next) return json({ ok: true, skipped: 'off' });
    if (!(await smsOnce(env, 'n-' + h + '-' + b.id))) return json({ ok: true, skipped: 'sent' });
    const room = ((cfg.staff || []).find(s => s.id === ap.staff) || {}).room || '';
    await smsSend(env, info.phone, `${hn}: It's your turn (#${ap.token || ''}) with ${doc}${room ? ', room ' + room : ''}. حان دورك (#${ap.token || ''}) مع ${doc}${room ? '، غرفة ' + room : ''}.`);
    return json({ ok: true });
  }
  return json({ error: 'Not found' }, 404);
}
// Daily reminder for tomorrow's visits, every hospital that turned it on.
async function smsReminders(env) {
  if (!env.SMS_TOKEN || !env.SMS_SENDER || !env.FIREBASE_SA) return { skipped: 'not set up' };
  const sa = await saToken(env);
  const t = new Date(Date.now() + 3 * 36e5 + 864e5).toISOString().slice(0, 10); // tomorrow in Saudi time
  const r = await fetch(`${fsBase(env)}:runQuery`, { method: 'POST', headers: { authorization: 'Bearer ' + sa.token, 'content-type': 'application/json' },
    body: JSON.stringify({ structuredQuery: { from: [{ collectionId: 'appt', allDescendants: true }], where: { fieldFilter: { field: { fieldPath: 'date' }, op: 'EQUAL', value: { stringValue: t } } } } }) });
  if (!r.ok) throw new Error('Database answered ' + r.status);
  const rows = (await r.json()).filter(x => x.document).map(x => ({ name: x.document.name.split('/documents/')[1], ...fobj(x.document.fields) })).filter(a => ['booked', 'confirmed'].includes(a.status));
  const cfgs = {}; let sent = 0, fail = 0;
  for (const a of rows.slice(0, 400)) {
    const h = a.name.startsWith('hospitals/') ? a.name.split('/')[1] : 'main';
    if (!(h in cfgs)) cfgs[h] = { cfg: (await saGet(env, sa.token, hPath(h) + 'app/config')) || {}, pub: (await saGet(env, sa.token, hPath(h) + 'pub/info')) || {} };
    const { cfg, pub } = cfgs[h]; if (!(cfg.sms || {}).remind) continue;
    const info = await saGet(env, sa.token, a.name + '/p/info'); if (!info || !info.phone) continue;
    if (!(await smsOnce(env, 'r-' + a.name.replace(/\//g, '_')))) continue;
    const doc = ((cfg.staff || []).find(s => s.id === a.staff) || {}).name || '', hn = pub.name || '';
    try { await smsSend(env, info.phone, `${hn}: Reminder, your visit with ${doc} is tomorrow ${a.date} at ${hhmm(a.time)}. تذكير: موعدك مع ${doc} غدًا ${a.date} الساعة ${hhmm(a.time)}.`); sent++; } catch (e) { fail++; }
  }
  return { date: t, found: rows.length, sent, fail };
}

async function payCheck(request, env) {
  const id = new URL(request.url).searchParams.get('id') || '';
  if (!/^[0-9a-f-]{36}$/i.test(id)) return json({ error: 'Invalid payment id.' }, 400);
  if (!env.MOYASAR_SECRET) return json({ error: 'Online payment is not set up yet (MOYASAR_SECRET missing in Cloudflare).' }, 501);
  const r = await fetch('https://api.moyasar.com/v1/payments/' + id, { headers: { Authorization: 'Basic ' + btoa(env.MOYASAR_SECRET + ':') } });
  let p = {}; try { p = await r.json(); } catch (e) {}
  if (!r.ok) return json({ error: p.message || ('Moyasar answered ' + r.status) }, r.status === 404 ? 404 : 502);
  return json({ id: p.id, status: p.status, amount: p.amount, currency: p.currency, metadata: p.metadata || {} });
}


// ---------- NPHIES (claims status). Sends only when the hospital's NPHIES certificate is set up:
//   NPHIES_URL (plain text, the $process-message address CHI gives you) and an mTLS certificate binding called NPHIES_CERT.
//   Without them every request runs in test mode: the message is built and returned, nothing leaves Cloudflare.
const NPH = 'http://nphies.sa/terminology/CodeSystem/';
function nphStatusBundle(c, cfg) {
  const id = crypto.randomUUID(), now = new Date().toISOString(), lic = String(cfg.license || ''), ins = String(c.payerId || '');
  return { resourceType: 'Bundle', id, meta: { profile: ['http://nphies.sa/fhir/ksa/nphies-fs/StructureDefinition/bundle|1.0.0'] }, type: 'message', timestamp: now,
    entry: [
      { fullUrl: 'urn:uuid:' + id + '-h', resource: { resourceType: 'MessageHeader', id: id + '-h',
        eventCoding: { system: NPH + 'ksa-message-events', code: 'status-check' },
        destination: [{ endpoint: 'http://nphies.sa/license/payer-license/' + ins, receiver: { type: 'Organization', identifier: { system: 'http://nphies.sa/license/payer-license', value: ins } } }],
        sender: { type: 'Organization', identifier: { system: 'http://nphies.sa/license/provider-license', value: lic } },
        source: { endpoint: 'http://provider.com' }, focus: [{ reference: 'urn:uuid:' + id + '-t' }] } },
      { fullUrl: 'urn:uuid:' + id + '-t', resource: { resourceType: 'Task', id: id + '-t', status: 'requested', intent: 'order', priority: 'routine',
        code: { coding: [{ system: NPH + 'task-code', code: 'status' }] },
        focus: { type: 'Claim', identifier: { system: 'http://nphies.sa/claim/identifier', value: String(c.nphiesId || '') } },
        authoredOn: now, lastModified: now,
        requester: { type: 'Organization', identifier: { system: 'http://nphies.sa/license/provider-license', value: lic } },
        owner: { type: 'Organization', identifier: { system: 'http://nphies.sa/license/payer-license', value: ins } } } }] };
}
// Reads NPHIES's answer: the claim outcome and approved amount, mapped to the app's claim statuses.
function nphRead(bundle) {
  const out = [];
  for (const e of (bundle && bundle.entry) || []) {
    const r = e.resource || {};
    if (r.resourceType !== 'ClaimResponse') continue;
    const id = ((r.identifier || [])[0] || {}).value || ((r.request || {}).identifier || {}).value || '';
    const tot = (r.total || []).find(t => ((t.category || {}).coding || []).some(c => c.code === 'benefit')) || {};
    const appr = tot.amount ? +tot.amount.value : null;
    const st = r.outcome === 'error' ? 'rejected' : r.outcome === 'partial' ? 'partial' : r.outcome === 'complete' ? (appr === 0 ? 'rejected' : 'approved') : 'submitted';
    const why = ((r.error || [])[0] || {}).code || {};
    out.push({ nphiesId: id, st, appr, reason: ((why.coding || [])[0] || {}).display || ((why.coding || [])[0] || {}).code || r.disposition || '' });
  }
  return out;
}
async function nphiesApi(request, env) {
  let who; try { who = await verifyIdToken(request, env); } catch (e) { return json({ error: e.message }, 401); }
  let b = {}; try { b = await request.json(); } catch (e) {}
  const h = /^[A-Za-z0-9_-]{1,64}$/.test(b.h || '') ? b.h : 'main';
  const me = await readAs(env, who.token, 'users/' + who.uid);
  const inH = me && ((me.hosp || 'main') === h || (me.hosps || []).includes(h));
  if (!me || me.disabled || !inH || !['admin', 'fin'].includes(me.role)) return json({ error: 'Only finance or a hospital admin can do this.' }, 403);
  const cfg = (await readAs(env, who.token, hPath(h) + 'claimcfg/cfg')) || {};
  const list = (Array.isArray(b.claims) ? b.claims : []).filter(c => c && /^[A-Za-z0-9_.:-]{1,80}$/.test(c.nphiesId || '')).slice(0, 20);
  if (!list.length) return json({ error: 'No claims with an NPHIES reference.' }, 400);
  const live = !!(env.NPHIES_URL && env.NPHIES_CERT && cfg.mode === 'live' && cfg.license);
  const res = [];
  for (const c of list) {
    const msg = nphStatusBundle(c, cfg);
    if (!live) { res.push({ id: c.id, test: true, sent: msg }); continue; }
    try {
      const r = await env.NPHIES_CERT.fetch(env.NPHIES_URL, { method: 'POST', headers: { 'content-type': 'application/fhir+json' }, body: JSON.stringify(msg) });
      const j = await r.json().catch(() => null);
      if (!r.ok || !j) { res.push({ id: c.id, error: 'NPHIES answered ' + r.status }); continue; }
      res.push({ id: c.id, result: nphRead(j)[0] || null });
    } catch (e) { res.push({ id: c.id, error: String(e.message || e).slice(0, 150) }); }
  }
  return json({ live, results: res });
}

// ---------- HL7 FHIR R4 (read-only): Organization, HealthcareService (departments), Practitioner, PractitionerRole, Schedule, Slot (duty shifts).
// Callers send "Authorization: Bearer <key>". The hospital admin makes the key in the app (Settings -> FHIR connection);
// only its SHA-256 hash is stored, in fhirkey/key.
const fhirJson = (o, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { 'content-type': 'application/fhir+json', 'cache-control': 'no-store', 'access-control-allow-origin': '*' } });
const oo = (code, text, s) => fhirJson({ resourceType: 'OperationOutcome', issue: [{ severity: 'error', code, diagnostics: text }] }, s);
const sha256 = async t => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t)))].map(x => x.toString(16).padStart(2, '0')).join('');
const FHIR_TYPES = ['Organization', 'HealthcareService', 'Practitioner', 'PractitionerRole', 'Schedule', 'Slot'];
async function saList(env, tok, path) {
  const out = []; let pt = '';
  do {
    const r = await fetch(`${fsBase(env)}/${path}?pageSize=300${pt ? '&pageToken=' + encodeURIComponent(pt) : ''}`, { headers: { authorization: 'Bearer ' + tok } });
    if (!r.ok) break; const j = await r.json();
    for (const d of j.documents || []) out.push({ id: d.name.split('/').pop(), ...fobj(d.fields) });
    pt = j.nextPageToken || '';
  } while (pt);
  return out;
}
const ksaIso = (date, hm, addDay) => { const d = new Date(date + 'T' + hm + ':00+03:00'); if (addDay) d.setUTCDate(d.getUTCDate() + 1); return d.toISOString().replace('.000Z', '+00:00'); };
function fhirBuild(h, base, cfg, pub, scheds, q) {
  const staff = (cfg.staff || []).filter(s => !s.hide), depts = cfg.depts || [], codes = cfg.codes || [];
  const org = { resourceType: 'Organization', id: h, active: true, name: pub.name || cfg.hospital || h, type: [{ coding: [{ system: 'http://terminology.hl7.org/CodeSystem/organization-type', code: 'prov', display: 'Healthcare Provider' }] }] };
  const orgRef = { reference: 'Organization/' + h, display: org.name };
  const dId = d => String(d.id || d.name || d).replace(/[^A-Za-z0-9.-]/g, '-').slice(0, 60);
  const dName = id => { const d = depts.find(x => (x.id || x.name || x) === id); return d ? (d.name || d) : id || ''; };
  const R = { Organization: [org], HealthcareService: [], Practitioner: [], PractitionerRole: [], Schedule: [], Slot: [] };
  for (const d of depts) R.HealthcareService.push({ resourceType: 'HealthcareService', id: dId(d), active: true, providedBy: orgRef, name: d.name || String(d) });
  for (const s of staff) {
    const pid = String(s.id).replace(/[^A-Za-z0-9.-]/g, '-');
    R.Practitioner.push({ resourceType: 'Practitioner', id: pid, active: true, name: [{ text: s.name }],
      ...(s.title ? { qualification: [{ code: { text: s.title } }] } : {}),
      ...(s.langs ? { communication: String(s.langs).split(/[,،]/).map(x => x.trim()).filter(Boolean).map(t => ({ text: t })) } : {}) });
    R.PractitionerRole.push({ resourceType: 'PractitionerRole', id: pid, active: true, practitioner: { reference: 'Practitioner/' + pid, display: s.name }, organization: orgRef,
      ...(s.title ? { code: [{ text: s.title }] } : {}), ...(s.dept ? { healthcareService: [{ reference: 'HealthcareService/' + dId(s.dept), display: dName(s.dept) }] } : {}) });
    R.Schedule.push({ resourceType: 'Schedule', id: pid, active: true, serviceType: [{ text: 'Duty roster' }], actor: [{ reference: 'Practitioner/' + pid, display: s.name }] });
  }
  if (q.type === 'Slot') {
    const today = new Date(Date.now() + 3 * 3600e3).toISOString().slice(0, 10);
    const from = /^\d{4}-\d\d-\d\d$/.test(q.start || '') ? q.start : today;
    let to = /^\d{4}-\d\d-\d\d$/.test(q.end || '') ? q.end : new Date(Date.parse(from) + 6 * 864e5).toISOString().slice(0, 10);
    if (Date.parse(to) - Date.parse(from) > 62 * 864e5) to = new Date(Date.parse(from) + 62 * 864e5).toISOString().slice(0, 10);
    const ids = new Set(staff.map(s => String(s.id)));
    for (const sc of scheds) {
      const sid = String(sc.staff || sc.id); if (!ids.has(sid) || (q.schedule && q.schedule !== sid.replace(/[^A-Za-z0-9.-]/g, '-'))) continue;
      for (const ym in sc.m || {}) for (const day in sc.m[ym]) {
        const date = ym + '-' + String(day).padStart(2, '0'); if (date < from || date > to) continue;
        const cd = codes.find(c => c.c === sc.m[ym][day]); const mt = cd && /^(\d\d:\d\d)-(\d\d:\d\d)$/.exec(cd.h || ''); if (!mt) continue;
        const pid = sid.replace(/[^A-Za-z0-9.-]/g, '-');
        R.Slot.push({ resourceType: 'Slot', id: pid + '-' + date + '-' + cd.c.replace(/[^A-Za-z0-9]/g, ''), schedule: { reference: 'Schedule/' + pid }, status: 'busy',
          serviceType: [{ text: cd.d || cd.c }], start: ksaIso(date, mt[1]), end: ksaIso(date, mt[2], mt[2] <= mt[1]), comment: 'On duty: ' + cd.c });
      }
    }
  }
  return R;
}
async function fhirApi(request, env, p) {
  if (request.method === 'OPTIONS') return new Response(null, { headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': 'authorization', 'access-control-allow-methods': 'GET' } });
  if (request.method !== 'GET') return oo('not-supported', 'Read-only server.', 405);
  const m = /^\/fhir\/([A-Za-z0-9_-]{1,64})\/?([A-Za-z]*)\/?([A-Za-z0-9.-]{0,80})$/.exec(p);
  if (!m) return oo('not-found', 'Unknown address.', 404);
  const [, h, type, id] = m, url = new URL(request.url), base = url.origin + '/fhir/' + h;
  if (type === 'metadata') return fhirJson({ resourceType: 'CapabilityStatement', status: 'active', date: '2026-12-12', kind: 'instance', fhirVersion: '4.0.1', format: ['json'],
    software: { name: 'Duty roster', version: 'v49' }, implementation: { description: 'Staff, departments and duty schedules (read-only). No patient data.', url: base },
    rest: [{ mode: 'server', security: { description: 'Send the API key from the app as: Authorization: Bearer <key>' },
      resource: FHIR_TYPES.map(t => ({ type: t, interaction: [{ code: 'read' }, { code: 'search-type' }], ...(t === 'Slot' ? { searchParam: [{ name: 'start', type: 'date' }, { name: 'end', type: 'date' }, { name: 'schedule', type: 'reference' }] } : {}) })) }] });
  if (!FHIR_TYPES.includes(type)) return oo('not-supported', 'Supported: ' + FHIR_TYPES.join(', ') + ', metadata.', 404);
  let sa; try { sa = await saToken(env); } catch (e) { return oo('exception', 'FHIR is not set up on the server.', 501); }
  const keyDoc = await saGet(env, sa.token, hPath(h) + 'fhirkey/key');
  const auth = request.headers.get('authorization') || '', key = auth.startsWith('Bearer ') ? auth.slice(7).trim() : '';
  if (!keyDoc || !keyDoc.hash || keyDoc.off || !key || (await sha256(key)) !== keyDoc.hash) return oo('login', 'Missing or wrong API key.', 401);
  const cfg = (await saGet(env, sa.token, hPath(h) + 'app/config')) || {}, pub = (await saGet(env, sa.token, hPath(h) + 'pub/info')) || {};
  const q = { type, start: (url.searchParams.get('start') || '').slice(0, 10), end: (url.searchParams.get('end') || '').slice(0, 10), schedule: (url.searchParams.get('schedule') || '').replace(/^Schedule\//, '') };
  if (type === 'Slot' && id) { const x = /^(.+)-(\d{4}-\d\d-\d\d)-/.exec(id); if (x) { q.start = q.end = x[2]; q.schedule = x[1]; } }
  const scheds = type === 'Slot' ? await saList(env, sa.token, hPath(h) + 'sched') : [];
  const R = fhirBuild(h, base, cfg, pub, scheds, q)[type];
  if (id) { const r = R.find(x => x.id === id); return r ? fhirJson(r) : oo('not-found', type + '/' + id + ' not found.', 404); }
  return fhirJson({ resourceType: 'Bundle', type: 'searchset', total: R.length, link: [{ relation: 'self', url: url.href }], entry: R.map(r => ({ fullUrl: base + '/' + type + '/' + r.id, resource: r, search: { mode: 'match' } })) });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url), p = url.pathname;
    try {
      if (p === '/api/config' && request.method === 'GET')
        return new Response(JSON.stringify({ onesignal: env.ONESIGNAL_APP_ID || '', push: !!(env.ONESIGNAL_APP_ID && env.ONESIGNAL_KEY),
          beacon: env.CF_BEACON || '', status: env.STATUS_URL || '', backups: !!(env.FIREBASE_SA && env.BACKUPS), sms: !!(env.SMS_TOKEN && env.SMS_SENDER), nphies: !!(env.NPHIES_URL && env.NPHIES_CERT), fhir: !!env.FIREBASE_SA }),
          { headers: { 'content-type': 'application/json', 'cache-control': 'public, max-age=300' } });
      if (p === '/api/health') return health(env);
      if (p === '/api/pay-check' && request.method === 'GET') return payCheck(request, env);
      if (p === '/api/push' && request.method === 'POST') return push(request, env);
      if (p.startsWith('/api/backups')) return backupsApi(request, env, p);
      if (p.startsWith('/api/sms/') && request.method === 'POST') return smsApi(request, env, p);
      if (p === '/api/nphies/status' && request.method === 'POST') return nphiesApi(request, env);
      if (p.startsWith('/fhir/')) return fhirApi(request, env, p);
      if (p.startsWith('/api/')) return json({ error: 'Not found' }, 404);
    } catch (e) { return json({ error: 'Server error: ' + String(e && e.message || e).slice(0, 200) }, 500); }
    return env.ASSETS.fetch(request);
  },
  async scheduled(event, env, ctx) { ctx.waitUntil(event.cron === '0 15 * * *' ? smsReminders(env).catch(() => {}) : runBackup(env, 'schedule')); }
};
