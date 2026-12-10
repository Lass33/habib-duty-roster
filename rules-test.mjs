// Database rules test: checks who may read and write what, role by role, on Google's own test database (emulator).
// Run on any computer with Node.js 18+ and Java 11+:
//   cd tools/rules-test && npm install && npx firebase emulators:exec --only firestore --project demo-roster "node rules.test.mjs"
import { initializeTestEnvironment, assertFails, assertSucceeds } from '@firebase/rules-unit-testing';
import { readFileSync } from 'fs';
import { doc, getDoc, setDoc, updateDoc, deleteDoc, addDoc, collection, getDocs, query, where, serverTimestamp, writeBatch, Timestamp } from 'firebase/firestore';

const env = await initializeTestEnvironment({ projectId: 'demo-roster', firestore: { rules: readFileSync('firestore.rules', 'utf8'), host: '127.0.0.1', port: 8080 } });
const U = {
  owner: { role: 'admin', name: 'Owner', hosp: 'main' }, admin: { role: 'admin', name: 'Admin', hosp: 'main' },
  doc1: { role: 'employee', name: 'Dr A', staff: 's1', hosp: 'main' }, doc2: { role: 'employee', name: 'Dr B', staff: 's2', hosp: 'main' },
  nurse: { role: 'nurse', name: 'Nurse', hosp: 'main' }, rec: { role: 'reception', name: 'Rec', hosp: 'main' },
  head: { role: 'head', name: 'Head', hosp: 'main' }, store: { role: 'store', name: 'Store', hosp: 'main' }, pharm: { role: 'pharm', name: 'Pharm', hosp: 'main' },
  maint: { role: 'maint', name: 'Maint', hosp: 'main' }, quality: { role: 'quality', name: 'Qual', hosp: 'main' }, fin: { role: 'fin', name: 'Fin', hosp: 'main' },
  hr: { role: 'hr', name: 'HR', hosp: 'main' }, other: { role: 'admin', name: 'Other admin', hosp: 'h2' }, paused: { role: 'employee', name: 'Paused', staff: 's3', hosp: 'main', disabled: true },
};
const now = Date.now(), old = now - 400 * 864e5;
await env.withSecurityRulesDisabled(async c => {
  const db = c.firestore();
  await setDoc(doc(db, 'meta/owner'), { uid: 'owner' });
  for (const [uid, u] of Object.entries(U)) await setDoc(doc(db, 'users', uid), u);
  await setDoc(doc(db, 'app/config'), { org: 'Test', staff: [] });
  await setDoc(doc(db, 'hospitals/h2/app/config'), { org: 'Branch' });
  await setDoc(doc(db, 'hospitals/h2/pay/r1'), { net: 1, by: 'other' });
  await setDoc(doc(db, 'private/contacts'), { m: { s1: '055' } });
  await setDoc(doc(db, 'private/clock'), { code: 'GOOD', until: now + 120000 });
  await setDoc(doc(db, 'sched/s1'), { m: {} });
  await setDoc(doc(db, 'pay/r1'), { net: 100, by: 'rec' });
  await setDoc(doc(db, 'appt/a1'), { uid: 'pat1', status: 'done', staff: 's1', date: '2026-12-01' });
  await setDoc(doc(db, 'appt/a2'), { uid: 'pat1', status: 'booked', staff: 's1', date: '2026-12-20' });
  await setDoc(doc(db, 'appt/a1/p/info'), { uid: 'pat1', name: 'Ali', phone: '055' });
  await setDoc(doc(db, 'swapb/o1'), { uid: 'doc1', staff: 's1', date: '2026-12-12', code: 'D', status: 'open' });
  await setDoc(doc(db, 'pol/p1'), { title: 'Hand hygiene', ver: 2, roles: [], signs: {} });
  await setDoc(doc(db, 'inc/i1'), { by: 'nurse', what: 'x', status: 'new', ini: 'AK' });
  await setDoc(doc(db, 'log/old'), { uid: 'admin', at: old, action: 'login' });
  await setDoc(doc(db, 'log/new'), { uid: 'admin', at: now, action: 'login' });
  await setDoc(doc(db, 'ctrl/c1'), { by: 'pharm', status: 'pending', qty: 2 });
  await setDoc(doc(db, 'kiosk/desk'), { code: 'DESK', until: now + 120000 });
  await setDoc(doc(db, 'queue/2026-12-10'), { n: 3, date: '2026-12-10' });
  await setDoc(doc(db, 'appt/a3'), { uid: 'pat1', status: 'booked', staff: 's1', date: '2026-12-10', startTs: Timestamp.fromMillis(now + 36e5) });
  await setDoc(doc(db, 'appt/a3/p/info'), { uid: 'pat1', name: 'Ali', phone: '055' });
  await setDoc(doc(db, 'ho/h1'), { from: 'nurse', date: '2026-12-10', items: [{ ini: 'AK' }], ack: {} });
  await setDoc(doc(db, 'ann/n1'), { title: 'Fire drill', reads: {}, at: now });
});
const as = uid => env.authenticatedContext(uid).firestore(), anon = env.unauthenticatedContext().firestore();
let pass = 0, fail = 0;
async function t(name, p) { try { await p; pass++; console.log('  ok  ', name) } catch (e) { fail++; console.log('  FAIL', name, '-', e.message.split('\n')[0]) } }
const ok = (n, p) => t(n, assertSucceeds(p)), no = (n, p) => t(n, assertFails(p));

