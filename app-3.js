// ---------- accounts, roles and live data (Firebase)
const APPV='v45',FBV='10.12.2',LOGIN_DOMAIN='example.com';
const FBC=window.FIREBASE_CONFIG||{};
const C_=(c,d,h,hrs,cat)=>({c,d,h,hrs,cat,min:0});
const DEFAULT_CODES=[C_('D','Day shift','8:00-20:00',12,'day'),C_('E','Evening shift','10:00-22:00',12,'evening'),C_('N','Night shift','20:00-8:00',12,'night'),C_('AD','Admin day','9:00-19:00',10,'admin'),C_('OR','Orientation','',0,'admin'),C_('AL','Annual leave','',0,'leave'),C_('EL','Eid leave','',0,'leave'),C_('EmL','Emergency leave','',0,'leave'),C_('SL','Sick leave','',0,'leave'),C_('OFF','Off request','',0,'off')];
let HID='main',isOwner=false,hosps={},hospUnsub=null,appls={},applUnsub=null,myAppl=null,myFiles={},myApplUnsub=null,myFilesUnsub=null,kickSel=new Set(),apFilter='pending';
const HP=p=>HID==='main'?p:'hospitals/'+HID+'/'+p;
let usersErr='',fb=null,fs=null,auth=null,authUser=null,meDoc=null,meUnsub=null,role='viewer',myStaff=null,live=true,ready=false,syncState='loading',ptimer=null,committing=false,pendingRemote=false,adminWarn='',unsubs=[],usersList={},screen='loading',gateMsg='',busy=false;
const remote={cfg:null,sch:{},priv:null},last={};
const isAdmin=()=>role==='admin';
const isWork=v=>{const c=codeOf(v);return !!c&&WORK.includes(c.cat)};
const locked=()=>(S.lockedMonths||[]).includes(S.cur);
const maxOf=sid=>{const s=S.staff.find(x=>x.id===sid);const raw=s&&s.max!==''&&s.max!=null?s.max:S.defMax;const v=+raw;return raw!==''&&raw!=null&&Number.isFinite(v)&&v>0?v:null};
const workCount=sid=>Object.values(month()[sid]||{}).filter(isWork).length;
const visStaff=()=>S.staff;
const editCfg=sid=>(S.edit||{})[sid]||{};
const editOn=sid=>!!editCfg(sid).on;
const chgLim=sid=>{const v=editCfg(sid).lim;return v===''||v==null||!Number.isFinite(+v)?null:+v};
const chgUsed=(sid,k)=>(((S.chg||{})[k||S.cur])||{})[sid]||0;
const chgLeft=sid=>{const l=chgLim(sid);return l==null?Infinity:Math.max(0,l-chgUsed(sid))};
function addChg(sid,n){if(role!=='employee'||!n)return;S.chg=S.chg||{};const k=S.cur;(S.chg[k]=S.chg[k]||{})[sid]=chgUsed(sid)+n}
const canRow=sid=>role==='admin'||(role==='employee'&&sid===myStaff&&!locked()&&editOn(sid)&&chgLeft(sid)>0);
const stable=o=>JSON.stringify(o,(k,v)=>v&&typeof v==='object'&&!Array.isArray(v)?Object.keys(v).sort().reduce((a,x)=>(a[x]=v[x],a),{}):v);
const cleanId=id=>String(id||'').trim().toLowerCase().replace(/[^a-z0-9_-]/g,'');
const loginEmail=id=>'r'+cleanId(id).replace(/_/g,'-')+'.'+Date.now().toString(36)+'@'+LOGIN_DOMAIN;
const fbErr=e=>{const c=(e&&e.code)||'';return c.includes('invalid-credential')||c.includes('wrong-password')||c==='no-user'?'Wrong ID, email, mobile or password.':c.includes('too-many-requests')?'Too many tries. Wait a few minutes and try again.':c.includes('weak-password')?'The password must be at least 6 characters.':c.includes('network')||c.includes('unavailable')?'No internet connection. Try again.':c.includes('permission-denied')?'You do not have permission for this.':'Something went wrong ('+(c||'error')+').'};

function buildDocs(){const out={},cfg=JSON.parse(JSON.stringify(S));for(const k of ['months','cur','saved','users','locks','chg'])delete cfg[k];cfg.staff=cfg.staff.map(({mob,emp,...r})=>r);out['app/config']=cfg;
 if(role==='admin'){const m={},e={};for(const st of S.staff){if(st.mob)m[st.id]=st.mob;if(st.emp)e[st.id]=st.emp}out['private/contacts']={m,e};out['pub/info']=pubInfo()}
 for(const st of S.staff){const m={};for(const k in S.months){const r=S.months[k][st.id];if(r&&Object.keys(r).length)m[k]=r}const ch={};for(const k in (S.chg||{}))if(S.chg[k][st.id])ch[k]=S.chg[k][st.id];out['sched/'+st.id]=Object.keys(ch).length?{staff:st.id,m,chg:ch}:{staff:st.id,m}}return out}
function computeRole(){adminWarn='';
 if(!authUser||!meDoc){role='viewer';myStaff=null;return}
 if(isOwner||(meDoc.role==='admin'&&inMyH(HID))){role='admin';myStaff=null;return}
 if(['reception','hr','store','maint','nurse','quality','pharm','fin'].includes(meDoc.role)&&inMyH(HID)){role=meDoc.role;myStaff=null;return}
 if(meDoc.role==='head'&&inMyH(HID)){role='head';myStaff=meDoc.staff&&S.staff.some(x=>x.id===meDoc.staff)?meDoc.staff:null;return}
 if(meDoc.role==='employee'&&meDoc.staff&&S.staff.some(x=>x.id===meDoc.staff)){role='employee';myStaff=meDoc.staff;return}
 role='viewer';myStaff=null;if(meDoc.role==='employee')adminWarn='Your account is not linked to a doctor yet. Ask the admin.'}
function fromRemote(){if(!remote.cfg)return;const cur=S.cur;S=JSON.parse(JSON.stringify(remote.cfg));S.cur=cur;S.months={};S.lockedMonths=S.lockedMonths||[];
 const pm=remote.priv&&remote.priv.m;const pe=remote.priv&&remote.priv.e;for(const st of S.staff){st.mob=pm?(pm[st.id]||''):'';if(pe&&pe[st.id])st.emp=pe[st.id]}
 S.chg={};for(const id in remote.sch){const d=remote.sch[id];if(!d||!d.staff)continue;const m=d.m||{};for(const k in m)(S.months[k]=S.months[k]||{})[d.staff]=JSON.parse(JSON.stringify(m[k]));for(const k in (d.chg||{}))(S.chg[k]=S.chg[k]||{})[d.staff]=d.chg[k]}
 computeRole();if(brush==='__swap'&&!isAdmin())brush='';if(brush&&brush!=='__swap'&&!codeOf(brush))brush=S.codes[0]?S.codes[0].c:''}
function onRemote(){if(dirty||ptimer||committing||paint||$('#ov.on')){pendingRemote=true;return}fromRemote();applyDoc();render()}
function scheduleCommit(){dirty=true;clearTimeout(ptimer);ptimer=setTimeout(commit,600);status()}
async function commit(){ptimer=null;if(committing){ptimer=setTimeout(commit,400);return}committing=true;status();let ok=true;
 if(role==='employee'){let n=0;try{n=await proposeEdits()}catch(e){ok=false;toast(fbErr(e))}committing=false;dirty=!ok;syncState=ok?'saved':'error';if(ok){undo.length=0;render();toast(n?`Sent to the manager for approval (${n} day${n===1?'':'s'}).`:'Nothing changed.')}else status();return}
 const changes=[],notes=actNotes.splice(0);let cfgCh=false;
 try{const docs=buildDocs(),mine=p=>role==='admin'||(role==='employee'&&p==='sched/'+myStaff);
  for(const p in docs){if(!mine(p))continue;const j=stable(docs[p]);if(last[p]!==j){try{if(p.startsWith('sched/')){const o=last[p]?JSON.parse(last[p]):{};changes.push(...schedDiff(docs[p].staff||o.staff,o.m,docs[p].m))}else if(p==='app/config')cfgCh=true}catch(x){}await fb.setDoc(fb.doc(fs,HP(p)),JSON.parse(j));last[p]=j;cacheLocal(p,JSON.parse(j))}}
  if(role==='admin')for(const p of Object.keys(last))if(p.startsWith('sched/')&&!(p in docs)){await fb.deleteDoc(fb.doc(fs,HP(p)));delete last[p];delete remote.sch[p.slice(6)]}}
 catch(e){ok=false;toast(fbErr(e))}
if(ok&&role==='admin')setTimeout(writePubHosp,300);
 if(ok&&(changes.length||cfgCh||notes.length))logAct('save',[...notes,changes.length?`${changes.length} shift change${changes.length===1?'':'s'}`:'',cfgCh?'Settings, doctors or codes changed':''].filter(Boolean).join(' · '),changes);else if(!ok)actNotes.unshift(...notes);
 committing=false;if(!ptimer){dirty=!ok;syncState=ok?'saved':'error'}status();
 if(ok&&pendingRemote&&!ptimer){pendingRemote=false;fromRemote();render()}}
async function saveNow(quiet){if(!live||!dirty)return true;if(committing){await new Promise(r=>setTimeout(r,400));return saveNow(quiet)}clearTimeout(ptimer);await commit();const ok=syncState!=='error';if(ok&&!quiet&&role!=='employee')toast('Saved ✓ Everyone can see the changes now.');return ok}

function cacheLocal(p,o){if(p==='app/config')remote.cfg=o;else if(p==='private/contacts')remote.priv=o;else if(p.startsWith('sched/'))remote.sch[p.slice(6)]=o}
function stopData(){unsubs.forEach(u=>{try{u()}catch(e){}});unsubs=[];remote.cfg=null;remote.sch={};remote.priv=null;for(const k in last)delete last[k];ready=false}
function subscribeData(){stopData();try{subscribeReqs()}catch(e){console.error(e)}const admin=(meDoc&&meDoc.role==='admin')||isOwner;let gotCfg=false,gotSch=false,gotPriv=!admin;
 const slow=setTimeout(()=>{if(!ready){syncState='slow';status()}},10000);
 const first=()=>{if(!gotCfg||!gotSch||!gotPriv||ready)return;ready=true;clearTimeout(slow);syncState='saved';
  if(!remote.cfg){if(!authUser){screen='login';gateMsg='';render();return}screen='noaccess';gateMsg='The roster has not been set up yet.';render();return}
  screen='app';fromRemote();applyDoc();render()};
 const fail=e=>{clearTimeout(slow);if(e&&e.code==='permission-denied'){if(!authUser){screen='login';render();return}if(!meDoc){screen='noaccess';render();return}}syncState='error';status()};
 unsubs.push(fb.onSnapshot(fb.doc(fs,HP('app/config')),sn=>{remote.cfg=sn.exists()?sn.data():null;if(sn.exists())last['app/config']=stable(sn.data());gotCfg=true;if(!ready)first();else onRemote()},fail));
 const ownRow=false;
 if(ownRow)unsubs.push(fb.onSnapshot(fb.doc(fs,HP('sched'),meDoc.staff),sn=>{const n={};if(sn.exists()){n[sn.id]=sn.data();last['sched/'+sn.id]=stable(sn.data())}remote.sch=n;gotSch=true;if(!ready)first();else onRemote()},fail));
 else unsubs.push(fb.onSnapshot(fb.collection(fs,HP('sched')),q=>{const n={};q.forEach(dd=>{n[dd.id]=dd.data();last['sched/'+dd.id]=stable(dd.data())});for(const p of Object.keys(last))if(p.startsWith('sched/')&&!(p.slice(6) in n))delete last[p];remote.sch=n;gotSch=true;if(!ready)first();else onRemote()},fail));
 if(admin){unsubs.push(fb.onSnapshot(fb.doc(fs,HP('private/contacts')),sn=>{remote.priv=sn.exists()?sn.data():null;if(sn.exists())last['private/contacts']=stable(sn.data());gotPriv=true;if(!ready)first();else onRemote()},e=>{gotPriv=true;if(!ready)first()}));
  unsubs.push(fb.onSnapshot(isOwner?fb.collection(fs,'users'):fb.query(fb.collection(fs,'users'),fb.where('hosp','==',HID)),q=>{const n={};q.forEach(dd=>{const u=dd.data();if((u.hosp||'main')===HID)n[dd.id]=u});usersList=n;usersErr='';const ul=$('.umgr');if(ul&&$('#ov.on')&&!document.activeElement.closest('#addU'))usersModal()},er=>{usersErr=(er&&er.code)||'error';console.error(er)}))}}

async function startFirebase(){
 if(!FBC.apiKey||/PASTE/i.test(FBC.apiKey)){screen='notconfigured';render();return}
 try{const [a,b,c]=await Promise.all([import(`https://www.gstatic.com/firebasejs/${FBV}/firebase-app.js`),import(`https://www.gstatic.com/firebasejs/${FBV}/firebase-auth.js`),import(`https://www.gstatic.com/firebasejs/${FBV}/firebase-firestore.js`)]);fb={...a,...b,...c}}
 catch(e){screen='noaccess';gateMsg='Could not load the sign-in service. Check your internet connection and reload.';render();return}
 const app=fb.initializeApp(FBC);auth=fb.getAuth(app);try{fs=fb.initializeFirestore(app,{localCache:fb.persistentLocalCache({tabManager:fb.persistentMultipleTabManager()})})}catch(e){fs=fb.getFirestore(app)}
 fb.onAuthStateChanged(auth,u=>{authUser=u;if(meUnsub){meUnsub();meUnsub=null}meDoc=null;stopAppl();modStop();stopNotif();stopPatient();gateSeen={a:false,p:false};if(u)setTimeout(watchNotif,0);isOwner=false;if(hospUnsub){hospUnsub();hospUnsub=null}if(applUnsub){applUnsub();applUnsub=null}appls={};HID='main';
  if(busy)return;
  if(!u){computeRole();screen='loading';render();subscribeData();return}
  watchMe(u)})}
let dataOn=false;
function watchMe(u){let firstMe=true;screen='loading';render();
 meUnsub=fb.onSnapshot(fb.doc(fs,'users',u.uid),sn=>{const was=meDoc&&meDoc.role;meDoc=sn.exists()?sn.data():null;
  if(!meDoc){stopData();dataOn=false;firstMe=false;watchAppl(u);watchPatient(u);return}
  stopPatient();
  stopAppl();
  if(meDoc.kick&&meDoc.kick.toMillis&&meDoc.kick.toMillis()>Date.parse(u.metadata&&u.metadata.lastSignInTime||0)+1000){gateMsg='The admin signed you out. Please sign in again.';fb.signOut(auth);return}
  if(meDoc.disabled){stopData();dataOn=false;firstMe=false;screen='noaccess';gateMsg='Your account is paused by the admin. Contact them if you need help.';render();return}
  if(meDoc.mustChange){stopData();dataOn=false;firstMe=false;screen='changepw';render();return}
  if(firstMe&&!sessionStorage.getItem('lg_'+u.uid)){try{sessionStorage.setItem('lg_'+u.uid,1)}catch(e){}setTimeout(()=>logAct('login','Signed in'),500)}
  if(firstMe||was!==meDoc.role||!dataOn){firstMe=false;dataOn=true;initHosp().then(subscribeData)}else{computeRole();render()}},()=>{screen='noaccess';render()})}

// ---------- sign-in, setup and account screens
function gateCard(inner,cls){return `<main class="gate"><div class="card ${cls||''}"><img class="logo" src="${logo()}" alt=""><div class="org">${esc(S.org||'Dr. Sulaiman Al Habib Medical Group')}</div><h1>${T('title')}</h1>${inner}</div></main><div id="meBar"></div>`}
function renderGate(){const r=$('#root');
 if(PUBJOBS&&!authUser&&!pubJobsSeen&&(screen==='login'||screen==='loading')&&fb){r.innerHTML=pubJobsPage();return}
 if(screen==='patient'){r.innerHTML=patientPage();return}
 if(screen==='loading'){r.innerHTML=gateCard(`<p class="hint">${T('st_loading')}</p>`);return}
 if(screen==='notconfigured'){r.innerHTML=gateCard(`<p>This website is not connected to Firebase yet.</p><p class="hint">Open <b>firebase-config.js</b>, paste your Firebase settings, and upload the site again. The setup guide explains each step.</p>`);return}
 if(screen==='changepw'){r.innerHTML=gateCard(`<p>Welcome, <b>${esc(meDoc&&meDoc.name||'')}</b>. Before you start, choose your own password.</p>
  <form id="cpF" class="gf"><label>Current password (your employee ID)<input id="cpOld" type="password" autocomplete="current-password" required></label><label>New password (at least 6 characters)<input id="cpNew" type="password" autocomplete="new-password" minlength="6" required></label><label>Repeat new password<input id="cpNew2" type="password" autocomplete="new-password" required></label>
  <p class="gerr" id="gErr" role="alert"></p><button class="pri wide" id="gGo">Save my password</button></form><button class="link" id="signOut">Sign out</button>`);return}
 if(screen==='noaccess'){r.innerHTML=gateCard(`<p>${esc(gateMsg||'Your account does not have access to the roster. Ask the admin.')}</p>${authUser&&!meDoc&&!myAppl?`<button id="applyHere" class="wide">Apply for part-time work with this account</button>`:''}${authUser?`<button id="signOut" class="pri wide">Sign out</button>`:''}`);return}
 if(screen==='signup'){r.innerHTML=gateCard(`<h2 style="margin:0 0 6px">${signKind==='patient'?L('Book a doctor visit'):L('Apply for part-time work')}</h2><nav class="tabs" style="margin:0 0 10px"><button type="button" data-sk="job" aria-current="${signKind!=='patient'?'page':'false'}">${L('Jobs')}</button><button type="button" data-sk="patient" aria-current="${signKind==='patient'?'page':'false'}">${L('Patient')}</button></nav><p class="hint">${signKind==='patient'?'Create your account with your email or Saudi mobile number, then choose a doctor and a free time.':'Create your account with your email or Saudi mobile number. Then fill in your qualifications and upload your CV. You can use the roster after the admin approves you.'}</p>
  <form id="signF" class="gf"><label>Email or mobile (05XXXXXXXX)<input id="sgC" autocomplete="username" required></label><label>Password (at least 6 characters)<input id="sgPw" type="password" autocomplete="new-password" minlength="6" required></label><label>Repeat password<input id="sgPw2" type="password" autocomplete="new-password" required></label>
  <p class="gerr" id="gErr" role="alert"></p><button class="pri wide" id="gGo">Create account</button></form><button class="link" id="toLogin">I already have an account</button>`);return}
 if(screen==='apply'){r.innerHTML=applyPage();return}
 if(screen==='setup'){r.innerHTML=gateCard(`<p class="hint">Create the first admin account. Do this once, right after putting the website online.</p>
  <form id="setupF" class="gf"><label>Your employee ID<input id="gId" autocomplete="username" required></label><label>Your name<input id="gName" required></label>
  <label>Password (at least 6 characters)<input id="gPw" type="password" autocomplete="new-password" required minlength="6"></label><label>Repeat password<input id="gPw2" type="password" autocomplete="new-password" required></label>
  <label>Starting data (optional)<input id="gFile" type="file" accept=".json,application/json"></label><p class="hint" style="margin:-6px 0 0">Choose <b>roster-backup.json</b> to bring in your doctors, shift codes and November shifts.</p>
  <p class="gerr" id="gErr" role="alert"></p><button class="pri wide" id="gGo">Create admin and set up</button></form><button class="link" id="toLogin">Back to sign in</button>`);return}
 r.innerHTML=loginPage()}