console.log('\nPrivacy');
await ok('admin reads mobile numbers', getDoc(doc(as('admin'), 'private/contacts')));
await no('doctor cannot read mobile numbers', getDoc(doc(as('doc1'), 'private/contacts')));
await no('nurse cannot read mobile numbers', getDoc(doc(as('nurse'), 'private/contacts')));
await no('signed-out visitor cannot read payments', getDoc(doc(anon, 'pay/r1')));
await no('paused account cannot read roster settings', getDoc(doc(as('paused'), 'app/config')));
console.log('\nRoster');
await ok('admin writes the roster', setDoc(doc(as('admin'), 'sched/s1'), { m: { '2026-12': { 1: 'D' } } }));
await no('doctor cannot write the roster directly', setDoc(doc(as('doc1'), 'sched/s1'), { m: { '2026-12': { 1: 'OFF' } } }));
console.log('\nOther hospitals');
await no('admin of another branch cannot read main payments', getDoc(doc(as('other'), 'pay/r1')));
await no('main admin cannot read branch payments', getDoc(doc(as('admin'), 'hospitals/h2/pay/r1')));
await ok('super admin reads branch payments', getDoc(doc(as('owner'), 'hospitals/h2/pay/r1')));
await no('admin cannot give themselves extra branches', updateDoc(doc(as('admin'), 'users/admin'), { hosps: ['h2'] }));
console.log('\nER and beds (initials only)');
await ok('nurse adds ER case with initials', addDoc(collection(as('nurse'), 'er'), { ini: 'AK', esi: 2, open: true, arr: now }));
await no('nurse cannot add ER case with a name', addDoc(collection(as('nurse'), 'er'), { ini: 'AK', name: 'Ahmed Khalid', esi: 2 }));
await no('finance cannot read the ER board', getDocs(collection(as('fin'), 'er')));
console.log('\nPayments');
await ok('reception takes a payment', setDoc(doc(as('rec'), 'pay/r2'), { net: 150, by: 'rec' }));
await no('nobody edits a receipt', updateDoc(doc(as('admin'), 'pay/r1'), { net: 1 }));
await ok('finance reads payments', getDoc(doc(as('fin'), 'pay/r1')));
await no('doctor cannot read payments', getDoc(doc(as('doc1'), 'pay/r1')));
await no('quality officer cannot read payments', getDoc(doc(as('quality'), 'pay/r1')));
console.log('\nPatients');
await ok('patient reads own visit details', getDoc(doc(as('pat1'), 'appt/a1/p/info')));
await no('another patient cannot read them', getDoc(doc(as('pat2'), 'appt/a1/p/info')));
await ok('patient rates own finished visit', setDoc(doc(as('pat1'), 'pfb/a1'), { uid: 'pat1', staff: 's1', stars: 4, text: 'Good', date: '2026-12-01', at: now }));
await no('patient cannot rate a visit not yet done', setDoc(doc(as('pat1'), 'pfb/a2'), { uid: 'pat1', staff: 's1', stars: 5, text: '', date: '2026-12-20', at: now }));
await no('patient cannot rate someone else\'s visit', setDoc(doc(as('pat2'), 'pfb/a1'), { uid: 'pat2', staff: 's1', stars: 1, text: '', at: now }));
console.log('\nClock in / out');
await ok('clock in with the current code', setDoc(doc(as('doc1'), 'att/doc1_2026-12-10'), { uid: 'doc1', staff: 's1', name: 'Dr A', role: 'employee', date: '2026-12-10', in: serverTimestamp(), code: 'GOOD' }));
await no('clock in with an old code fails', setDoc(doc(as('doc2'), 'att/doc2_2026-12-10'), { uid: 'doc2', staff: 's2', name: 'Dr B', role: 'employee', date: '2026-12-10', in: serverTimestamp(), code: 'OLD' }));
await no('cannot type your own clock-in time', setDoc(doc(as('doc2'), 'att/doc2_2026-12-10'), { uid: 'doc2', staff: 's2', name: 'Dr B', role: 'employee', date: '2026-12-10', in: new Date(), code: 'GOOD' }));
await no('cannot clock in for a colleague', setDoc(doc(as('doc2'), 'att/doc1_2026-12-11'), { uid: 'doc1', staff: 's1', date: '2026-12-11', in: serverTimestamp(), code: 'GOOD' }));
console.log('\nSwap board');
await no('doctor cannot take own offer', updateDoc(doc(as('doc1'), 'swapb/o1'), { status: 'claimed', claimBy: 'doc1', claimStaff: 's1', claimName: '', claimDate: '', claimAt: now }));
await ok('colleague takes the offer', updateDoc(doc(as('doc2'), 'swapb/o1'), { status: 'claimed', claimBy: 'doc2', claimStaff: 's2', claimName: 'Dr B', claimDate: '', claimAt: now }));
await no('colleague cannot approve it', updateDoc(doc(as('doc2'), 'swapb/o1'), { status: 'approved' }));
console.log('\nPolicies');
await ok('nurse signs current version', updateDoc(doc(as('nurse'), 'pol/p1'), { 'signs.nurse': { v: 2, at: now, name: 'Nurse' } }));
await no('nurse cannot sign for someone else', updateDoc(doc(as('nurse'), 'pol/p1'), { 'signs.doc1': { v: 2, at: now } }));
await no('nurse cannot edit the policy text', updateDoc(doc(as('nurse'), 'pol/p1'), { title: 'Changed' }));
await ok('quality officer edits the policy', updateDoc(doc(as('quality'), 'pol/p1'), { title: 'Hand hygiene v3' }));
console.log('\nIncidents');
await ok('nurse reads own report', getDoc(doc(as('nurse'), 'inc/i1')));
await no('doctor cannot read someone else\'s report', getDoc(doc(as('doc1'), 'inc/i1')));
await ok('quality officer updates it', updateDoc(doc(as('quality'), 'inc/i1'), { status: 'review' }));
await no('report with a patient name is refused', addDoc(collection(as('nurse'), 'inc'), { by: 'nurse', what: 'x', status: 'new', name: 'Ahmed' }));
console.log('\nStock and controlled drugs');
await ok('pharmacist reads stock', getDocs(collection(as('pharm'), 'items')));
await no('pharmacist cannot confirm own controlled drug', updateDoc(doc(as('pharm'), 'ctrl/c1'), { status: 'done', witness: 'pharm' }));
await ok('store officer confirms it', updateDoc(doc(as('store'), 'ctrl/c1'), { status: 'done', witness: 'store' }));
await no('nurse cannot change stock', setDoc(doc(as('nurse'), 'items/x'), { name: 'x', qty: 100 }));
console.log('\nFinance rates');
await ok('finance saves hourly rates', setDoc(doc(as('fin'), 'private/pay'), { r: { s1: 100 } }));
await no('finance cannot read mobile numbers', getDoc(doc(as('fin'), 'private/contacts')));
console.log('\nActivity log');
await no('nobody deletes a log entry under one year', deleteDoc(doc(as('admin'), 'log/new')));
await ok('admin deletes entries older than one year', deleteDoc(doc(as('admin'), 'log/old')));
await no('doctor cannot read the log', getDoc(doc(as('doc1'), 'log/new')));
console.log('\nError reports');
await ok('signed-in user sends an error report', addDoc(collection(as('nurse'), 'errs'), { msg: 'x', src: '', view: 'beds', role: 'nurse', v: 'v42', ua: '', uid: 'nurse', at: now }));
await no('error report with extra data is refused', addDoc(collection(as('nurse'), 'errs'), { msg: 'x', uid: 'nurse', at: now, patient: 'Ali' }));
await no('nurse cannot read error reports', getDocs(collection(as('nurse'), 'errs')));