async function doLogin(){const raw=$('#gId').value.trim(),id=normPhone(raw)||cleanId(raw),pw=$('#gPw').value,er=$('#gErr');er.textContent='';if(!raw||!pw)return;
 const b=$('#gGo');b.disabled=true;b.textContent='Signing in…';
 try{if(raw.includes('@')){await fb.signInWithEmailAndPassword(auth,raw.toLowerCase(),pw);gateMsg='';return}const sn=await fb.getDoc(fb.doc(fs,'logins',id));if(!sn.exists())throw{code:'no-user'};await fb.signInWithEmailAndPassword(auth,sn.data().email,pw);gateMsg=''}
 catch(e){if(e&&e.code==='auth/multi-factor-auth-required'){mfaPrompt(e);return}er.textContent=fbErr(e);b.disabled=false;b.textContent='Sign in'}}
async function doSetup(){const id=cleanId($('#gId').value),name=$('#gName').value.trim(),pw=$('#gPw').value,er=$('#gErr');er.textContent='';
 if(!id||!name){er.textContent='Fill in your employee ID and name.';return}if(pw.length<6){er.textContent='The password must be at least 6 characters.';return}if(pw!==$('#gPw2').value){er.textContent='The two passwords are different.';return}
 let data=null;const f=$('#gFile').files[0];if(f){try{data=JSON.parse(await f.text());if(!data.config||!Array.isArray(data.config.staff))throw 0}catch(e){er.textContent='That file is not a roster backup.';return}}
 const b=$('#gGo');b.disabled=true;b.textContent='Setting up…';busy=true;
 try{const email=loginEmail(id);const cr=await fb.createUserWithEmailAndPassword(auth,email,pw);const uid=cr.user.uid;
  const cfg=data?JSON.parse(JSON.stringify(data.config)):{org:S.org||'Dr. Sulaiman Al Habib Medical Group',dept:'',codes:DEFAULT_CODES,staff:[],prepared:'',reviewed:'',approved:'',lockedMonths:[]};
  cfg.staff=(cfg.staff||[]).map(({mob,...r})=>r);
  const b1=fb.writeBatch(fs);b1.set(fb.doc(fs,'users',uid),{empId:id,name,role:'admin'});b1.set(fb.doc(fs,'logins',id),{email,uid});b1.set(fb.doc(fs,'app/config'),cfg);await b1.commit();
  if(data){const ops=[];if(data.contacts)ops.push(['private/contacts',data.contacts]);for(const k in (data.sched||{}))ops.push(['sched/'+k,data.sched[k]]);
   for(let i=0;i<ops.length;i+=400){const bb=fb.writeBatch(fs);ops.slice(i,i+400).forEach(([p,d])=>bb.set(fb.doc(fs,p),d));await bb.commit()}}
  busy=false;authUser=auth.currentUser;toast('Roster set up. Welcome!');if(meUnsub){meUnsub();meUnsub=null}watchMe(authUser)}
 catch(e){busy=false;er.textContent=e&&e.code==='permission-denied'?'This roster is already set up. Go back and sign in.':fbErr(e);b.disabled=false;b.textContent='Create admin and set up'}}
document.addEventListener('submit',e=>{if(e.target.id==='signF'){e.preventDefault();doSignup()}if(e.target.id==='apF'){e.preventDefault()}if(e.target.id==='loginF'){e.preventDefault();doLogin()}if(e.target.id==='setupF'){e.preventDefault();doSetup()}});

function acctBtn(){if(!authUser)return `<button id="signInBtn">${ic('user')}Sign in</button>`;return `<button id="acctBtn" title="${esc((meDoc&&meDoc.name)||'Account')}">${ic('user')}<span class="hidem">${esc((meDoc&&meDoc.name)||'Account')}</span></button>`}
function acctModal(){modal(`<h3>My account</h3><p><b>${esc(meDoc&&meDoc.name||'')}</b><br><span class="hint">Employee ID ${esc(meDoc&&meDoc.empId||'')} · ${T('role_'+role)}</span></p>
 <fieldset class="sg"><legend>Change password</legend><form id="pwF" class="f"><label>Current password<input id="pOld" type="password" autocomplete="current-password" required></label><label>New password<input id="pNew" type="password" autocomplete="new-password" minlength="6" required></label><div><button class="pri" id="pGo">Change password</button></div></form></fieldset>
 <div class="bar"><button class="l danger" id="signOut">Sign out</button><button id="x">${T('b_cancel')}</button></div>`)}
document.addEventListener('submit',async e=>{if(e.target.id!=='pwF')return;e.preventDefault();const nw=$('#pNew').value;if(nw.length<6){toast('The new password must be at least 6 characters.');return}
 try{await fb.reauthenticateWithCredential(auth.currentUser,fb.EmailAuthProvider.credential(auth.currentUser.email,$('#pOld').value));await fb.updatePassword(auth.currentUser,nw);close();toast('Password changed')}catch(er){toast(fbErr(er))}});