console.log('\nShift handover');
await ok('doctor reads handovers', getDoc(doc(as('doc1'), 'ho/h1')));
await no('receptionist cannot read handovers', getDoc(doc(as('rec'), 'ho/h1')));
await ok('doctor confirms receipt', updateDoc(doc(as('doc1'), 'ho/h1'), { 'ack.doc1': { at: now, name: 'Dr A' } }));
await no('doctor cannot change the handover', updateDoc(doc(as('doc1'), 'ho/h1'), { items: [] }));
await no('handover with a patient name is refused', addDoc(collection(as('nurse'), 'ho'), { from: 'nurse', items: [], name: 'Ahmed' }));
console.log('\nAnnouncements');
await ok('quality officer posts', addDoc(collection(as('quality'), 'ann'), { title: 'x', reads: {}, at: now }));
await no('nurse cannot post', addDoc(collection(as('nurse'), 'ann'), { title: 'x', reads: {}, at: now }));
await ok('nurse marks as read', updateDoc(doc(as('nurse'), 'ann/n1'), { 'reads.nurse': now }));
await no('nurse cannot mark for someone else', updateDoc(doc(as('nurse'), 'ann/n1'), { 'reads.doc1': now }));
console.log('\nSelf check-in and pre-visit form');
await no('patient cannot read the reception code', getDoc(doc(as('pat1'), 'kiosk/desk')));
const ci = (u, code, tok) => { const b = writeBatch(as(u)); b.update(doc(as(u), 'queue/2026-12-10'), { n: 4 }); b.update(doc(as(u), 'appt/a3'), { status: 'checked', token: tok, checkedAt: now, selfIn: true, code }); return b.commit(); };
await no('check-in with a wrong code fails', ci('pat1', 'WRONG', 4));
await no('check-in with a made-up number fails', ci('pat1', 'DESK', 1));
await no('another patient cannot check in for them', ci('pat2', 'DESK', 4));
await ok('patient checks in with the current code', ci('pat1', 'DESK', 4));
await ok('patient fills the pre-visit form', updateDoc(doc(as('pat1'), 'appt/a3/p/info'), { pre: { reason: 'Cough', allergy: 'no' } }));
await no('patient cannot change other visit details', updateDoc(doc(as('pat1'), 'appt/a3/p/info'), { name: 'Other' }));
await no('another patient cannot fill it', updateDoc(doc(as('pat2'), 'appt/a3/p/info'), { pre: { reason: 'x' } }));

console.log('\nFree trials');
const tr = u => ({ hosp: 'Al Noor Clinic', city: 'Riyadh', beds: 40, name: 'Dr Noor', job: '', phone: '', email: 'n@x.sa', status: 'pending', at: now, uid: u });
await ok('new user files own trial request', setDoc(doc(as('newbie'), 'trials/newbie'), tr('newbie')));
await no('cannot file a request for someone else', setDoc(doc(as('newbie'), 'trials/someone'), tr('someone')));
await no('cannot approve own request', updateDoc(doc(as('newbie'), 'trials/newbie'), { status: 'approved' }));
await no('hospital admin cannot read trial requests', getDoc(doc(as('admin'), 'trials/newbie')));
await no('hospital admin cannot change their plan', setDoc(doc(as('admin'), 'hospitals/main'), { plan: { status: 'active' } }, { merge: true }));

console.log(`\n${pass} passed, ${fail} failed`);
await env.cleanup(); process.exit(fail ? 1 : 0);