// ---------- users (admin)
let uSel='',uPane='person';
const roleName=r=>({admin:T('role_admin'),employee:T('role_employee')==='Employee'?'Doctor':T('role_employee'),viewer:T('role_viewer'),head:'Head of department',reception:'Receptionist',hr:'HR / recruitment',store:'Store officer',maint:'Maintenance / biomedical',nurse:'Nurse',quality:'Quality officer',pharm:'Pharmacist',fin:'Finance / payroll'}[r]||r);
function usersModal(){const ids=Object.keys(usersList).sort((a,b)=>(usersList[a].name||'').localeCompare(usersList[b].name||''));if(!uSel||!usersList[uSel])uSel=ids[0]||'';if(!ids.length&&uPane==='person')uPane='add';
 const docOpts=sel=>`<option value="">Choose their doctor row…</option>${S.staff.map(x=>`<option value="${esc(x.id)}" ${x.id===sel?'selected':''}>${esc(x.name)}</option>`).join('')}`;
 const ini=n=>String(n||'?').replace(/^dr\.?\s*/i,'').split(/\s+/).map(w=>w[0]||'').join('').slice(0,2).toUpperCase();
 const me=uid=>authUser&&uid===authUser.uid;
 const person=uid=>{const u=usersList[uid],st=S.staff.find(x=>x.id===u.staff),emp=u.role==='employee'||u.role==='head';return `<div class="upd" data-pp="${esc(uid)}" ${uid===uSel?'':'hidden'}><div class="urow" data-uid="${esc(uid)}">
  <div class="uphead"><span class="av lg">${esc(ini(u.name))}</span><div><h4>${esc(u.name||'')}</h4><small>ID ${esc(u.empId||'')}${me(uid)?' · you':''}${u.pt?' · Part-time':''}${u.disabled?' · <b class="warnt">Paused</b>':''}</small><small class="pws ${u.mustChange?'st':'ch'}">${u.mustChange?'Starting password: '+esc(idPw(u.empId||'')):'Password changed by user'}</small></div></div>
  <div class="ufields"><label>Role<select data-u="role" ${me(uid)?'disabled':''}>${['admin','employee','viewer','head','reception','hr','store','maint','nurse','quality','pharm','fin'].map(r=>`<option value="${r}" ${u.role===r&&!u.crole?'selected':''}>${esc(roleName(r))}</option>`).join('')}${cRoles().length?`<optgroup label="Custom roles">${cRoles().map(c=>`<option value="c_${esc(c.id)}" ${u.crole===c.id?'selected':''}>${esc(c.name)}</option>`).join('')}</optgroup>`:''}</select></label>
  <label>Department<select data-u="dept"><option value="">—</option>${(S.depts||[]).map(d=>`<option value="${esc(d.id)}" ${(u.dept||(st&&st.dept)||'')===d.id?'selected':''}>${esc(d.name)}</option>`).join('')}</select></label>
  ${uHostsField(u)}<label>Doctor row<select data-u="staff" ${emp?'':'disabled'}>${docOpts(u.staff)}</select></label>
  <label>${T('f_max')}<input data-u="max" type="number" min="0" placeholder="${esc(S.defMax!=null&&S.defMax!==''?'Default '+S.defMax:'No limit')}" value="${esc(st&&st.max!=null?st.max:'')}" ${u.role==='employee'?'':'disabled'}></label></div>
  ${u.role==='employee'&&u.staff?`<div class="ued"><label class="sw"><input type="checkbox" data-u="eon" ${editOn(u.staff)?'checked':''}><span>Can propose changes to own row</span></label><label>Changes per month<input data-u="elim" type="number" min="0" value="${esc(editCfg(u.staff).lim??'')}" placeholder="No limit"></label><span class="eused">Used in ${esc(mName())}: <b>${chgUsed(u.staff)}</b>${chgLim(u.staff)!=null?` of ${chgLim(u.staff)}`:''}</span>${chgUsed(u.staff)?`<button data-ereset="${esc(u.staff)}">Reset count</button>`:''}</div>`:''}
  ${me(uid)?'':`<div class="uact"><button data-resetpw>${ic('undo')}Reset password to ID</button><button data-kick1="${esc(uid)}">${ic('xx')}Sign out now</button><button class="danger" data-deluser>${ic('trash')}Remove</button></div>`}</div></div>`};
 modal(`<div class="umh"><h3>${T('m_users')} <small class="ver">${APPV}</small></h3><button class="icon" id="x" aria-label="Close">${ic('xx')}</button></div>${usersErr?`<p class="amsg bad">Can't load the list of people (${esc(usersErr)}). In Firebase, check that the rules from firestore.rules are published.</p>`:''}
 <div class="umgr"><aside class="upl"><input id="uSearch" type="search" placeholder="Search name or ID" aria-label="Search people"><div class="upbtns"><button class="pri" data-upane="add">${ic('user')}Add</button><button data-upane="general" aria-pressed="${uPane==='general'}">${ic('gear')}General</button></div>
  <div class="uplist" role="list">${ids.map(uid=>{const u=usersList[uid];return `<div class="upi ${uid===uSel&&uPane==='person'?'on':''}" role="listitem" data-q="${esc(((u.name||'')+' '+(u.empId||'')+' '+roleName(u.role)).toLowerCase())}">${me(uid)?'<span class="ukick"></span>':`<input type="checkbox" class="ukick" data-kick="${esc(uid)}" ${kickSel.has(uid)?'checked':''} aria-label="Select ${esc(u.name||'')}">`}<button class="upb" data-usel="${esc(uid)}"><span class="av">${esc(ini(u.name))}</span><span class="upt"><b>${esc(u.name||'')}</b><small>${esc(u.crole&&cRole(u.crole)?cRole(u.crole).name:roleName(u.role))}${u.dept&&deptName(u.dept)?' · '+esc(deptName(u.dept)):''}${u.disabled?' · paused':''}</small></span></button></div>`}).join('')||'<p class="hint">No one added yet.</p>'}</div>
  <div class="upfoot"><button id="kAll" class="link">All</button><button id="kNone" class="link">None</button><button id="kGo">Sign out selected${kickSel.size?` (${kickSel.size})`:''}</button></div></aside>
 <section class="upr"><div data-pane="person" ${uPane==='person'?'':'hidden'}>${ids.map(person).join('')}</div>
 <div data-pane="general" ${uPane==='general'?'':'hidden'}><h4>General settings</h4><p class="hint" style="margin:-4px 0 12px"><b>${T('role_admin')}</b> manages everything. <b>${T('role_employee')}</b> is linked to one doctor. <b>${T('role_viewer')}</b> can only look. Head of department, Receptionist and HR see only their own pages.</p>
  <div class="f"><label>Default max shifts per month<input id="uDef" type="number" min="0" value="${esc(S.defMax??'')}" placeholder="No limit"></label></div>
  <label class="sw"><input type="checkbox" id="uLock" ${locked()?'checked':''}><span>Lock ${esc(mName())} so doctors can't propose changes</span></label>
  <label class="sw"><input type="checkbox" id="uPub" ${S.publicView?'checked':''}><span>Anyone with the link can view the roster without signing in (mobile numbers stay hidden)</span></label>
  <h4>Editing permission</h4><p class="hint" style="margin:-4px 0 10px">Doctors' changes always go to you for approval.</p><div class="row2"><button id="eAllOn">Allow all doctors</button><button id="eAllOff">Close for everyone</button><label class="inl" style="margin:0">Changes per month for all<input id="eAllLim" type="number" min="0" placeholder="No limit" style="width:110px"></label></div>
  <h4>Accounts</h4><p class="hint" style="margin:-4px 0 10px">The employee ID is the username and starting password; people choose their own password at first sign-in.</p><div class="row2"><button id="uAllAcc">${ic('users')}Create accounts for all doctors</button><label class="btnfile">${ic('dl')}Add many from Excel<input type="file" id="uxFile" accept=".xlsx,.xls,.csv" hidden></label></div></div>
 <div data-pane="add" ${uPane==='add'?'':'hidden'}><h4>Add a person</h4><form id="addU" class="f"><label>Employee ID<input id="nId" required autocomplete="off"></label><label>Name<input id="nName" required autocomplete="off"></label>
  <label>Role<select id="nRole" data-u="nrole">${['employee','viewer','head','reception','hr','store','maint','nurse','quality','pharm','fin','admin'].map(r=>`<option value="${r}">${esc(roleName(r))}</option>`).join('')}</select></label>
  <label>Doctor row<select id="nStaff">${docOpts('')}</select></label><label>${T('f_max')}<input id="nMax" type="number" min="0" placeholder="Default"></label>
  <label>Starting password<input id="nPw" type="text" autocomplete="off" placeholder="Leave empty to use their ID"></label><div style="align-self:end"><button class="pri" id="nGo">Add person</button></div></form><p class="amsg" id="nMsg" role="status"></p></div></section></div>
 <div class="bar"><button id="x">${T('b_cancel')}</button><button class="pri" id="uOk">Apply</button></div>`,true);const L2=$('.uplist .on');if(L2)L2.scrollIntoView({block:'nearest'})}
async function createLogin(id,pw){const sec=fb.initializeApp(FBC,'add'+Date.now());try{const sa=fb.getAuth(sec);const email=loginEmail(id);const cr=await fb.createUserWithEmailAndPassword(sa,email,pw);await fb.signOut(sa);return{uid:cr.user.uid,email}}finally{try{await fb.deleteApp(sec)}catch(e){}}}
function addMsg(t,ok){const m=$('#nMsg');if(m){m.textContent=t;m.className='amsg'+(ok?' ok':' bad')}toast(t)}
async function addFromForm(fromApply){
 const id=cleanId($('#nId').value),name=$('#nName').value.trim(),rl=$('#nRole').value,sf=$('#nStaff').value,mx=$('#nMax').value,pw=$('#nPw').value;
 if(!id||!name){addMsg('Fill in the employee ID and name.');return false}if(pw&&pw.length<6){addMsg('The starting password must be at least 6 characters.');return false}
 if(rl==='employee'&&!sf){addMsg('Choose the doctor row for this employee.');return false}
 if(rl==='employee'&&Object.values(usersList).some(u=>u.role==='employee'&&u.staff===sf)){addMsg('Someone is already linked to that doctor.');return false}
 const bt=$('#nGo');bt.disabled=true;bt.textContent='Adding…';let step='checking the ID';
 try{const ex=await fb.getDoc(fb.doc(fs,'logins',id));if(ex.exists())throw{code:'x-taken'};
  step='creating the sign-in account';const pw2=pw||idPw(id);const {uid,email}=await createLogin(id,pw2);
  step='saving the person';const rec=rl==='employee'?{empId:id,name,role:rl,staff:sf,mustChange:true,hosp:HID}:{empId:id,name,role:rl,mustChange:true,hosp:HID};
  const b=fb.writeBatch(fs);b.set(fb.doc(fs,'users',uid),rec);b.set(fb.doc(fs,'logins',id),{email,uid});await b.commit();
  usersList[uid]=rec;
  if(rl==='employee'&&mx!==''){const st=S.staff.find(x=>x.id===sf);if(st){st.max=mx;markDirty()}}
  if(fromApply){toast(`${name} added. They sign in with ID ${id}.`);return true}
  usersModal();logAct('account',`Created account for ${name} (${id})`);addMsg(`${name} added. Username ${id}, starting password ${pw2}. They choose their own at first sign-in.`,true);return true}
 catch(er){bt.disabled=false;bt.textContent='Add person';
  addMsg(er&&er.code==='x-taken'?'That employee ID already has an account.':`Could not add (${step}): ${fbErr(er)}`);console.error(er);return false}}
document.addEventListener('submit',e=>{if(e.target.id!=='addU')return;e.preventDefault();addFromForm(false)});
document.addEventListener('click',async e=>{const b=e.target.closest('[data-resetpw],[data-deluser],[data-pwgo]');if(!b)return;const row=b.closest('.urow'),uid=row.dataset.uid,u=usersList[uid];if(!u)return;
 if(b.dataset.deluser!==undefined){if(!b.dataset.sure){b.dataset.sure=1;b.textContent='Tap again';return}
  try{const bb=fb.writeBatch(fs);bb.delete(fb.doc(fs,'users',uid));bb.delete(fb.doc(fs,'logins',u.empId));await bb.commit();delete usersList[uid];row.remove();logAct('account',`Removed account of ${u.name} (${u.empId||''})`);toast(`${u.name} removed. They can no longer sign in.`)}catch(er){toast(fbErr(er))}return}
 if(b.dataset.resetpw!==undefined){if(row.querySelector('.pwbox'))return;row.insertAdjacentHTML('beforeend',`<div class="pwbox"><input type="text" value="${esc(idPw(u.empId||''))}" aria-label="New starting password" autocomplete="off"><button class="pri" data-pwgo>Reset</button><small>They will be asked to choose their own password when they sign in.</small></div>`);row.querySelector('.pwbox input').focus();return}
 if(b.dataset.pwgo!==undefined){const pw=row.querySelector('.pwbox input').value;if(pw.length<6){toast('The password must be at least 6 characters.');return}b.disabled=true;
  try{const {uid:nu,email}=await createLogin(u.empId,pw);const u2={...u,mustChange:true,hosp:HID};const bb=fb.writeBatch(fs);bb.set(fb.doc(fs,'users',nu),u2);bb.delete(fb.doc(fs,'users',uid));bb.set(fb.doc(fs,'logins',u.empId),{email,uid:nu});await bb.commit();
   usersList[nu]=u2;delete usersList[uid];toast(`${u.name} reset. Starting password: ${pw}`);usersModal()}catch(er){b.disabled=false;toast(fbErr(er))}}});
document.addEventListener('change',e=>{const t=e.target;if(t.dataset&&t.dataset.u==='role'){const row=t.closest('.urow'),bv=t.value.startsWith('c_')?((cRole(t.value.slice(2))||{}).base||''):t.value,emp=bv==='employee';row.querySelector('[data-u=staff]').disabled=!(emp||bv==='head');row.querySelector('[data-u=max]').disabled=!emp}
 if(t.id==='nRole'){$('#nStaff').disabled=t.value!=='employee';$('#nMax').disabled=t.value!=='employee'}});
async function applyUsers(){if($('#nId')&&$('#nId').value.trim()){if(!(await addFromForm(true)))return}const changes=[],used={};let bad='';
 for(const row of document.querySelectorAll('.urow')){const uid=row.dataset.uid,u=usersList[uid];if(!u)continue;let rl=row.querySelector('[data-u=role]').value,crole='';if(rl.startsWith('c_')){crole=rl.slice(2);rl=(cRole(crole)||{}).base||'viewer'}const sf=row.querySelector('[data-u=staff]').value,mx=row.querySelector('[data-u=max]').value,dp=(row.querySelector('[data-u=dept]')||{}).value||'';if(sf&&(rl==='employee'||rl==='head')){const st0=S.staff.find(x=>x.id===sf);if(st0){if(dp)st0.dept=dp;else delete st0.dept}}
  if(rl==='employee'){if(!sf){bad=`Choose a doctor row for ${u.name}.`;break}if(used[sf]){bad='Two people are linked to the same doctor.';break}used[sf]=1;const st=S.staff.find(x=>x.id===sf);if(st)st.max=mx}
  if(rl==='employee'&&sf){const eon=row.querySelector('[data-u=eon]'),el=row.querySelector('[data-u=elim]');if(eon){S.edit=S.edit||{};S.edit[sf]={on:eon.checked,lim:el.value}}}
  const nu={empId:u.empId,name:u.name,role:rl,hosp:u.hosp||HID,...(rl==='employee'?{staff:sf}:{}),...(rl==='head'?{staff:sf||''}:{}),...(dp?{dept:dp}:{}),...(crole?{crole}:{}),...uHosps(row,u),...(u.mustChange?{mustChange:true}:{}),...(u.pt?{pt:true}:{}),...(u.disabled?{disabled:true}:{}),...(u.kick?{kick:u.kick}:{})};if(stable(nu)!==stable(u))changes.push([uid,nu])}
 if(bad){toast(bad);return}
 const al=$('#eAllLim')&&$('#eAllLim').value;if(al!==''&&al!=null){S.edit=S.edit||{};for(const st of S.staff)S.edit[st.id]={...(S.edit[st.id]||{}),lim:al}}
 snap();S.defMax=$('#uDef').value;S.lockedMonths=(S.lockedMonths||[]).filter(m=>m!==S.cur);if($('#uLock').checked)S.lockedMonths.push(S.cur);S.publicView=$('#uPub').checked;
 try{if(changes.length){const b=fb.writeBatch(fs);changes.forEach(([uid,nu])=>{b.set(fb.doc(fs,'users',uid),nu);usersList[uid]=nu});await b.commit()}}catch(er){toast(fbErr(er));return}
 close();render();markDirty();toast('Users updated')}
function backup(){const d=buildDocs(),out={version:1,config:d['app/config'],contacts:d['private/contacts']||{m:{}},sched:{}};for(const p in d)if(p.startsWith('sched/'))out.sched[p.slice(6)]=d[p];
 saveFile(`roster-backup-${new Date().toISOString().slice(0,10)}.json`,new Blob([JSON.stringify(out,null,1)],{type:'application/json'}))}
function saveFile(name,blob){const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;document.body.append(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},2000)}
document.addEventListener('click',async e=>{const t=e.target.closest('button');if(!t)return;
 if(t.id==='toSetup'){screen='setup';render()}else if(t.id==='toSignup'){screen='signup';signKind='job';gateMsg='';render()}else if(t.id==='toLogin'){screen='login';render()}
 else if(t.id==='signInBtn'){stopData();screen='login';render()}
 else if(t.id==='acctBtn')acctModal();
 else if(t.id==='signOut'){close();await fb.signOut(auth);toast('Signed out')}
 else if(t.id==='sBackup')backup()});

// ---------- import (backup JSON or Excel schedule)
const FULL_CODES=[{"c": "D", "cat": "day", "d": "Day shift", "h": "8:00-20:00", "hrs": 12, "min": 0}, {"c": "D1", "cat": "day", "d": "Upper Village day", "h": "8:00-20:00", "hrs": 12, "min": 0}, {"c": "D2", "cat": "day", "d": "Lower Village day", "h": "8:00-20:00", "hrs": 12, "min": 0}, {"c": "D3", "cat": "day", "d": "Upper office clinic 242 day", "h": "8:00-20:00", "hrs": 12, "min": 0}, {"c": "D4", "cat": "day", "d": "Lower office clinic 242 day", "h": "8:00-20:00", "hrs": 12, "min": 0}, {"c": "E", "cat": "evening", "d": "Evening shift", "h": "10:00-22:00", "hrs": 12, "min": 0}, {"c": "E1", "cat": "evening", "d": "Upper Village evening", "h": "10:00-22:00", "hrs": 12, "min": 0}, {"c": "E2", "cat": "evening", "d": "Lower Village evening", "h": "10:00-22:00", "hrs": 12, "min": 0}, {"c": "E4", "cat": "evening", "d": "Lower office clinic 242 evening", "h": "10:00-22:00", "hrs": 12, "min": 0}, {"c": "N", "cat": "night", "d": "Night shift", "h": "20:00-8:00", "hrs": 12, "min": 0}, {"c": "N1", "cat": "night", "d": "Upper Village night", "h": "20:00-8:00", "hrs": 12, "min": 0}, {"c": "N2", "cat": "night", "d": "Lower Village night", "h": "20:00-8:00", "hrs": 12, "min": 0}, {"c": "N3", "cat": "night", "d": "Upper office clinic 242 night", "h": "20:00-8:00", "hrs": 12, "min": 0}, {"c": "N4", "cat": "night", "d": "Lower office clinic 242 night", "h": "20:00-8:00", "hrs": 12, "min": 0}, {"c": "SF", "cat": "sf", "d": "Six Flags", "h": "13:00-1:00", "hrs": 12, "min": 0}, {"c": "D5", "cat": "sabic", "d": "SABIC Compound morning", "h": "06:00-18:00", "hrs": 12, "min": 0}, {"c": "N5", "cat": "sabic", "d": "SABIC Compound night", "h": "18:00-06:00", "hrs": 12, "min": 0}, {"c": "E5", "cat": "sabic", "d": "SABIC Compound evening", "h": "10:00-20:00", "hrs": 10, "min": 0}, {"c": "SPD", "cat": "sabic", "d": "SABIC Technology & Innovation Center, Riyadh", "h": "07:00-16:30", "hrs": 9.5, "min": 0}, {"c": "STC", "cat": "sabic", "d": "SABIC Technology Center, Riyadh", "h": "07:00-16:30", "hrs": 9.5, "min": 0}, {"c": "HQ", "cat": "sabic", "d": "SABIC Global Headquarters, Riyadh", "h": "07:00-16:30", "hrs": 9.5, "min": 0}, {"c": "NA", "cat": "project", "d": "Nairyiah Project", "h": "", "hrs": 12, "min": 0}, {"c": "AN", "cat": "project", "d": "Andorra Project", "h": "", "hrs": 12, "min": 0}, {"c": "AD", "cat": "admin", "d": "Admin day", "h": "9:00-19:00", "hrs": 10, "min": 0}, {"c": "OR", "cat": "admin", "d": "Orientation", "h": "", "hrs": 0, "min": 0}, {"c": "AL", "cat": "leave", "d": "Annual leave", "h": "", "hrs": 0, "min": 0}, {"c": "EL", "cat": "leave", "d": "Eid leave", "h": "", "hrs": 0, "min": 0}, {"c": "EmL", "cat": "leave", "d": "Emergency leave", "h": "", "hrs": 0, "min": 0}, {"c": "SL", "cat": "leave", "d": "Sick leave", "h": "", "hrs": 0, "min": 0}, {"c": "OFF", "cat": "off", "d": "Off request", "h": "", "hrs": 0, "min": 0}];
let pendingImport=null;
function codeFor(raw){const v=String(raw??'').replace(/\s+/g,' ').trim();if(!v)return '';const L=v.toLowerCase();
 const MAP={'annual leave':'AL','eid leave':'EL','sick leave':'SL','emergency leave':'EmL','em\\l':'EmL','em/l':'EmL','off':'OFF','off request':'OFF','orientation':'OR','admin day':'AD','admin':'AD'};
 if(MAP[L])return MAP[L];const m=[...S.codes,...FULL_CODES].find(c=>c.c.toLowerCase()===L);return m?m.c:v.toUpperCase().replace(/[^A-Z0-9]/g,'').slice(0,6)}
function ensureCode(c){if(!c||codeOf(c))return false;const f=FULL_CODES.find(x=>x.c===c);S.codes.push(f?{...f}:{c,d:c,h:'',hrs:12,cat:'day',min:0});return true}
async function loadXLSX(){if(window.XLSX)return;await new Promise((ok,no)=>{const sc=document.createElement('script');sc.src='https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js';sc.onload=ok;sc.onerror=()=>no(new Error('Could not load the Excel reader. Check your internet connection.'));document.head.append(sc)})}
function parseSheet(wb){const ws=wb.Sheets[wb.SheetNames[0]];const A=XLSX.utils.sheet_to_json(ws,{header:1,raw:true,defval:''});
 for(const m of ws['!merges']||[]){const v=(A[m.s.r]||[])[m.s.c];if(v===''||v==null)continue;for(let r=m.s.r;r<=m.e.r;r++){A[r]=A[r]||[];for(let c=m.s.c;c<=m.e.c;c++)if(A[r][c]===''||A[r][c]==null)A[r][c]=v}}
 let hr=-1,nameCol=-1,day1=-1;
 for(let r=0;r<A.length&&hr<0;r++){const row=A[r]||[];const ni=row.findIndex(v=>String(v).trim().toUpperCase()==='NAME');if(ni<0)continue;const d=row.findIndex((v,i)=>i>ni&&+v===1&&+row[i+1]===2);if(d>0){hr=r;nameCol=ni;day1=d}}
 if(hr<0)throw new Error('Could not find the row with NAME and the day numbers 1, 2, 3… in that sheet.');
 const hdr=A[hr];let nd=0;while(nd<31&&+hdr[day1+nd]===nd+1)nd++;
 let firstWd=String((A[hr+1]||[])[day1]||'').trim().slice(0,3).toLowerCase();const wdRow=WDS.includes(firstWd);if(!wdRow)firstWd='';
 const idH=hdr.findIndex(v=>/^(emp(loyee)?\.?\s*(id|no\.?|number)?|id|staff\s*(id|no)|badge)$/i.test(String(v).trim())),idCol=idH>=0?idH:nameCol-1,titleCol=hdr.findIndex(v=>/title/i.test(String(v))),mobCol=hdr.findIndex(v=>/mobile/i.test(String(v)));
 const docs=[];let blank=0;
 for(let r=hr+(wdRow?2:1);r<A.length;r++){const row=A[r]||[];const name=String(row[nameCol]||'').replace(/\s+/g,' ').trim();
  if(!name){if(++blank>2)break;continue}blank=0;
  if(!/^dr|^mr|^ms|^mrs/i.test(name)&&/village|clinic|six flags|total|night|day$/i.test(name))break;
  const sh={};for(let i=0;i<nd;i++){const c=codeFor(row[day1+i]);if(c)sh[i+1]=c}
  let mob=mobCol>=0?String(row[mobCol]??'').replace(/\D/g,''):'';if(/^5\d{8}$/.test(mob))mob='0'+mob;
  docs.push({emp:String(row[idCol]??'').trim(),name,title:titleCol>=0?String(row[titleCol]||'').trim():'',mob,sh})}
 if(!docs.length)throw new Error('No doctors found under the NAME column.');
 return{docs,nd,firstWd}}
const WDS=['sun','mon','tue','wed','thu','fri','sat'];
function guessMonth(p){const t=WDS.indexOf(p.firstWd);const[y,m]=S.cur.split('-').map(Number);for(const off of [0,-1,1,-2,2,-3,3,-4,4,-5,5,-6,6]){const d=new Date(y,m-1+off,1),n=new Date(d.getFullYear(),d.getMonth()+1,0).getDate();if(n===p.nd&&(t<0||d.getDay()===t))return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')}return S.cur}
async function excelChosen(file){if(!file)return;try{await loadXLSX();pendingImport=parseSheet(XLSX.read(await file.arrayBuffer()))}catch(e){toast(e&&e.message?e.message:'Could not read that file.');return}
 const p=pendingImport,cnt=p.docs.reduce((a,d)=>a+Object.keys(d.sh).length,0);
 modal(`<h3>Import from Excel</h3><p>Found <b>${p.docs.length}</b> doctors and <b>${cnt}</b> shifts over ${p.nd} days.</p>
 <div class="f"><label>Put the shifts in this month<input type="month" id="iMon" value="${guessMonth(p)}"></label></div><p class="hint" id="iWarn" style="color:var(--bad)"></p>
 <div class="days" style="flex-direction:column;align-items:stretch"><label><input type="checkbox" id="iUpd" checked>Add new doctors and update names, titles, IDs and mobile numbers</label>
 <label><input type="checkbox" id="iRep" checked>Replace shifts already in that month for these doctors</label>
 <label><input type="checkbox" id="iCodes" checked>Add the full Qiddiya shift code list (D1–D5, N1–N5, SABIC, projects, leave…)</label></div>
 <div class="bar"><button id="x">${T('b_cancel')}</button><button class="pri" id="iGo">Import</button></div>`);checkImpMonth()}
function checkImpMonth(){const v=$('#iMon')&&$('#iMon').value,w=$('#iWarn');if(!v||!w)return;const[y,m]=v.split('-').map(Number),d=new Date(y,m-1,1),n=new Date(y,m,0).getDate(),p=pendingImport;
 w.textContent=p.firstWd&&WDS.includes(p.firstWd)&&WDS[d.getDay()]!==p.firstWd?`In the sheet, day 1 is a ${p.firstWd}; in this month it is a ${WDS[d.getDay()]}. Check the month.`:n!==p.nd?`The sheet has ${p.nd} days; this month has ${n}.`:''}
function doImport(){const p=pendingImport,ym=$('#iMon').value,upd=$('#iUpd').checked,rp=$('#iRep').checked;if(!p||!/^\d{4}-\d{2}$/.test(ym))return;snap();
 if($('#iCodes').checked)FULL_CODES.forEach(c=>ensureCode(c.c));
 const M=S.months[ym]=S.months[ym]||{},newCodes=[];let added=0,n=0;const norm=x=>String(x||'').replace(/[\s.]/g,'').toLowerCase();
 for(const d of p.docs){let st=S.staff.find(x=>d.emp&&String(x.emp)===d.emp)||S.staff.find(x=>norm(x.name)===norm(d.name));
  if(!st){if(!upd)continue;st={id:'s'+Date.now().toString(36)+Math.random().toString(36).slice(2,6),emp:d.emp,name:d.name,title:d.title,mob:d.mob};S.staff.push(st);added++}
  else if(upd){st.name=d.name;if(d.title)st.title=d.title;if(d.emp)st.emp=d.emp;if(d.mob)st.mob=d.mob}
  if(rp)delete M[st.id];
  for(const day in d.sh){const c=d.sh[day];if(ensureCode(c))newCodes.push(c);(M[st.id]=M[st.id]||{})[day]=c;n++}}
 actNotes.push(`Imported Excel: ${n} shifts for ${p.docs.length} doctors into ${ym}`);S.cur=ym;pendingImport=null;close();render();markDirty();
 toast(`Imported ${n} shifts for ${p.docs.length} doctors into ${mName()}${added?` (${added} new doctors)`:''}${newCodes.length?`. New codes: ${newCodes.join(', ')}`:''}.`)}
async function backupChosen(file){if(!file)return;let d;try{d=JSON.parse(await file.text());if(!d.config||!Array.isArray(d.config.staff))throw 0}catch(e){toast('That file is not a roster backup.');return}
 snap();const keep={};for(const k of ['text','logo','paras','hide','tab','dir','pin','publicView','lockedMonths','defMax'])if(S[k]!==undefined)keep[k]=S[k];
 const cur=S.cur,cm=(d.contacts&&d.contacts.m)||{};S={...JSON.parse(JSON.stringify(d.config)),...keep,cur,months:{}};S.lockedMonths=S.lockedMonths||[];
 for(const st of S.staff)st.mob=cm[st.id]||st.mob||'';
 for(const k in (d.sched||{})){const x=d.sched[k];const m=(x&&x.m)||{};for(const ym in m)(S.months[ym]=S.months[ym]||{})[x.staff]=JSON.parse(JSON.stringify(m[ym]))}
 const ms=Object.keys(S.months).sort();if(ms.length&&!S.months[S.cur])S.cur=ms[ms.length-1];
 close();render();markDirty();toast(`Backup loaded: ${S.staff.length} doctors, ${S.codes.length} shift codes${ms.length?`, shifts for ${ms.length} month${ms.length>1?'s':''}`:''}.`)}
document.addEventListener('change',e=>{const t=e.target;if(t.id==='impX'||t.id==='impX2'){excelChosen(t.files[0]);t.value=''}else if(t.id==='impB')backupChosen(t.files[0]);else if(t.id==='iMon')checkImpMonth()});
document.addEventListener('click',e=>{const t=e.target.closest('button');if(t&&t.id==='iGo')doImport()});

// ---------- bulk add people from Excel
let bulkRows=[],bulkOut=[];
const PWCH='abcdefghjkmnpqrstuvwxyz23456789';
const genPw=()=>{const a=new Uint32Array(8);crypto.getRandomValues(a);return [...a].map(x=>PWCH[x%PWCH.length]).join('')};
function parsePeople(wb){const ws=wb.Sheets[wb.SheetNames[0]];const A=XLSX.utils.sheet_to_json(ws,{header:1,raw:true,defval:''});
 let hr=-1,nc=-1;for(let r=0;r<A.length&&hr<0;r++){const i=(A[r]||[]).findIndex(v=>/^\s*(full\s*)?name\s*$/i.test(String(v)));if(i>=0){hr=r;nc=i}}
 if(hr<0)throw new Error('Could not find a column called "Name" in that sheet.');
 const H=A[hr].map(v=>String(v).trim().toLowerCase());const col=re=>H.findIndex(h=>re.test(h));
 let ic=col(/^(employee\s*)?(id|no\.?|number|#)$|emp|staff\s*(id|no)|badge/);if(ic<0||ic===nc)ic=nc-1;
 const rc=col(/role/),pc=col(/pass/),mc=col(/max/);const isSched=A[hr].some((v,i)=>i>nc&&+v===1&&+A[hr][i+1]===2);
 const out=[];let blank=0;for(let r=hr+(isSched?2:1);r<A.length;r++){const row=A[r]||[];const name=String(row[nc]||'').replace(/\s+/g,' ').trim();
  if(!name){if(++blank>2)break;continue}blank=0;if(!/^dr|^mr|^ms|^mrs/i.test(name)&&/village|clinic|six flags|total/i.test(name))break;
  const id=cleanId(row[ic]);if(!id)continue;let role=rc>=0?String(row[rc]).trim().toLowerCase():'';role=/admin/.test(role)?'admin':/view/.test(role)?'viewer':'employee';
  out.push({id,name,role,pw:pc>=0?String(row[pc]||'').trim():'',max:mc>=0?String(row[mc]||'').trim():''})}
 if(!out.length)throw new Error('No people with both an ID and a name were found.');return out}
function matchStaff(p){const n=x=>String(x||'').replace(/[\s.]/g,'').toLowerCase();return S.staff.find(x=>String(x.emp)===p.id)||S.staff.find(x=>n(x.name)===n(p.name))}
async function peopleChosen(file){if(!file)return;try{await loadXLSX();bulkRows=parsePeople(XLSX.read(await file.arrayBuffer()))}catch(e){toast(e&&e.message?e.message:'Could not read that file.');return}
 const have=new Set(Object.values(usersList).map(u=>u.empId)),linked=new Set(Object.values(usersList).filter(u=>u.role==='employee').map(u=>u.staff));
 const docOpts=sel=>`<option value="">No doctor row</option>${S.staff.map(x=>`<option value="${esc(x.id)}" ${x.id===sel?'selected':''}>${esc(x.name)}</option>`).join('')}`;
 modal(`<h3>Add people from Excel <small class="ver">${APPV}</small></h3><p>Found <b>${bulkRows.length}</b> people. Untick anyone you don't want to add.</p>
 <div class="f"><label>Starting password for everyone<input id="bPw" type="text" autocomplete="off" placeholder="Leave empty: each person's ID"></label><label>Max shifts per month for employees<input id="bMax" type="number" min="0" placeholder="${S.defMax?esc(S.defMax):'Default'}"></label></div>
 <div class="scroll" style="margin-top:12px"><table class="ct bt"><thead><tr><th></th><th>ID</th><th>Name</th><th>Role</th><th>Doctor row</th></tr></thead><tbody>${bulkRows.map((p,i)=>{const st=matchStaff(p),ex=have.has(p.id),role=p.role==='employee'&&!st?'viewer':p.role;
  return `<tr data-b="${i}" class="${ex?'dim':''}"><td><input type="checkbox" data-bk ${ex?'disabled':'checked'} aria-label="Add ${esc(p.name)}"></td><td>${esc(p.id)}</td><td>${esc(p.name)}${ex?'<br><small>already has an account</small>':''}</td>
  <td><select data-br>${['employee','viewer','admin'].map(r=>`<option value="${r}" ${r===role?'selected':''}>${T('role_'+r)}</option>`).join('')}</select></td><td><select data-bs>${docOpts(st&&!linked.has(st.id)?st.id:'')}</select></td></tr>`}).join('')}</tbody></table></div>
 <p class="amsg" id="bMsg" role="status"></p>
 <div class="bar"><button id="x">${T('b_cancel')}</button><button class="pri" id="bGo">Create accounts</button></div>`,true)}
async function bulkCreate(){const pwAll=$('#bPw').value.trim(),mxAll=$('#bMax').value;if(pwAll&&pwAll.length<6){toast('The starting password must be at least 6 characters.');return}
 const rows=[...document.querySelectorAll('tr[data-b]')].filter(r=>r.querySelector('[data-bk]').checked).map(r=>({...bulkRows[+r.dataset.b],role:r.querySelector('[data-br]').value,staff:r.querySelector('[data-bs]').value}));
 if(!rows.length){toast('Tick at least one person.');return}
 const used={};for(const r of rows){if(r.role==='employee'){if(!r.staff){toast(`Choose a doctor row for ${r.name}, or make them a Viewer.`);return}if(used[r.staff]){toast('Two people are linked to the same doctor row.');return}used[r.staff]=1}}
 const bt=$('#bGo'),msg=$('#bMsg');bt.disabled=true;bulkOut=[];let ok=0,fail=0;
 for(const [i,r] of rows.entries()){msg.className='amsg';msg.textContent=`Creating ${i+1} of ${rows.length}: ${r.name}…`;
  try{const ex=await fb.getDoc(fb.doc(fs,'logins',r.id));if(ex.exists()){bulkOut.push([r.id,r.name,T('role_'+r.role),'','Already had an account']);continue}
   const pw=(r.pw&&r.pw.length>=6)?r.pw:pwAll||idPw(r.id);const {uid,email}=await createLogin(r.id,pw);
   const rec=r.role==='employee'?{empId:r.id,name:r.name,role:r.role,staff:r.staff,mustChange:true,hosp:HID}:{empId:r.id,name:r.name,role:r.role,mustChange:true,hosp:HID};
   const b=fb.writeBatch(fs);b.set(fb.doc(fs,'users',uid),rec);b.set(fb.doc(fs,'logins',r.id),{email,uid});await b.commit();usersList[uid]=rec;
   if(r.role==='employee'){const st=S.staff.find(x=>x.id===r.staff);const mx=r.max||mxAll;if(st&&mx!=='')st.max=mx}
   bulkOut.push([r.id,r.name,T('role_'+r.role),pw,'Created']);ok++}
  catch(er){fail++;bulkOut.push([r.id,r.name,T('role_'+r.role),'','Failed: '+fbErr(er)]);console.error(er);if(er&&String(er.code).includes('too-many-requests'))break}}
 markDirty();
 $('.box').innerHTML=`<h3>Accounts created</h3><p><b>${ok}</b> created${fail?`, <b style="color:var(--bad)">${fail}</b> failed`:''}${bulkOut.length-ok-fail?`, ${bulkOut.length-ok-fail} already had accounts`:''}.</p>
 <p class="amsg bad" style="font-weight:500">Download the sign-in list now. It's the only time the passwords are shown. Keep it private and give each person only their own line.</p>
 <div class="scroll"><table class="ct"><thead><tr><th>ID</th><th>Name</th><th>Role</th><th>Password</th><th></th></tr></thead><tbody>${bulkOut.map(r=>`<tr>${r.map(c=>`<td>${esc(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>
 <div class="bar"><button id="bDl">Download sign-in list</button><button class="pri" id="bDone">Done</button></div>`}
function bulkCsv(){const q=v=>'"'+String(v).replace(/"/g,'""')+'"';const csv='﻿'+[['Employee ID','Name','Role','Starting password','Result'],...bulkOut].map(r=>r.map(q).join(',')).join('\r\n');
 saveFile(`roster-sign-in-list-${new Date().toISOString().slice(0,10)}.csv`,new Blob([csv],{type:'text/csv'}))}
document.addEventListener('change',e=>{if(e.target.id==='uxFile')peopleChosen(e.target.files[0])});
document.addEventListener('click',e=>{const t=e.target.closest('button');if(!t)return;if(t.id==='bGo')bulkCreate();else if(t.id==='bDl')bulkCsv();else if(t.id==='bDone'){close();usersModal()}});

// ---------- automatic accounts (ID = username = starting password)
const idPw=id=>{id=String(id);return id.length>=6?id:id.repeat(Math.ceil(6/Math.max(1,id.length)))};
async function autoAccount(st,quiet){const id=cleanId(st&&st.emp);if(!id||!fb||!isAdmin())return null;
 try{const ex=await fb.getDoc(fb.doc(fs,'logins',id));if(ex.exists()){if(!quiet)toast(`Employee ID ${id} already has an account.`);return{id,skipped:true}}
  const pw=idPw(id);const {uid,email}=await createLogin(id,pw);const rec={empId:id,name:st.name,role:'employee',staff:st.id,mustChange:true,hosp:HID};
  const b=fb.writeBatch(fs);b.set(fb.doc(fs,'users',uid),rec);b.set(fb.doc(fs,'logins',id),{email,uid});await b.commit();usersList[uid]=rec;
  if(!quiet)toast(`Account created for ${st.name}: ID ${id}, password ${pw}. They choose their own password at first sign-in.`);return{id,pw}}
 catch(er){toast(`Could not create the account for ${st.name}: ${fbErr(er)}`);console.error(er);return null}}
async function createAllAccounts(){const have=new Set(Object.values(usersList).map(u=>u.empId)),linked=new Set(Object.values(usersList).map(u=>u.staff).filter(Boolean));
 const todo=S.staff.filter(st=>cleanId(st.emp)&&!have.has(cleanId(st.emp))&&!linked.has(st.id));
 if(!todo.length){toast('Every doctor with an employee ID already has an account.');return}
 const b=$('#uAllAcc');let ok=0;for(const [i,st] of todo.entries()){if(b)b.textContent=`Creating ${i+1} of ${todo.length}…`;const r=await autoAccount(st,true);if(r&&r.pw)ok++}
 usersModal();toast(`${ok} account${ok===1?'':'s'} created. Each doctor signs in with their employee ID as both username and password, then chooses their own.`)}
document.addEventListener('submit',async e=>{if(e.target.id!=='cpF')return;e.preventDefault();const old=$('#cpOld').value,nw=$('#cpNew').value,er=$('#gErr');er.textContent='';
 if(nw.length<6){er.textContent='The new password must be at least 6 characters.';return}if(nw!==$('#cpNew2').value){er.textContent='The two new passwords are different.';return}
 if(nw===old||nw===idPw(meDoc&&meDoc.empId)){er.textContent='Choose a password that is different from your employee ID.';return}
 const b=$('#gGo');b.disabled=true;b.textContent='Saving…';
 try{await fb.reauthenticateWithCredential(auth.currentUser,fb.EmailAuthProvider.credential(auth.currentUser.email,old));await fb.updatePassword(auth.currentUser,nw);await fb.updateDoc(fb.doc(fs,'users',auth.currentUser.uid),{mustChange:false});toast('Password saved. Welcome!')}
 catch(x){er.textContent=fbErr(x);b.disabled=false;b.textContent='Save my password'}});

// ---------- pages: patients and reports
let view='roster',ptDate='',ptKey='',ptDocs=[],ptStaff='',repPreset='month',repFrom='',repTo='',repStaff='',repKey='',repDocs=null,repBusy=false;
const isoD=d=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
const todayISO=()=>isoD(new Date());
const fmtD=s=>{const[y,m,d]=s.split('-').map(Number);return new Date(y,m-1,d).toLocaleDateString('en-GB',{weekday:'short',day:'numeric',month:'short',year:'numeric'})};
const staffName=sid=>(S.staff.find(x=>x.id===sid)||{}).name||'(removed doctor)';
const ptypes=()=>S.ptypes||[];
const typeName=id=>{const x=ptypes().find(t=>t.id===id);return x?x.name:id?'(removed type)':'Type not set'};
const PTC=['#1a7f9c','#e0812b','#7b5cd6','#2e9e5b','#d64a7a','#3a6fd8','#b5932a','#5f6b73'];
const typeColor=id=>{const i=ptypes().findIndex(t=>t.id===id);return i<0?'#9aa3a8':PTC[i%PTC.length]};
function uidForStaff(sid){if(role==='employee')return authUser.uid;for(const u in usersList)if(usersList[u].staff===sid&&usersList[u].role==='employee')return u;return 'st_'+sid}
function tabsHTML(){if(!authUser||!meDoc||role==='viewer')return '';const t=tabList().map(([k,i,l])=>[k,ic(i),k==='roster'?T('tab_roster'):k==='patients'?T('tab_patients'):k==='reports'?T('tab_reports'):esc(L(l))]);if(t.length<2)return '';
 return `<nav class="band tabs" aria-label="Pages">${t.map(([k,i,l])=>`<button data-view="${k}" aria-current="${view===k?'page':'false'}">${i}${l}</button>`).join('')}</nav>`}
function patientsHTML(){if(!ptDate)ptDate=todayISO();if(isAdmin()&&!ptStaff)ptStaff=(S.staff[0]||{}).id||'';
 const all=[];for(const d of ptDocs)(d.list||[]).forEach((e,i)=>all.push({...e,doc:d._id,i,staff:d.staff}));all.sort((a,b)=>(a.t||'').localeCompare(b.t||''));
 const mine=role==='employee'?S.staff.find(x=>x.id===myStaff):null;
 return `<section class="band"><div class="ptgrid"><div>
 <form id="ptF" class="pcard"><h2>Add a patient</h2>
 ${isAdmin()?`<label>Doctor<select id="ptS">${S.staff.map(x=>`<option value="${esc(x.id)}" ${x.id===ptStaff?'selected':''}>${esc(x.name)}</option>`).join('')}</select></label>`:`<p class="hint" style="margin:0">Doctor: <b>${esc(mine?mine.name:'')}</b></p>`}
 ${isAdmin()?`<label>Date<input type="date" id="ptD" value="${esc(ptDate)}" max="${todayISO()}"></label>`:`<p class="autot">${ic('cal')}<span>Date and time are added automatically when you save<br><b id="ptClock">${esc(fmtD(todayISO()))} · ${nowHM()}</b></span></p>`}
 <label>Patient name<input id="ptN" required autocomplete="off" maxlength="120"></label>
 ${ptypes().length?`<label>Patient type<select id="ptY" required><option value="">Choose a type…</option>${ptypes().map(t=>`<option value="${esc(t.id)}">${esc(t.name)}</option>`).join('')}</select></label>`:isAdmin()?'<p class="hint" style="margin:0">Add patient types below so doctors can choose one.</p>':''}
 <label>File number (optional)<input id="ptFn" autocomplete="off" maxlength="40"></label>
 <button class="pri" id="ptGo">Add patient</button><p class="amsg" id="ptMsg" role="status"></p>
 <p class="hint" style="margin:0">Photos of notes can be added later, once approved. Each patient you add counts in the reports.</p></form>
 ${isAdmin()?`<div class="pcard" id="ptyCard"><h2>Patient types</h2><p class="hint" style="margin:-4px 0 10px">Doctors choose one of these for each patient. Renaming a type updates past entries too.</p><div id="ptyList">${ptypes().map(t=>ptyRow(t)).join('')}</div><div class="bar" style="margin-top:10px"><button class="l" id="ptyAdd">Add type</button><button class="pri" id="ptySave">Save types</button></div></div>`:''}
 </div><div class="pcard"><h2>${isAdmin()?'All patients on':'Your patients on'} ${esc(fmtD(ptDate))} <span class="ptc">${all.length}</span></h2>
 ${isAdmin()?'':`<label class="ptv">Show another day<input type="date" id="ptV" value="${esc(ptDate)}" max="${todayISO()}"></label>`}
 ${ptKey!==ptDate+'|'+(isAdmin()?'all':authUser.uid)?`<p class="hint">${T('st_loading')}</p>`:all.length?`<ol class="ptl">${all.map(e=>`<li><span class="pn"><b>${esc(e.n)}</b><small>${ptypes().length||e.y?`<i class="tchip" style="--tc:${typeColor(e.y)}">${esc(typeName(e.y))}</i>`:''}${e.f?`File ${esc(e.f)}`:''}</small></span><span class="pm">${esc(e.t||'')}${isAdmin()?`<br>${esc(staffName(e.staff))}`:''}</span><button class="icon danger" data-ptdel="${esc(e.doc)}" data-i="${e.i}" aria-label="Remove ${esc(e.n)}">✕</button></li>`).join('')}</ol>`:`<p class="hint">No patients added for this day yet.</p>`}
 </div></div></section>`}
async function loadPt(){const key=ptDate+'|'+(isAdmin()?'all':authUser.uid);try{
  if(isAdmin()){const q=await fb.getDocs(fb.query(fb.collection(fs,HP('pt')),fb.where('date','==',ptDate)));ptDocs=[];q.forEach(d=>ptDocs.push({...d.data(),_id:d.id}))}
  else{const sn=await fb.getDoc(fb.doc(fs,HP('pt'),authUser.uid+'_'+ptDate));ptDocs=sn.exists()?[{...sn.data(),_id:sn.id}]:[]}
  ptKey=key}catch(e){ptKey=key;ptDocs=[];toast('Could not load patients: '+fbErr(e));console.error(e)}if(view==='patients'&&screen==='app'&&!$('#ov.on'))render()}
const nowHM=()=>{const t=new Date();return String(t.getHours()).padStart(2,'0')+':'+String(t.getMinutes()).padStart(2,'0')};
function ptyRow(t){t=t||{id:'',name:''};return `<div class="ptyr" data-id="${esc(t.id)}"><i class="tdot" style="--tc:${typeColor(t.id)}"></i><input value="${esc(t.name)}" aria-label="Type name" placeholder="e.g. Emergency, Follow-up, Walk-in" maxlength="60"><button class="icon danger" data-ptydel aria-label="Delete type">✕</button></div>`}
setInterval(()=>{const c=$('#ptClock');if(c)c.textContent=fmtD(todayISO())+' · '+nowHM()},20000);
async function addPatient(){const n=$('#ptN').value.trim(),f=$('#ptFn').value.trim(),date=isAdmin()?$('#ptD').value:todayISO(),msg=$('#ptMsg'),y=$('#ptY')?$('#ptY').value:'';if(!n){msg.className='amsg bad';msg.textContent='Enter the patient name.';return}
 if(ptypes().length&&!y){msg.className='amsg bad';msg.textContent='Choose the patient type.';return}
 if(!date||date>todayISO()){msg.className='amsg bad';msg.textContent='Choose today or an earlier date.';return}
 const sid=isAdmin()?$('#ptS').value:myStaff;if(!sid){msg.className='amsg bad';msg.textContent='Your account is not linked to a doctor yet.';return}
 const uid=uidForStaff(sid),id=uid+'_'+date,ref=fb.doc(fs,HP('pt'),id),b=$('#ptGo');b.disabled=true;
 try{const sn=await fb.getDoc(ref);const cur=sn.exists()?sn.data():{uid,staff:sid,date,list:[]};const t=new Date();
  const list=[...(cur.list||[]),y?{n,f,y,t:nowHM()}:{n,f,t:nowHM()}];void t;
  await fb.setDoc(ref,{uid,staff:sid,date,list});ptDate=date;ptKey='';ptStaff=sid;repKey='';await loadPt();toast(`${n} added.`);const ni=$('#ptN');if(ni)ni.focus()}
 catch(e){b.disabled=false;msg.className='amsg bad';msg.textContent='Could not save: '+fbErr(e);console.error(e)}}
async function delPatient(docId,i){const d=ptDocs.find(x=>x._id===docId);if(!d)return;const list=(d.list||[]).filter((_,k)=>k!==i);
 try{const ref=fb.doc(fs,HP('pt'),docId);if(list.length)await fb.setDoc(ref,{uid:d.uid,staff:d.staff,date:d.date,list});else await fb.deleteDoc(ref);repKey='';await loadPt();toast('Removed')}catch(e){toast(fbErr(e))}}
function repRange(){const t=new Date(),T0=todayISO();if(repPreset==='today')return[T0,T0];if(repPreset==='week'){const a=new Date();a.setDate(a.getDate()-6);return[isoD(a),T0]}
 if(repPreset==='month')return[T0.slice(0,8)+'01',T0];if(repPreset==='last'){const e=new Date(t.getFullYear(),t.getMonth(),0);return[isoD(e).slice(0,8)+'01',isoD(e)]}
 return[repFrom||T0.slice(0,8)+'01',repTo||T0]}
function repStats(){const[a,b]=repRange(),T0=todayISO(),by={},daily={},byType={};
 for(const d of repDocs||[]){if(d.date<a||d.date>b)continue;if(repStaff&&d.staff!==repStaff)continue;const c=(d.list||[]).length;if(!c)continue;
  const r=by[d.staff]=by[d.staff]||{staff:d.staff,total:0,days:{},today:0,types:{}};r.total+=c;for(const e of d.list||[]){const k=e.y||'';r.types[k]=(r.types[k]||0)+1;byType[k]=(byType[k]||0)+1}r.days[d.date]=(r.days[d.date]||0)+c;if(d.date===T0)r.today+=c;daily[d.date]=(daily[d.date]||0)+c}
 const rows=Object.values(by).map(r=>{const dn=Object.keys(r.days).length,best=Object.entries(r.days).sort((x,y)=>y[1]-x[1])[0];return{...r,dn,avg:dn?r.total/dn:0,best}}).sort((x,y)=>y.total-x.total);
 const tcols=[...ptypes().map(t=>t.id),...Object.keys(byType).filter(k=>!ptypes().some(t=>t.id===k))].filter((k,i,arr)=>arr.indexOf(k)===i&&(byType[k]||ptypes().some(t=>t.id===k)));
 return{a,b,rows,daily,byType,tcols,total:rows.reduce((s,r)=>s+r.total,0),today:rows.reduce((s,r)=>s+r.today,0)}}
function reportsHTML(){const opts=[['today','Today'],['week','Last 7 days'],['month','This month'],['last','Last month'],['custom','Choose dates']];
 const loaded=repDocs&&repKey===repKeyNow();const st=loaded?repStats():null;
 const f1=x=>(Math.round(x*10)/10).toLocaleString('en-GB');
 let body=`<p class="hint">${T('st_loading')}</p>`;
 if(st){const days=[];{const[y,m,d]=st.a.split('-').map(Number);const s0=new Date(y,m-1,d);for(let k=0;k<62;k++){const x=new Date(s0);x.setDate(s0.getDate()+k);const iso=isoD(x);if(iso>st.b)break;days.push(iso)}}
  const mx=Math.max(1,...days.map(d=>st.daily[d]||0)),dn=Object.keys(st.daily).length;
  body=`<div class="kpis"><div><small>Patients seen</small><b>${st.total.toLocaleString('en-GB')}</b></div><div><small>Days with patients</small><b>${dn}</b></div><div><small>${isAdmin()&&!repStaff?'Patients per day (all doctors)':'Average per day'}</small><b>${dn?f1(st.total/dn):'0'}</b></div><div><small>Seen today</small><b>${st.today}</b></div></div>
  ${days.length>1?`<div class="pcard"><h2>Patients per day</h2><div class="bars">${days.map(d=>{const v=st.daily[d]||0;return `<div class="bar" title="${esc(fmtD(d))}: ${v}"><span style="height:${v/mx*100}%"></span><small>${+d.slice(8)}</small></div>`}).join('')}</div></div>`:''}
  ${st.total&&st.tcols.length?`<div class="pcard"><h2>By patient type</h2><div class="tbars">${st.tcols.slice().sort((x,y)=>(st.byType[y]||0)-(st.byType[x]||0)).map(k=>{const v=st.byType[k]||0,pc=st.total?v/st.total*100:0;return `<div class="tb"><span class="tn"><i class="tdot" style="--tc:${typeColor(k)}"></i>${esc(typeName(k))}</span><span class="tt"><span style="width:${pc}%;background:${typeColor(k)}"></span></span><b>${v}</b><small>${Math.round(pc)}%</small></div>`}).join('')}</div></div>`:''}
  <div class="pcard"><h2>By doctor</h2>${st.rows.length?`<div class="scroll"><table class="rt"><thead><tr><th>Doctor</th><th>Patients</th>${st.tcols.map(k=>`<th>${esc(typeName(k))}</th>`).join('')}<th>Days worked</th><th>Average per day</th><th>Busiest day</th><th>Today</th></tr></thead><tbody>${st.rows.map(r=>`<tr><td>${esc(staffName(r.staff))}</td><td><b>${r.total}</b></td>${st.tcols.map(k=>`<td>${r.types[k]||''}</td>`).join('')}<td>${r.dn}</td><td>${f1(r.avg)}</td><td>${r.best?`${r.best[1]} · ${esc(fmtD(r.best[0]))}`:''}</td><td>${r.today}</td></tr>`).join('')}</tbody>
  ${st.rows.length>1?`<tfoot><tr><td>Total</td><td><b>${st.total}</b></td>${st.tcols.map(k=>`<td>${st.byType[k]||''}</td>`).join('')}<td></td><td></td><td></td><td>${st.today}</td></tr></tfoot>`:''}</table></div>`:'<p class="hint">No patients recorded in this period.</p>'}
  <p class="hint">Average per day = patients ÷ days on which the doctor recorded at least one patient.</p></div>`}
 return `<section class="band"><div class="rfil"><label>Period<select id="rP">${opts.map(([k,l])=>`<option value="${k}" ${repPreset===k?'selected':''}>${l}</option>`).join('')}</select></label>
 ${repPreset==='custom'?`<label>From<input type="date" id="rF" value="${esc(repRange()[0])}"></label><label>To<input type="date" id="rT" value="${esc(repRange()[1])}"></label>`:''}
 ${isAdmin()?`<label>Doctor<select id="rS"><option value="">All doctors</option>${S.staff.map(x=>`<option value="${esc(x.id)}" ${x.id===repStaff?'selected':''}>${esc(x.name)}</option>`).join('')}</select></label>`:''}
 <button id="rCsv" ${st&&st.rows.length?'':'disabled'}>${ic('dl')}Download (Excel)</button></div>
 <p class="hint">${esc(fmtD(repRange()[0]))} – ${esc(fmtD(repRange()[1]))}</p>${body}</section>`}
const repKeyNow=()=>repRange().join('|')+'|'+(isAdmin()?'all':authUser.uid);
async function loadRep(){const key=repKeyNow();if(repBusy)return;repBusy=true;const[a,b]=repRange();
 try{const q=isAdmin()?fb.query(fb.collection(fs,HP('pt')),fb.where('date','>=',a),fb.where('date','<=',b)):fb.query(fb.collection(fs,HP('pt')),fb.where('uid','==',authUser.uid));
  const sn=await fb.getDocs(q);repDocs=[];sn.forEach(d=>repDocs.push(d.data()));repKey=key}catch(e){repDocs=[];repKey=key;toast('Could not load the report: '+fbErr(e));console.error(e)}
 repBusy=false;if(view==='reports'&&screen==='app'&&!$('#ov.on'))render()}
function afterView(){modAfter();setTimeout(fillPinfo,0);if(view==='hr')setTimeout(hrFiles,0);if(view==='patients'&&ptKey!==ptDate+'|'+(isAdmin()?'all':authUser.uid))loadPt();if(view==='reports'&&repKey!==repKeyNow())loadRep()}
function repCsv(){const st=repStats(),q=v=>'"'+String(v).replace(/"/g,'""')+'"';
 const rows=[['Doctor','Patients',...st.tcols.map(typeName),'Days worked','Average per day','Busiest day','Busiest day patients','Today'],...st.rows.map(r=>[staffName(r.staff),r.total,...st.tcols.map(k=>r.types[k]||0),r.dn,(Math.round(r.avg*10)/10),r.best?r.best[0]:'',r.best?r.best[1]:'',r.today])];
 saveFile(`patients-report-${st.a}-to-${st.b}.csv`,new Blob(['﻿'+rows.map(r=>r.map(q).join(',')).join('\r\n')],{type:'text/csv'}))}
document.addEventListener('click',e=>{const t=e.target.closest('button');if(!t)return;
 if(t.dataset.view){view=t.dataset.view;render();scrollTo(0,0);return}
 if(t.dataset.ptdel!==undefined){if(!t.dataset.sure){t.dataset.sure=1;t.textContent='Sure?';return}delPatient(t.dataset.ptdel,+t.dataset.i);return}
 if(t.id==='ptyAdd'){$('#ptyList').insertAdjacentHTML('beforeend',ptyRow());$('#ptyList').lastElementChild.querySelector('input').focus();return}
 if(t.dataset.ptydel!==undefined){t.closest('.ptyr').remove();return}
 if(t.id==='ptySave'){const rows=[...document.querySelectorAll('.ptyr')].map(r=>({id:r.dataset.id||'y'+Date.now().toString(36)+Math.random().toString(36).slice(2,5),name:r.querySelector('input').value.trim()})).filter(x=>x.name);
  if(new Set(rows.map(r=>r.name.toLowerCase())).size!==rows.length){toast('Two types have the same name.');return}snap();S.ptypes=rows;markDirty();saveNow(true);render();toast('Patient types saved');return}
 if(t.id==='rCsv')repCsv();else if(t.id==='uAllAcc'){t.disabled=true;createAllAccounts()}});
document.addEventListener('submit',e=>{if(e.target.id==='ptF'){e.preventDefault();addPatient()}});
document.addEventListener('change',e=>{const t=e.target;
 if(t.id==='ptD'||t.id==='ptV'){ptDate=t.value||todayISO();render()}else if(t.id==='ptS'){ptStaff=t.value}
 else if(t.id==='rP'){repPreset=t.value;if(repPreset==='custom'){const[a,b]=repRange();repFrom=a;repTo=b}render()}
 else if(t.id==='rF'){repFrom=t.value;render()}else if(t.id==='rT'){repTo=t.value;render()}else if(t.id==='rS'){repStaff=t.value;render()}});

// ---------- change requests (day off, swap, cover)
let reqs={},reqIn={},reqUnsubs=[];
const RT={off:'Day off',swap:'Swap days',cover:'Ask a doctor to cover'};
const pendingCount=()=>Object.values(reqs).filter(r=>r.status==='pending').length;
const ymOf=d=>d.slice(0,7),dayOf=d=>String(+d.slice(8));
const shiftAt=(sid,date)=>((S.months[ymOf(date)]||{})[sid]||{})[dayOf(date)]||'';
const offCodes=()=>S.codes.filter(c=>c.cat==='leave'||c.cat==='off');
const stName=sid=>(S.staff.find(x=>x.id===sid)||{}).name||'(removed)';
function reqText(r){const d=fmtD(r.date);if(r.type==='off')return `${stName(r.staff)}: day off on ${d}${r.code?` (${r.code})`:''}`;
 if(r.type==='swap')return `${stName(r.staff)}: swap ${d}${r.mine?` (${r.mine})`:''} with ${stName(r.other)} on ${fmtD(r.otherDate||r.date)}${r.theirs?` (${r.theirs})`:''}`;
 return `${stName(r.staff)}: ${stName(r.other)} to cover ${d}${r.mine?` (${r.mine})`:''}`}
function subscribeReqs(){reqUnsubs.forEach(u=>{try{u()}catch(e){}});reqUnsubs=[];reqs={};reqIn={};if(!fb||!authUser||!meDoc)return;
 const col=fb.collection(fs,HP('req')),upd=()=>{if(screen==='app'&&!$('#ov.on'))render();else if($('#reqList'))reqInbox()};
 if(meDoc.role==='admin')reqUnsubs.push(fb.onSnapshot(col,q=>{const n={};q.forEach(d=>n[d.id]={...d.data(),_id:d.id});reqs=n;upd()},e=>console.error(e)));
 else if(meDoc.role==='employee'){reqUnsubs.push(fb.onSnapshot(fb.query(col,fb.where('uid','==',authUser.uid)),q=>{const n={};q.forEach(d=>n[d.id]={...d.data(),_id:d.id});reqs=n;upd()},e=>console.error(e)));
  if(meDoc.staff)reqUnsubs.push(fb.onSnapshot(fb.query(col,fb.where('other','==',meDoc.staff)),q=>{const n={};q.forEach(d=>n[d.id]={...d.data(),_id:d.id});reqIn=n;upd()},e=>console.error(e)))}}
function myReqHTML(){if(role!=='employee')return '';const mine=Object.values(reqs).sort((a,b)=>(b.created||0)-(a.created||0)).slice(0,6),inc=Object.values(reqIn).filter(r=>r.status==='pending');
 if(!mine.length&&!inc.length)return '';
 return `<div class="band reqs">${inc.map(r=>`<div class="rq in"><span class="rs pending">For you</span><span>${esc(reqText(r))}</span>${r.note?`<small>“${esc(r.note)}”</small>`:''}</div>`).join('')}
 ${mine.map(r=>`<div class="rq"><span class="rs ${esc(r.status)}">${r.status==='pending'?'Waiting':r.status==='approved'?'Approved':'Rejected'}</span><span>${esc(reqText(r))}</span>${r.adminNote?`<small>Admin: “${esc(r.adminNote)}”</small>`:''}${r.status==='pending'?`<button class="link" data-reqcancel="${esc(r._id)}">Cancel</button>`:''}</div>`).join('')}</div>`}
function reqModal(){const me=myStaff,today=todayISO();const others=S.staff.filter(x=>x.id!==me);
 modal(`<h3>Request a change</h3><p class="hint" style="margin:-6px 0 12px">The admin will approve or reject it. When approved, the roster changes automatically.</p>
 <form id="rqF" class="f"><label>What do you need?<select id="rqT">${Object.entries(RT).map(([k,l])=>`<option value="${k}">${l}</option>`).join('')}</select></label>
 <label>Your day<input type="date" id="rqD" value="${today}" required></label>
 <label class="rq-off">Type of day off<select id="rqC">${offCodes().map(c=>`<option value="${esc(c.c)}">${esc(c.c+' · '+c.d)}</option>`).join('')||'<option value="">Day off</option>'}</select></label>
 <label class="rq-oth" hidden>Other doctor<select id="rqO">${others.map(x=>`<option value="${esc(x.id)}">${esc(x.name)}</option>`).join('')}</select></label>
 <label class="rq-swp" hidden>Their day<input type="date" id="rqOD" value="${today}"></label>
 <label style="grid-column:1/-1">Note for the admin (optional)<input id="rqN" maxlength="200" placeholder="Reason, or anything the admin should know"></label></form>
 <div class="pv" id="rqPv" aria-live="polite"></div>
 <div class="bar"><button id="x">${T('b_cancel')}</button><button class="pri" id="rqGo">Send request</button></div>`);reqPreview()}
function reqPreview(){const pv=$('#rqPv');if(!pv)return;const ty=$('#rqT').value,d=$('#rqD').value;
 document.querySelectorAll('.rq-off').forEach(e=>e.hidden=ty!=='off');document.querySelectorAll('.rq-oth').forEach(e=>e.hidden=ty==='off');document.querySelectorAll('.rq-swp').forEach(e=>e.hidden=ty!=='swap');
 if(!d){pv.textContent='';return}const mine=shiftAt(myStaff,d)||'no shift',o=$('#rqO').value,od=$('#rqOD').value||d,theirs=o?shiftAt(o,od)||'no shift':'';
 pv.innerHTML=ty==='off'?`On <b>${esc(fmtD(d))}</b> you have <b>${esc(mine)}</b>. You'd get <b>${esc($('#rqC').value||'a day off')}</b> instead.`:
  ty==='swap'?`You give <b>${esc(fmtD(d))}</b> (<b>${esc(mine)}</b>) to ${esc(stName(o))}, and take their <b>${esc(fmtD(od))}</b> (<b>${esc(theirs)}</b>).`:
  `${esc(stName(o))} would work your <b>${esc(mine)}</b> on <b>${esc(fmtD(d))}</b> (they have <b>${esc(shiftAt(o,d)||'no shift')}</b> that day), and you'd be off.`}
async function sendReq(){const ty=$('#rqT').value,d=$('#rqD').value;if(!d){toast('Choose your day.');return}
 const r={uid:authUser.uid,staff:myStaff,type:ty,date:d,status:'pending',created:Date.now(),note:$('#rqN').value.trim(),mine:shiftAt(myStaff,d)};
 if(ty==='off')r.code=$('#rqC').value||'OFF';else{r.other=$('#rqO').value;if(!r.other){toast('Choose the other doctor.');return}}
 if(ty==='swap'){r.otherDate=$('#rqOD').value||d;r.theirs=shiftAt(r.other,r.otherDate);if(!r.mine&&!r.theirs){toast('Both days are empty, nothing to swap.');return}}
 if(ty==='cover'&&!r.mine){toast('You have no shift on that day to hand over.');return}
 const b=$('#rqGo');b.disabled=true;try{await fb.addDoc(fb.collection(fs,HP('req')),r);logAct('request',reqText(r));close();toast('Request sent to the admin.')}catch(e){b.disabled=false;toast(fbErr(e))}}
function reqInbox(){const all=Object.values(reqs).sort((a,b)=>(a.status==='pending'?0:1)-(b.status==='pending'?0:1)||(b.created||0)-(a.created||0));
 const pend=all.filter(r=>r.status==='pending'),done=all.filter(r=>r.status!=='pending').slice(0,15);
 modal(`<h3>Requests <small class="ver">${pend.length} waiting</small></h3><div id="reqList">
 ${pend.length?pend.map(r=>`<div class="rqa" data-req="${esc(r._id)}"><div><span class="rs pending">${esc(RT[r.type]||r.type)}</span><b>${esc(reqText(r))}</b>${r.note?`<small>“${esc(r.note)}”</small>`:''}<small>Sent ${esc(new Date(r.created||0).toLocaleString('en-GB',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'}))}</small></div>
  <input data-rnote placeholder="Note to the doctor (optional)" maxlength="200"><span class="uact"><button class="danger" data-rno>Reject</button><button class="pri" data-ryes>Approve</button></span></div>`).join(''):'<p class="hint">No requests waiting.</p>'}
 ${done.length?`<h4 class="rh">Recent decisions</h4>${done.map(r=>`<div class="rq"><span class="rs ${esc(r.status)}">${r.status==='approved'?'Approved':'Rejected'}</span><span>${esc(reqText(r))}</span></div>`).join('')}`:''}</div>
 <div class="bar"><button id="x">Close</button></div>`,true)}
function applyReq(r){const put=(sid,date,v)=>{const ymk=ymOf(date),d=dayOf(date);const M=S.months[ymk]=S.months[ymk]||{};if(v)(M[sid]=M[sid]||{})[d]=v;else if(M[sid]){delete M[sid][d];if(!Object.keys(M[sid]).length)delete M[sid]}};
 const log=(a,da,b,db,ca,cb)=>{const ymk=ymOf(r.date);S.swaps=S.swaps||{};(S.swaps[ymk]=S.swaps[ymk]||[]).push({a,da,b,db,ca,cb})};
 if(r.type==='off'){if(!codeOf(r.code||'OFF'))ensureCode(r.code||'OFF');put(r.staff,r.date,r.code||'OFF');return}
 if(r.type==='swap'){const od=r.otherDate||r.date,ca=shiftAt(r.staff,r.date),cb=shiftAt(r.other,od);put(r.staff,r.date,cb);put(r.other,od,ca);log(r.staff,+dayOf(r.date),r.other,+dayOf(od),ca,cb);return}
 const ca=shiftAt(r.staff,r.date),cb=shiftAt(r.other,r.date);put(r.other,r.date,ca);put(r.staff,r.date,'');log(r.staff,+dayOf(r.date),r.other,+dayOf(r.date),ca,cb)}
document.addEventListener('click',async e=>{const t=e.target.closest('button');if(!t)return;
 if(t.id==='reqNew'){if(!myStaff){toast('Your account is not linked to a doctor yet.');return}reqModal();return}
 if(t.id==='reqInbox'||t.id==='reqInbox2'){reqInbox();return}
 if(t.id==='rqGo'){sendReq();return}
 if(t.dataset.reqcancel){try{await fb.deleteDoc(fb.doc(fs,HP('req'),t.dataset.reqcancel));toast('Request cancelled')}catch(er){toast(fbErr(er))}return}
 if(t.dataset.ryes!==undefined||t.dataset.rno!==undefined){const box=t.closest('.rqa'),id=box.dataset.req,r=reqs[id];if(!r)return;const yes=t.dataset.ryes!==undefined,note=box.querySelector('[data-rnote]').value.trim();
  box.querySelectorAll('button').forEach(x=>x.disabled=true);
  try{if(yes){snap();applyReq(r);markDirty();if(!(await saveNow(true)))throw new Error('save')}await fb.updateDoc(fb.doc(fs,HP('req'),id),{status:yes?'approved':'rejected',decided:Date.now(),adminNote:note});
   logAct(yes?'approve':'reject',reqText(r)+(note?` · Note: ${note}`:''));toast(yes?'Approved. The roster is updated.':'Request rejected.');render();reqInbox()}catch(er){box.querySelectorAll('button').forEach(x=>x.disabled=false);toast(fbErr(er))}}});
document.addEventListener('change',e=>{if(e.target.closest&&e.target.closest('#rqF'))reqPreview()});
document.addEventListener('input',e=>{if(e.target.closest&&e.target.closest('#rqF'))reqPreview()});

document.addEventListener('click',e=>{const t=e.target.closest('button');if(!t)return;
 if(t.id==='eAllOn'||t.id==='eAllOff'){const on=t.id==='eAllOn';document.querySelectorAll('[data-u=eon]').forEach(c=>c.checked=on);toast(on?'Ticked for everyone. Press Apply to save.':'Unticked for everyone. Press Apply to save.');return}
 if(t.dataset.ereset){const sid=t.dataset.ereset;snap();S.chg=S.chg||{};(S.chg[S.cur]=S.chg[S.cur]||{})[sid]=0;markDirty();t.closest('.ued').querySelector('.eused b').textContent='0';t.remove();toast('Change count reset for this month.')}});


// ---------- v21: branches, nurse role, ER board, bed map, OT schedule, expiry stock (FEFO), menu layers
Object.assign(IC,{pulse:'<path d="M3 12h4l3-8 4 16 3-8h4"/>',bed:'<path d="M3 18V6M3 14h18v4M21 14v-2a3 3 0 0 0-3-3h-7v5"/><circle cx="7" cy="10" r="2"/>',knife:'<path d="M14 4l6 6-9 9H5v-6z"/><path d="M5 19l-2 2"/>',tv:'<rect x="3" y="5" width="18" height="12" rx="2"/><path d="M8 21h8"/>'});
Object.assign(ACTS,{er:'ER board',beds:'Beds',ot:'Operating theatre',stock:'Inventory'});
const myHosps=()=>[...new Set([(meDoc&&meDoc.hosp)||'main',...((meDoc&&meDoc.hosps)||[])])];
const inMyH=h=>myHosps().includes(h);
async function loadBranchNames(){for(const h of myHosps()){if(hosps[h])continue;try{const d=await fb.getDoc(fb.doc(fs,'pubHosp',h));hosps[h]={name:d.exists()&&d.data().name||(h==='main'?'Main hospital':h)}}catch(e){hosps[h]={name:h==='main'?'Main hospital':h}}}if(screen==='app')render()}
const hospChoices=()=>isOwner?hospIds():myHosps();
function uHostsField(u){if(!isOwner||hospIds().length<2)return '';const own=u.hosp||'main',sel=u.hosps||[];return `<fieldset class="sg" style="grid-column:1/-1;margin:0"><legend>${esc(L('Also works at'))}</legend><div class="days" style="margin:0">${hospIds().filter(h=>h!==own).map(h=>`<label><input type="checkbox" data-uh="${esc(h)}" ${sel.includes(h)?'checked':''}>${esc(hospName(h))}</label>`).join('')}</div><p class="hint" style="margin:4px 0 0">Same role in these branches. They switch branch from the top bar.</p></fieldset>`}
function uHosps(row,u){if(!isOwner){return u.hosps&&u.hosps.length?{hosps:u.hosps}:{}}const v=[...row.querySelectorAll('[data-uh]')].filter(c=>c.checked).map(c=>c.dataset.uh);return v.length?{hosps:v}:{}}

// ----- menu layers
const NAV_G={ann:'My work',ho:'Department',train:'My work',deskq:'Department',fair:'Insights',expiry:'Insights',clients:'Administration',errs:'Administration',fin:'Insights',pol:'My work',inc:'Department',equip:'Operations',kpi:'Insights',pfbv:'Insights',swaps:'My work',att:'Department',otpay:'Insights',clockq:'Administration',mreport:'Insights',backup:'Administration',group:'Insights',cssd:'Operations',msgs:'Department',mypt:'My work',home:'My work',roster:'My work',today:'My work',avail:'My work',leave:'My work',jobs:'Department',booking:'Department',patients:'Department',reports:'Department',er:'Department',beds:'Department',ot:'Department',stock:'Operations',buy:'Operations',stats:'Insights'};
function navGroups(N,btn){const order=['My work','Department','Operations','Insights'],g={};for(const x of N){let k=NAV_G[x[0]]||'Department';if(x[0]==='hr')k=role==='admin'||role==='hr'||role==='head'?'Operations':'My work';if(x[0]==='stock'&&role==='nurse')k='Department';(g[k]=g[k]||[]).push(x)}
 return order.filter(k=>g[k]).map((k,i)=>`<div class="sgrp"${i?'':' style="padding-top:8px"'}>${esc(L(k))}</div><nav class="snav">${g[k].map(btn).join('')}</nav>`).join('')}

// ----- shared helpers
const ESI={1:['Resuscitation','#B42318',0],2:['Emergent','#C2410C',10],3:['Urgent','#A16207',30],4:['Less urgent','#15803D',60],5:['Non-urgent','#1D4ED8',120]};
const ER_ST={waiting:'Waiting',treating:'In treatment',obs:'Observation'};
const ER_DISP={discharged:'Discharged home',admitted:'Admitted',ot:'To operating theatre',transferred:'Transferred',lwbs:'Left without being seen',deceased:'Deceased'};
const BED_ST={free:['Available','#15803D'],occ:['Occupied','#B42318'],clean:['Cleaning','#A16207'],maint:['Maintenance','#6B7280'],res:['Reserved','#1D4ED8']};
const BED_CLS=['General','Private','ICU','NICU','Isolation','Observation'];
const CL={er:{},erDone:{},beds:{},ot:{},bedsOk:0,erOk:0,otOk:0,erF:'',bedW:'',otDate:''};
const iniOk=v=>/^[A-Za-z0-9؀-ۿ .\-]{1,12}$/.test(v);
const mins=ms=>Math.max(0,Math.round((Date.now()-ms)/6e4));
const dur=m=>m<60?m+' min':Math.floor(m/60)+' h '+String(m%60).padStart(2,'0');
const staffOpts=(sel,blank)=>`<option value="">${esc(blank||'—')}</option>${S.staff.map(s=>`<option value="${esc(s.id)}" ${s.id===sel?'selected':''}>${esc(s.name)}</option>`).join('')}`;
const dot=c=>`<i class="cdot" style="background:${c}"></i>`;
function clinAfter(sub,col){
 if(view==='er'){sub(fb.query(col('er'),fb.where('open','==',true)),q=>{CL.er={};q.forEach(d=>CL.er[d.id]={...d.data(),_id:d.id});CL.erOk=1});
  const t0=new Date();t0.setHours(0,0,0,0);sub(fb.query(col('er'),fb.where('closedAt','>=',t0.getTime())),q=>{CL.erDone={};q.forEach(d=>CL.erDone[d.id]={...d.data(),_id:d.id})});
  if(can('beds'))sub(col('beds'),q=>{CL.beds={};q.forEach(d=>CL.beds[d.id]={...d.data(),_id:d.id});CL.bedsOk=1});return true}
 if(view==='beds'){sub(col('beds'),q=>{CL.beds={};q.forEach(d=>CL.beds[d.id]={...d.data(),_id:d.id});CL.bedsOk=1});return true}
 if(view==='ot'){const d=CL.otDate||isoD(new Date());sub(fb.query(col('ot'),fb.where('date','==',d)),q=>{CL.ot={};q.forEach(x=>CL.ot[x.id]={...x.data(),_id:x.id});CL.otOk=1});return true}
 return false}
setInterval(()=>{if(screen==='app'&&(view==='er'||view==='beds')&&!$('#ov.on')&&!(document.activeElement&&/INPUT|SELECT|TEXTAREA/.test(document.activeElement.tagName)))render()},30000);

// ----- ER board
function erHTML(){if(!CL.erOk)return pageWrap('ER board','',`<p class="hint">${L('Loading…')}</p>`);
 const all=Object.values(CL.er).sort((a,b)=>(+a.esi-+b.esi)||(a.arr-b.arr));const R=all.filter(c=>!CL.erF||c.st===CL.erF);
 const cnt=k=>all.filter(c=>+c.esi===k).length,done=Object.values(CL.erDone);
 const waitLong=c=>c.st==='waiting'&&mins(c.arr)>ESI[c.esi][2];
 const summary=`<div class="kmini">${[1,2,3,4,5].map(k=>`<div class="kpi" style="border-left:4px solid ${ESI[k][1]};border-radius:0 10px 10px 0"><small>${k} · ${esc(L(ESI[k][0]))}</small><b>${cnt(k)}</b></div>`).join('')}<div class="kpi"><small>${esc(L('Closed today'))}</small><b>${done.length}</b></div></div>`;
 const row=c=>{const m=mins(c.arr),e=ESI[c.esi]||ESI[3];return `<div class="erc" data-er="${esc(c._id)}" style="border-left-color:${e[1]}"><div class="erh"><span class="esi" style="background:${e[1]}">${+c.esi}</span><b>${esc(c.ini)}</b><span class="mut">${esc([c.age?c.age+'y':'',c.sex||''].filter(Boolean).join(' '))}</span>${c.bay?`<span class="tagx">${esc(L('Bay'))} ${esc(c.bay)}</span>`:''}<span class="grow"></span><span class="${waitLong(c)?'warnt':'mut'}" title="${esc(L('Since arrival'))}">${ic('clock')}${dur(m)}</span></div>
  <div class="erb">${esc(c.cc||'')}</div><div class="erm">${pill(c.st==='waiting'?'ap-pending':c.st==='obs'?'lg-save':'ap-active',ER_ST[c.st]||c.st)}${c.doc?`<span class="mut">${esc(staffName(c.doc))}</span>`:''}${c.mode&&c.mode!=='Walk-in'?`<span class="mut">${esc(L(c.mode))}</span>`:''}${waitLong(c)?`<span class="warnt">${esc(L('Over target wait'))}</span>`:''}</div>
  <div class="tacts">${c.st==='waiting'?`<button class="pri" data-erst="treating">${esc(L('Start treatment'))}</button>`:''}${c.st==='treating'?`<button data-erst="obs">${esc(L('Observation'))}</button>`:''}${c.st==='obs'?`<button data-erst="treating">${esc(L('Back to treatment'))}</button>`:''}<button data-erclose>${esc(L('Close case'))}</button><button data-eredit>${esc(L('Edit'))}</button></div></div>`};
 return pageWrap('ER board',`<select id="erFil" aria-label="${esc(L('Status'))}"><option value="">${esc(L('All active'))} (${all.length})</option>${Object.entries(ER_ST).map(([k,v])=>`<option value="${k}" ${CL.erF===k?'selected':''}>${esc(L(v))} (${all.filter(c=>c.st===k).length})</option>`).join('')}</select><button class="pri" id="erNew">${ic('pulse')}+ ${esc(L('New patient'))}</button>`,
 `${summary}<p class="hint">${esc(L('Use initials or file number only. Do not type patient names.'))}</p>${R.length?`<div class="erlist">${R.map(row).join('')}</div>`:`<p class="hint">${esc(L('No active patients.'))}</p>`}
 ${done.length?`<h3>${esc(L('Closed today'))}</h3><div class="wrap" style="max-height:none"><table class="apt bkt"><tr><th>ESI</th><th>${esc(L('Patient'))}</th><th>${esc(L('Outcome'))}</th><th>${esc(L('Time in ER'))}</th></tr>${done.sort((a,b)=>b.closedAt-a.closedAt).map(c=>`<tr><td>${dot((ESI[c.esi]||ESI[3])[1])}${+c.esi}</td><td><b>${esc(c.ini)}</b> <small class="mut">${esc(c.cc||'')}</small></td><td>${esc(L(ER_DISP[c.disp]||c.disp||''))}${c.bedName?` · ${esc(c.bedName)}`:''}</td><td>${dur(Math.round((c.closedAt-c.arr)/6e4))}</td></tr>`).join('')}</table></div>`:''}`)}
function erModal(id){const c=id?CL.er[id]:{esi:3,st:'waiting',mode:'Walk-in'};if(!c)return;
 modal(`<h3>${esc(L(id?'Edit patient':'New ER patient'))}</h3><p class="hint">${esc(L('Use initials or file number only. Do not type patient names.'))}</p><div class="f">
 <label>${esc(L('Initials or file no.'))}<input id="exI" maxlength="12" value="${esc(c.ini||'')}" placeholder="AK or 102938" autocomplete="off"></label>
 <label>${esc(L('Triage level'))}<select id="exE">${[1,2,3,4,5].map(k=>`<option value="${k}" ${+c.esi===k?'selected':''}>${k} · ${esc(L(ESI[k][0]))}</option>`).join('')}</select></label>
 <label>${esc(L('Age'))}<input id="exA" type="number" min="0" max="120" value="${esc(c.age||'')}"></label>
 <label>${esc(L('Sex'))}<select id="exS"><option value="">—</option>${['M','F'].map(x=>`<option ${c.sex===x?'selected':''}>${x}</option>`).join('')}</select></label>
 <label>${esc(L('Main complaint'))}<input id="exC" maxlength="60" value="${esc(c.cc||'')}" placeholder="Chest pain"></label>
 <label>${esc(L('Arrived by'))}<select id="exM">${['Walk-in','Ambulance','Referral'].map(x=>`<option ${c.mode===x?'selected':''}>${esc(L(x))}</option>`).join('')}</select></label>
 <label>${esc(L('Bay'))}<input id="exB" maxlength="10" value="${esc(c.bay||'')}" placeholder="R1, A4"></label>
 <label>${esc(L('Doctor'))}<select id="exD">${staffOpts(c.doc)}</select></label></div>
 <div class="bar">${id&&isAdmin()?`<button class="danger" id="erDel" data-id="${esc(id)}">${esc(L('Delete'))}</button><span class="grow"></span>`:''}<button id="x">${esc(L('Cancel'))}</button><button class="pri" id="erOk" data-id="${esc(id||'')}">${esc(L('Save'))}</button></div>`)}
async function erSave(id){const ini=$('#exI').value.trim().toUpperCase();if(!iniOk(ini)){toast(L('Enter initials or a file number (up to 12 characters).'));return}
 const d={ini,esi:+$('#exE').value,age:$('#exA').value?+$('#exA').value:'',sex:$('#exS').value,cc:$('#exC').value.trim(),mode:$('#exM').value,bay:$('#exB').value.trim(),doc:$('#exD').value,upd:Date.now()};
 try{if(id){await fb.updateDoc(fb.doc(fs,HP('er'),id),d);logAct('er',`ER case updated: ${ini} (ESI ${d.esi})`)}else{await fb.addDoc(fb.collection(fs,HP('er')),{...d,st:'waiting',open:true,arr:Date.now(),by:authUser.uid,byName:meDoc.name||''});logAct('er',`ER patient registered: ${ini} (ESI ${d.esi})`)}close();toast(L('Saved'))}catch(e){toast(fbErr(e))}}
async function erStatus(id,st){const c=CL.er[id];if(!c)return;const u={st,upd:Date.now()};if(st==='treating'&&!c.seen){u.seen=Date.now();if(myStaff&&!c.doc)u.doc=myStaff}
 try{await fb.updateDoc(fb.doc(fs,HP('er'),id),u);logAct('er',`ER ${c.ini}: ${ER_ST[st]}`)}catch(e){toast(fbErr(e))}}
function erCloseModal(id){const c=CL.er[id];if(!c)return;const free=Object.values(CL.beds).filter(b=>b.st==='free'||b.st==='res'&&b.ini===c.ini).sort((a,b)=>(a.ward+a.name).localeCompare(b.ward+b.name));
 modal(`<h3>${esc(L('Close case'))}: ${esc(c.ini)}</h3><p class="hint">${esc(L('In the ER for'))} ${dur(mins(c.arr))}</p><div class="f"><label>${esc(L('Outcome'))}<select id="erX">${Object.entries(ER_DISP).map(([k,v])=>`<option value="${k}">${esc(L(v))}</option>`).join('')}</select></label>
 ${can('beds')?`<label id="erBedL">${esc(L('Bed'))} <small class="mut">(${esc(L('if admitted'))})</small><select id="erBed"><option value="">${esc(L('No bed yet'))}</option>${free.map(b=>`<option value="${esc(b._id)}">${esc(b.ward)} · ${esc(b.name)} (${esc(L(b.cls||''))})</option>`).join('')}</select></label>`:''}</div>
 <div class="bar"><button id="x">${esc(L('Cancel'))}</button><button class="pri" id="erXOk" data-id="${esc(id)}">${esc(L('Close case'))}</button></div>`)}
async function erClose(id){const c=CL.er[id];if(!c)return;const disp=$('#erX').value,bid=disp==='admitted'&&$('#erBed')?$('#erBed').value:'',bed=bid?CL.beds[bid]:null;
 try{const b=fb.writeBatch(fs);b.update(fb.doc(fs,HP('er'),id),{open:false,disp,closedAt:Date.now(),...(bed?{bed:bid,bedName:bed.ward+' · '+bed.name}:{}),upd:Date.now()});
  if(bed)b.update(fb.doc(fs,HP('beds'),bid),{st:'occ',ini:c.ini,since:Date.now(),er:id,upd:Date.now(),by:meDoc.name||''});
  await b.commit();logAct('er',`ER ${c.ini} closed: ${ER_DISP[disp]}${bed?' to '+bed.ward+' '+bed.name:''}`);close();toast(L('Case closed'))}catch(e){toast(fbErr(e))}}

// ----- bed map
function bedsHTML(){if(!CL.bedsOk)return pageWrap('Beds','',`<p class="hint">${L('Loading…')}</p>`);
 const B=Object.values(CL.beds),wards=[...new Set(B.map(b=>b.ward))].sort(),W=CL.bedW&&wards.includes(CL.bedW)?[CL.bedW]:wards;
 const live=B.filter(b=>b.st!=='maint'),occ=B.filter(b=>b.st==='occ').length,pc=live.length?Math.round(occ/live.length*100):0;
 const n=k=>B.filter(b=>b.st===k).length;
 return pageWrap('Beds',`${wards.length>1?`<select id="bedW" aria-label="${esc(L('Ward'))}"><option value="">${esc(L('All wards'))}</option>${wards.map(w=>`<option ${CL.bedW===w?'selected':''}>${esc(w)}</option>`).join('')}</select>`:''}${isAdmin()?`<button class="pri" id="bedNew">${ic('bed')}+ ${esc(L('Beds'))}</button>`:''}`,
 B.length?`<div class="kmini"><div class="kpi"><small>${esc(L('Occupancy'))}</small><b>${pc}%</b></div>${Object.entries(BED_ST).map(([k,[l,c]])=>`<div class="kpi" style="border-left:4px solid ${c};border-radius:0 10px 10px 0"><small>${esc(L(l))}</small><b>${n(k)}</b></div>`).join('')}</div>
 ${W.map(w=>{const wb=B.filter(b=>b.ward===w).sort((a,b)=>a.name.localeCompare(b.name,undefined,{numeric:true}));return `<h3>${esc(w)} <small class="mut">${wb.filter(b=>b.st==='occ').length}/${wb.length}</small></h3><div class="bedg">${wb.map(b=>{const[l,c]=BED_ST[b.st]||BED_ST.free;return `<button class="bedt" data-bed="${esc(b._id)}" style="border-color:${c}"><span class="bedn">${esc(b.name)}</span><small>${esc(L(b.cls||''))}</small><span class="beds" style="color:${c}">${dot(c)}${esc(L(l))}</span>${b.ini?`<b>${esc(b.ini)}</b>`:''}${b.since&&(b.st==='occ'||b.st==='clean')?`<small class="mut">${dur(mins(b.since))}</small>`:''}</button>`}).join('')}</div>`}).join('')}`
 :`<p class="hint">${isAdmin()?esc(L('No beds yet. Press "+ Beds" to add a ward and its beds.')):esc(L('No beds have been set up yet.'))}</p>`)}
function bedAddModal(){modal(`<h3>${esc(L('Add beds'))}</h3><div class="f"><label>${esc(L('Ward'))}<input id="bwW" maxlength="40" placeholder="Ward 3A, ICU" list="bwL"><datalist id="bwL">${[...new Set(Object.values(CL.beds).map(b=>b.ward))].map(w=>`<option>${esc(w)}</option>`).join('')}</datalist></label><label>${esc(L('Bed type'))}<select id="bwC">${BED_CLS.map(c=>`<option>${esc(L(c))}</option>`).join('')}</select></label><label>${esc(L('Number of beds'))}<input id="bwN" type="number" min="1" max="60" value="10"></label><label>${esc(L('Name starts with'))}<input id="bwP" maxlength="8" value="B" placeholder="B"></label></div><p class="hint">${esc(L('Beds are named B1, B2, B3… You can rename them later.'))}</p>
 <div class="bar"><button id="x">${esc(L('Cancel'))}</button><button class="pri" id="bwOk">${esc(L('Add'))}</button></div>`)}
async function bedAdd(){const w=$('#bwW').value.trim(),c=$('#bwC').value,n=Math.min(60,Math.max(1,+$('#bwN').value||0)),p=$('#bwP').value.trim();if(!w){toast(L('Enter the ward name.'));return}
 const have=new Set(Object.values(CL.beds).filter(b=>b.ward===w).map(b=>b.name));try{const b=fb.writeBatch(fs);let k=1,made=0;while(made<n){const nm=p+k;k++;if(have.has(nm))continue;b.set(fb.doc(fb.collection(fs,HP('beds'))),{ward:w,name:nm,cls:c,st:'free',ini:'',upd:Date.now()});made++}await b.commit();logAct('beds',`Added ${n} beds to ${w}`);close();toast(L('Beds added'))}catch(e){toast(fbErr(e))}}
function bedModal(id){const b=CL.beds[id];if(!b)return;const[l,c]=BED_ST[b.st]||BED_ST.free;const free=Object.values(CL.beds).filter(x=>x.st==='free'&&x._id!==id).sort((a,x)=>(a.ward+a.name).localeCompare(x.ward+x.name));
 const A=[];if(b.st==='free'){A.push(`<button class="pri" data-bact="occ">${esc(L('Admit patient'))}</button><button data-bact="res">${esc(L('Reserve'))}</button><button data-bact="maint">${esc(L('Maintenance'))}</button>`)}
 if(b.st==='res')A.push(`<button class="pri" data-bact="occ">${esc(L('Admit patient'))}</button><button data-bact="free">${esc(L('Cancel reservation'))}</button>`);
 if(b.st==='occ')A.push(`<button class="pri" data-bact="clean">${esc(L('Discharge'))}</button>`);
 if(b.st==='clean')A.push(`<button class="pri" data-bact="free">${esc(L('Clean, ready'))}</button><button data-bact="maint">${esc(L('Maintenance'))}</button>`);
 if(b.st==='maint')A.push(`<button class="pri" data-bact="free">${esc(L('Back in service'))}</button>`);
 modal(`<h3>${esc(b.ward)} · ${esc(b.name)}</h3><p>${dot(c)}<b>${esc(L(l))}</b> · ${esc(L(b.cls||''))}${b.ini?` · <b>${esc(b.ini)}</b>`:''}${b.since?` · ${dur(mins(b.since))}`:''}${b.by?` <small class="mut">(${esc(b.by)})</small>`:''}</p>
 ${b.st==='free'||b.st==='res'?`<div class="f"><label>${esc(L('Initials or file no.'))}<input id="bI" maxlength="12" value="${esc(b.ini||'')}" autocomplete="off"></label></div>`:''}
 <label class="pl">${esc(L('Notes'))}<input id="bN" maxlength="120" value="${esc(b.note||'')}" placeholder="${esc(L('Isolation, broken rail…'))}"></label>
 <div class="row2" style="margin:12px 0">${A.join('')}</div>
 ${b.st==='occ'&&free.length?`<div class="hrow"><select id="bMv" aria-label="${esc(L('Move to bed'))}"><option value="">${esc(L('Move to bed…'))}</option>${free.map(x=>`<option value="${esc(x._id)}">${esc(x.ward)} · ${esc(x.name)}</option>`).join('')}</select><button id="bMvOk" data-id="${esc(id)}">${esc(L('Move'))}</button></div>`:''}
 ${isAdmin()?`<details style="margin-top:10px"><summary>${esc(L('Edit bed'))}</summary><div class="f"><label>${esc(L('Ward'))}<input id="beW" value="${esc(b.ward)}" maxlength="40"></label><label>${esc(L('Name'))}<input id="beN" value="${esc(b.name)}" maxlength="12"></label><label>${esc(L('Bed type'))}<select id="beC">${BED_CLS.map(x=>`<option ${b.cls===x?'selected':''}>${esc(x)}</option>`).join('')}</select></label></div><div class="row2"><button id="beOk" data-id="${esc(id)}">${esc(L('Save'))}</button><button class="danger" id="beDel" data-id="${esc(id)}">${esc(L('Delete bed'))}</button></div></details>`:''}
 <div class="bar"><button id="x">${esc(L('Close'))}</button></div>`);$('#ov .box').dataset.bed=id}
async function bedAct(id,st){const b=CL.beds[id];if(!b)return;const u={st,upd:Date.now(),by:meDoc.name||''};const note=$('#bN')?$('#bN').value.trim():'';u.note=note;
 if(st==='occ'||st==='res'){const ini=($('#bI').value||'').trim().toUpperCase();if(!iniOk(ini)){toast(L('Enter initials or a file number (up to 12 characters).'));return}u.ini=ini;u.since=Date.now()}
 if(st==='clean'){u.since=Date.now();u.ini=''}if(st==='free'||st==='maint'){u.ini='';u.since=st==='maint'?Date.now():null;u.er=null}
 try{await fb.updateDoc(fb.doc(fs,HP('beds'),id),u);logAct('beds',`${b.ward} ${b.name}: ${BED_ST[st][0]}${u.ini?' ('+u.ini+')':''}`);close();toast(st==='clean'?L('Discharged. The bed is now waiting for cleaning.'):L('Saved'))}catch(e){toast(fbErr(e))}}
async function bedMove(id){const b=CL.beds[id],to=$('#bMv').value,t=CL.beds[to];if(!b||!t){toast(L('Choose a bed.'));return}
 try{const w=fb.writeBatch(fs);w.update(fb.doc(fs,HP('beds'),to),{st:'occ',ini:b.ini,since:b.since||Date.now(),er:b.er||null,upd:Date.now(),by:meDoc.name||''});w.update(fb.doc(fs,HP('beds'),id),{st:'clean',ini:'',since:Date.now(),er:null,upd:Date.now(),by:meDoc.name||''});await w.commit();logAct('beds',`${b.ini} moved ${b.ward} ${b.name} → ${t.ward} ${t.name}`);close();toast(L('Moved'))}catch(e){toast(fbErr(e))}}
async function bedEdit(id,del){try{if(del){if(!confirmBox(L('Delete this bed?')))return;await fb.deleteDoc(fb.doc(fs,HP('beds'),id));logAct('beds',`Deleted bed ${CL.beds[id].ward} ${CL.beds[id].name}`)}else{const w=$('#beW').value.trim(),n=$('#beN').value.trim();if(!w||!n){toast(L('Enter the ward and the name.'));return}await fb.updateDoc(fb.doc(fs,HP('beds'),id),{ward:w,name:n,cls:$('#beC').value,upd:Date.now()})}close()}catch(e){toast(fbErr(e))}}

// ----- operating theatre
const otRooms=()=>S.otRooms&&S.otRooms.length?S.otRooms:['OR 1','OR 2'];
const OT_ST={booked:['Booked','ap-pending'],in:['In surgery','ap-active'],done:['Done','lg-save'],cancel:['Cancelled','ap-suspended']};
const CHK=[['si','Sign in'],['to','Time out'],['so','Sign out']];
function otHTML(){const d=CL.otDate||isoD(new Date());const all=Object.values(CL.ot).sort((a,b)=>a.start.localeCompare(b.start));const edit=can('ot');
 const card=o=>`<div class="otc ${o.st==='cancel'?'otx':''}" data-ot="${esc(o._id)}"><div class="erh"><b>${esc(o.start)}–${esc(o.end)}</b>${pill(OT_ST[o.st][1],OT_ST[o.st][0])}<span class="grow"></span><b>${esc(o.ini||'')}</b></div><div class="erb">${esc(o.proc||'')}</div><div class="erm"><span>${esc(L('Surgeon'))}: ${esc(staffName(o.surg)||'—')}</span>${o.anae?`<span class="mut">${esc(L('Anaesthetist'))}: ${esc(staffName(o.anae)||o.anae)}</span>`:''}</div>
  ${o.st!=='cancel'?`<div class="chkr">${CHK.map(([k,l])=>`<label class="sw" style="margin:0"><input type="checkbox" data-otchk="${k}" ${o.chk&&o.chk[k]?'checked':''} ${edit?'':'disabled'}><span>${esc(L(l))}</span></label>`).join('')}</div>`:''}
  ${edit&&o.st!=='cancel'&&o.st!=='done'?`<div class="tacts">${o.st==='booked'?`<button class="pri" data-otst="in">${esc(L('Start'))}</button>`:''}${o.st==='in'?`<button class="pri" data-otst="done">${esc(L('Finish'))}</button>`:''}<button data-otedit>${esc(L('Edit'))}</button>${o.st==='booked'?`<button class="danger" data-otst="cancel">${esc(L('Cancel'))}</button>`:''}</div>`:''}</div>`;
 return pageWrap('Operating theatre',`<input type="date" id="otDate" value="${esc(d)}" aria-label="${esc(L('Date'))}">${edit?`<button class="pri" id="otNew">${ic('knife')}+ ${esc(L('Booking'))}</button>`:''}${isAdmin()?`<button id="otRoomsBtn">${esc(L('Rooms'))}</button>`:''}`,
 !CL.otOk?`<p class="hint">${L('Loading…')}</p>`:`<div class="otg">${otRooms().map(r=>{const R=all.filter(o=>o.room===r);return `<section class="otcol"><h3>${esc(r)} <small class="mut">${R.filter(o=>o.st!=='cancel').length}</small></h3>${R.map(card).join('')||`<p class="hint">${esc(L('Free all day'))}</p>`}</section>`}).join('')}</div>`)}
function otModal(id){const o=id?CL.ot[id]:{room:otRooms()[0],date:CL.otDate||isoD(new Date()),start:'08:00',end:'10:00'};if(!o)return;
 modal(`<h3>${esc(L(id?'Edit booking':'New theatre booking'))}</h3><div class="f">
 <label>${esc(L('Room'))}<select id="otmR">${otRooms().map(r=>`<option ${o.room===r?'selected':''}>${esc(r)}</option>`).join('')}</select></label>
 <label>${esc(L('Date'))}<input id="otmD" type="date" value="${esc(o.date)}"></label>
 <label>${esc(L('Start'))}<input id="otmS" type="time" value="${esc(o.start)}"></label><label>${esc(L('End'))}<input id="otmE" type="time" value="${esc(o.end)}"></label>
 <label>${esc(L('Procedure'))}<input id="otmP" maxlength="80" value="${esc(o.proc||'')}" placeholder="Laparoscopic appendectomy"></label>
 <label>${esc(L('Initials or file no.'))}<input id="otmI" maxlength="12" value="${esc(o.ini||'')}" autocomplete="off"></label>
 <label>${esc(L('Surgeon'))}<select id="otmSu">${staffOpts(o.surg,L('Choose'))}</select></label>
 <label>${esc(L('Anaesthetist'))}<select id="otmA">${staffOpts(o.anae)}</select></label></div>
 <label class="pl">${esc(L('Notes'))}<input id="otmN" maxlength="200" value="${esc(o.note||'')}"></label><p class="amsg bad" id="otmErr" hidden></p>
 <div class="bar">${id&&isAdmin()?`<button class="danger" id="otmDel" data-id="${esc(id)}">${esc(L('Delete'))}</button><span class="grow"></span>`:''}<button id="x">${esc(L('Cancel'))}</button><button class="pri" id="otmOk" data-id="${esc(id||'')}">${esc(L('Save'))}</button></div>`)}
async function otSave(id){const d={room:$('#otmR').value,date:$('#otmD').value,start:$('#otmS').value,end:$('#otmE').value,proc:$('#otmP').value.trim(),ini:$('#otmI').value.trim().toUpperCase(),surg:$('#otmSu').value,anae:$('#otmA').value,note:$('#otmN').value.trim()};const err=m=>{const x=$('#otmErr');x.textContent=m;x.hidden=false};
 if(!d.date||!d.start||!d.end||d.end<=d.start){err(L('Check the date and times: the end must be after the start.'));return}if(!d.proc){err(L('Enter the procedure.'));return}if(!d.surg){err(L('Choose the surgeon.'));return}if(d.ini&&!iniOk(d.ini)){err(L('Enter initials or a file number (up to 12 characters).'));return}
 let day=Object.values(CL.ot);if(d.date!==(CL.otDate||isoD(new Date()))){try{const q=await fb.getDocs(fb.query(fb.collection(fs,HP('ot')),fb.where('date','==',d.date)));day=q.docs.map(x=>({...x.data(),_id:x.id}))}catch(e){toast(fbErr(e));return}}
 const ov=day.filter(o=>o._id!==id&&o.st!=='cancel'&&o.start<d.end&&d.start<o.end);const r=ov.find(o=>o.room===d.room),s=ov.find(o=>o.surg===d.surg||(d.anae&&o.anae===d.anae));
 if(r){err(`${d.room} ${L('is already booked')} ${r.start}–${r.end} (${r.proc}).`);return}if(s){err(`${staffName(s.surg===d.surg?d.surg:d.anae)} ${L('is already in another case')} ${s.start}–${s.end} (${s.room}).`);return}
 try{if(id)await fb.updateDoc(fb.doc(fs,HP('ot'),id),{...d,upd:Date.now()});else await fb.addDoc(fb.collection(fs,HP('ot')),{...d,st:'booked',chk:{},by:authUser.uid,byName:meDoc.name||'',at:Date.now()});logAct('ot',`Theatre ${id?'booking changed':'booked'}: ${d.room} ${d.date} ${d.start}-${d.end} ${d.proc}`);close();toast(L('Saved'));if(d.date!==(CL.otDate||isoD(new Date()))){CL.otDate=d.date;MOD.key='';render()}}catch(e){toast(fbErr(e))}}
async function otSet(id,u,what){try{await fb.updateDoc(fb.doc(fs,HP('ot'),id),{...u,upd:Date.now()});logAct('ot',`Theatre ${CL.ot[id].room} ${CL.ot[id].start}: ${what}`)}catch(e){toast(fbErr(e))}}
function otRoomsModal(){modal(`<h3>${esc(L('Operating rooms'))}</h3><label class="pl">${esc(L('One room per line'))}<textarea id="orT" rows="5">${esc(otRooms().join('\n'))}</textarea></label><div class="bar"><button id="x">${esc(L('Cancel'))}</button><button class="pri" id="orOk">${esc(L('Save'))}</button></div>`)}
async function otRoomsSave(){const r=[...new Set($('#orT').value.split('\n').map(x=>x.trim()).filter(Boolean))].slice(0,20);if(!r.length){toast(L('Add at least one room.'));return}snap();S.otRooms=r;markDirty();close();await saveNow(true);render()}

// ----- inventory batches with expiry (first to expire goes out first)
const bkey=b=>String(b).trim().replace(/[^A-Za-z0-9_-]/g,'_').slice(0,40)||'_';
const bsum=B=>Object.values(B||{}).reduce((s,o)=>s+(+o.qty||0),0);
function expList(days){const td=isoD(new Date()),lim=isoD(addDays(new Date(),days)),out=[];for(const i of Object.values(ERP.items))for(const[k,o]of Object.entries(i.batches||{}))if(o.exp&&+o.qty>0&&o.exp<=lim)out.push({id:i._id,name:i.name,unit:i.unit||'',k,b:o.b,exp:o.exp,qty:+o.qty,gone:o.exp<td});return out.sort((a,b)=>a.exp.localeCompare(b.exp))}
function expPanel(){const E=expList(90);if(!E.length)return '';const mgr=role==='admin'||isStore();
 return `<div class="hcard warnbox" style="margin:14px 0"><h3>⚠ ${esc(L('Expiry'))} (${E.length})</h3><div class="wrap" style="max-height:none"><table class="apt bkt"><tr><th>${esc(L('Item'))}</th><th>${esc(L('Batch'))}</th><th>${esc(L('Expiry'))}</th><th>${esc(L('Quantity'))}</th><th></th></tr>${E.map(x=>`<tr><td><b>${esc(x.name)}</b></td><td>${esc(x.b)}</td><td class="${x.gone?'warnt':''}">${esc(fmtDate(x.exp))}${x.gone?' · '+esc(L('Expired')):` · ${daysTo(x.exp)} ${esc(L('days'))}`}</td><td>${x.qty} <small class="mut">${esc(x.unit)}</small></td><td>${mgr&&x.gone?`<button class="danger" data-exwo="${esc(x.id)}|${esc(x.k)}">${esc(L('Write off'))}</button>`:''}</td></tr>`).join('')}</table></div><p class="hint">${esc(L('Issue takes stock from the batch that expires first. Expired batches can\'t be issued.'))}</p></div>`}
const _stockHTML=stockHTML;stockHTML=function(){const h=_stockHTML();if(!ERP.itOk)return h;const mark=`<h3>${esc(L('Request supplies'))}</h3>`;return h.includes(mark)?h.replace(mark,expPanel()+mark):h}
moveModal2=function(id,type){const i=ERP.items[id];if(!i)return;const t={in:'Receive',out:'Issue',adj:'Adjust'}[type];const B=Object.entries(i.batches||{}).filter(([k,o])=>+o.qty>0).sort((a,b)=>(a[1].exp||'9').localeCompare(b[1].exp||'9'));
 modal(`<h3>${esc(L(t))}: ${esc(i.name)}</h3><p class="hint">${esc(L('In stock'))}: <b>${+i.qty||0}</b> ${esc(i.unit||'')}${B.length?' · '+B.map(([k,o])=>`${esc(o.b)}: ${+o.qty}${o.exp?' ('+esc(o.exp)+')':''}`).join(', '):''}</p><div class="f">
 ${type==='adj'&&B.length?`<label>${esc(L('Batch'))}<select id="mB"><option value="">${esc(L('Whole item'))}</option>${B.map(([k,o])=>`<option value="${esc(k)}">${esc(o.b)} (${+o.qty})</option>`).join('')}</select></label>`:''}
 <label>${type==='adj'?esc(L('New count')):esc(L('Quantity'))}<input id="mQ" type="number" min="0" value="${type==='adj'?+i.qty||0:''}"></label>
 ${type==='in'?`<label>${esc(L('Batch / lot no.'))}<input id="mBn" maxlength="40" placeholder="${esc(L('Optional'))}"></label><label>${esc(L('Expiry date'))}<input id="mEx" type="date"></label>`:''}
 ${type==='out'?`<label>${esc(L('To department'))}<select id="mD"><option value="">—</option>${(S.depts||[]).map(d=>`<option>${esc(d.name)}</option>`).join('')}</select></label>`:''}<label>${esc(L('Notes'))}<input id="mN" maxlength="200" placeholder="${type==='in'?'Supplier, invoice no.':type==='adj'?'Reason, e.g. stock count':''}"></label></div>
 <div class="bar"><button id="x">${esc(L('Cancel'))}</button><button class="pri" id="mOk" data-id="${esc(id)}" data-t="${type}">${esc(L(t))}</button></div>`);
 const sel=$('#mB');if(sel)sel.addEventListener('change',()=>{const o=sel.value?i.batches[sel.value]:null;$('#mQ').value=o?+o.qty:+i.qty||0})}
stockMove=async function(id,type,qty,dept,note,ref,opt){opt=opt||{};const it=fb.doc(fs,HP('items'),id);let name='',used=[];await fb.runTransaction(fs,async tx=>{const d=await tx.get(it);if(!d.exists())throw new Error('Item not found.');const D=d.data(),cur=+D.qty||0;name=D.name;const B=JSON.parse(JSON.stringify(D.batches||{})),td=isoD(new Date());let nq=cur,mq=qty;
 if(type==='in'){nq=cur+qty;if(opt.b){const k=bkey(opt.b),o=B[k]||{b:opt.b,exp:'',qty:0};o.qty=(+o.qty||0)+qty;if(opt.exp)o.exp=opt.exp;B[k]=o;used.push(o.b)}}
 else if(type==='out'){const loose=Math.max(0,cur-bsum(B)),ok=Object.entries(B).filter(([k,o])=>+o.qty>0&&(!o.exp||o.exp>=td)).sort((a,b)=>(a[1].exp||'9999').localeCompare(b[1].exp||'9999'));const exp=Object.values(B).filter(o=>o.exp&&o.exp<td).reduce((s,o)=>s+(+o.qty||0),0);const avl=ok.reduce((s,[k,o])=>s+(+o.qty),0)+loose;
  if(qty>avl)throw new Error(`Only ${avl} can be issued${exp?` (${exp} expired)`:''}.`);let need=qty;for(const[k,o]of ok){if(!need)break;const t=Math.min(need,+o.qty);o.qty=+o.qty-t;need-=t;used.push(o.b+' ×'+t);if(!o.qty)delete B[k]}nq=cur-qty}
 else if(type==='adj'){if(opt.k&&B[opt.k]){const old=+B[opt.k].qty||0;nq=cur-old+qty;used.push(B[opt.k].b);if(qty)B[opt.k].qty=qty;else delete B[opt.k]}else{if(qty<bsum(B))throw new Error(`The batches add up to ${bsum(B)}. Adjust a batch instead.`);nq=qty}mq=nq-cur}
 else if(type==='exp'){const o=B[opt.k];if(!o)throw new Error('Batch not found.');mq=-(+o.qty||0);nq=cur+mq;used.push(o.b+' (exp '+o.exp+')');delete B[opt.k]}
 if(nq<0)throw new Error(`Only ${cur} in stock.`);tx.update(it,{qty:nq,batches:B,updated:Date.now()});tx.set(fb.doc(fb.collection(fs,HP('moves'))),{item:id,name,type,qty:mq,dept:dept||'',note:note||'',ref:ref||'',batch:used.join(', ').slice(0,200),by:authUser.uid,byName:meDoc.name||'',at:Date.now()})});
 logAct('stock',`${({in:'Received',out:'Issued',adj:'Adjusted',exp:'Wrote off expired'})[type]||type} ${name}${type==='exp'?'':' '+qty}${used.length?' ['+used.join(', ')+']':''}`);return name}
moveDo=async function(id,type){const q=+$('#mQ').value;if(!(q>=0)||(!q&&type!=='adj')){toast('Enter the quantity.');return}const opt={};if(type==='in'){opt.b=($('#mBn').value||'').trim();opt.exp=$('#mEx').value;if(opt.exp&&!opt.b){toast(L('Enter the batch number for this expiry date.'));return}if(opt.exp&&opt.exp<isoD(new Date())&&!confirmBox(L('This batch has already expired. Receive it anyway?')))return}if(type==='adj'&&$('#mB'))opt.k=$('#mB').value;
 try{const n=await stockMove(id,type,q,$('#mD')?$('#mD').value:'',$('#mN').value.trim(),'',opt);close();toast(`${n}: done.`)}catch(e){toast(e&&e.message&&!e.code?e.message:fbErr(e))}}

// ----- events
document.addEventListener('change',e=>{const t=e.target;if(!t)return;
 if(t.id==='erFil'){CL.erF=t.value;render()}if(t.id==='bedW'){CL.bedW=t.value;render()}
 if(t.id==='otDate'){CL.otDate=t.value;CL.otOk=0;MOD.key='';render()}
 if(t.dataset&&t.dataset.otchk){const c=t.closest('[data-ot]'),o=CL.ot[c.dataset.ot];if(!o)return;const chk={...(o.chk||{}),[t.dataset.otchk]:t.checked?Date.now():0};otSet(o._id,{chk},`${CHK.find(x=>x[0]===t.dataset.otchk)[1]} ${t.checked?'done':'undone'}`)}});
document.addEventListener('click',async e=>{const t=e.target.closest('button');if(!t||screen!=='app')return;
 const go=async f=>{t.disabled=true;try{await f()}finally{t.disabled=false}};
 if(t.id==='erNew'){erModal();return}if(t.id==='erOk'){go(()=>erSave(t.dataset.id));return}if(t.id==='erXOk'){go(()=>erClose(t.dataset.id));return}
 if(t.id==='erDel'){if(confirmBox(L('Delete this ER case?'))){try{await fb.deleteDoc(fb.doc(fs,HP('er'),t.dataset.id));logAct('er','ER case deleted');close()}catch(er){toast(fbErr(er))}}return}
 const ec=t.closest('[data-er]');if(ec){const id=ec.dataset.er;if(t.dataset.erst)go(()=>erStatus(id,t.dataset.erst));else if(t.dataset.erclose!==undefined)erCloseModal(id);else if(t.dataset.eredit!==undefined)erModal(id);return}
 if(t.id==='bedNew'){bedAddModal();return}if(t.id==='bwOk'){go(bedAdd);return}
 if(t.dataset.bed){bedModal(t.dataset.bed);return}
 if(t.dataset.bact){const bx=t.closest('.box');if(bx&&bx.dataset.bed)go(()=>bedAct(bx.dataset.bed,t.dataset.bact));return}
 if(t.id==='bMvOk'){go(()=>bedMove(t.dataset.id));return}if(t.id==='beOk'){go(()=>bedEdit(t.dataset.id,false));return}if(t.id==='beDel'){go(()=>bedEdit(t.dataset.id,true));return}
 if(t.id==='otNew'){otModal();return}if(t.id==='otmOk'){go(()=>otSave(t.dataset.id));return}if(t.id==='otRoomsBtn'){otRoomsModal();return}if(t.id==='orOk'){go(otRoomsSave);return}
 if(t.id==='otmDel'){if(confirmBox(L('Delete this booking?'))){try{await fb.deleteDoc(fb.doc(fs,HP('ot'),t.dataset.id));logAct('ot','Theatre booking deleted');close()}catch(er){toast(fbErr(er))}}return}
 const oc=t.closest('[data-ot]');if(oc){const id=oc.dataset.ot,o=CL.ot[id];if(t.dataset.otst){const st=t.dataset.otst;if(st==='cancel'&&!confirmBox(L('Cancel this booking?')))return;go(()=>otSet(id,{st,...(st==='in'?{started:Date.now()}:st==='done'?{ended:Date.now()}:{})},OT_ST[st][0]))}else if(t.dataset.otedit!==undefined)otModal(id);return}
 if(t.dataset.exwo){const[id,k]=t.dataset.exwo.split('|'),i=ERP.items[id],o=i&&i.batches&&i.batches[k];if(!o||!confirmBox(`${L('Write off')} ${o.qty} ${i.unit||''} ${i.name} (${o.b})?`))return;go(async()=>{try{await stockMove(id,'exp',0,'','Expired batch written off','',{k});toast(L('Written off'))}catch(er){toast(er&&er.message&&!er.code?er.message:fbErr(er))}});return}
});
Object.assign(AR,{'ER board':'لوحة الطوارئ','Beds':'الأسرّة','Operating theatre':'غرفة العمليات','My work':'عملي','Department':'القسم','Operations':'العمليات التشغيلية','Insights':'التحليلات','Administration':'الإدارة','Nurse':'ممرض/ة','Supplies':'المستلزمات','New patient':'مريض جديد','New ER patient':'مريض طوارئ جديد','Edit patient':'تعديل المريض','Resuscitation':'إنعاش','Emergent':'طارئ','Urgent':'عاجل','Less urgent':'أقل عجلة','Non-urgent':'غير عاجل','Closed today':'أُغلقت اليوم','Waiting':'انتظار','In treatment':'قيد العلاج','Observation':'ملاحظة','Start treatment':'بدء العلاج','Back to treatment':'العودة للعلاج','Close case':'إغلاق الحالة','Over target wait':'تجاوز وقت الانتظار','Initials or file no.':'الأحرف الأولى أو رقم الملف','Triage level':'مستوى الفرز','Main complaint':'الشكوى الرئيسية','Arrived by':'طريقة الوصول','Walk-in':'حضور مباشر','Ambulance':'إسعاف','Referral':'تحويل','Bay':'سرير الطوارئ','Outcome':'النتيجة','Discharged home':'خروج للمنزل','Admitted':'تنويم','To operating theatre':'إلى العمليات','Transferred':'تحويل لمستشفى آخر','Left without being seen':'غادر قبل الكشف','Deceased':'وفاة','Time in ER':'المدة في الطوارئ','All active':'كل الحالات النشطة','No active patients.':'لا توجد حالات نشطة.','Use initials or file number only. Do not type patient names.':'استخدم الأحرف الأولى أو رقم الملف فقط. لا تكتب اسم المريض.','Occupancy':'الإشغال','Available':'متاح','Occupied':'مشغول','Cleaning':'تنظيف','Maintenance':'صيانة','Reserved':'محجوز','All wards':'كل الأجنحة','Ward':'الجناح','Bed type':'نوع السرير','Add beds':'إضافة أسرّة','Admit patient':'تنويم مريض','Reserve':'حجز','Cancel reservation':'إلغاء الحجز','Discharge':'خروج','Clean, ready':'نظيف وجاهز','Back in service':'عاد للخدمة','Move to bed…':'نقل إلى سرير…','Move':'نقل','Edit bed':'تعديل السرير','Delete bed':'حذف السرير','Booking':'حجز','Rooms':'الغرف','Room':'الغرفة','Procedure':'الإجراء','Surgeon':'الجرّاح','Anaesthetist':'طبيب التخدير','Sign in':'تسجيل الدخول للعملية','Time out':'الوقفة الجراحية','Sign out':'الخروج من العملية','Start':'بدء','Finish':'إنهاء','Free all day':'متاحة طوال اليوم','In surgery':'في العملية','Expiry':'انتهاء الصلاحية','Expiry date':'تاريخ الانتهاء','Batch':'التشغيلة','Batch / lot no.':'رقم التشغيلة','Expired':'منتهي','Write off':'إتلاف','Also works at':'يعمل أيضاً في'});

function hrDeptFix(){if(hrDeptFix.done||role!=='admin')return;hrDeptFix.done=1;for(const sid in ERP.hr){const st=S.staff.find(x=>x.id===sid);const dp=(st&&st.dept)||'';if((ERP.hr[sid].dept||'')!==dp)fb.updateDoc(fb.doc(fs,HP('hrrec'),sid),{dept:dp}).catch(e=>console.warn('hrdept',e))}}

