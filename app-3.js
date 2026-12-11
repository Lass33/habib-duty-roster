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
const NAV_G={comp:'Insights',risk:'Insights',audit:'Insights',claims:'Administration',codes:'Department',hk:'Operations',trans:'Operations',diet:'Operations',waste:'Operations',linen:'Operations',mrf:'Operations',vis:'Operations',badges:'Administration',svc:'Administration',dfee:'Administration',payroll:'Administration',myslip:'My work',ann:'My work',ho:'Department',train:'My work',deskq:'Department',fair:'Insights',expiry:'Insights',clients:'Administration',errs:'Administration',fin:'Insights',pol:'My work',inc:'Department',equip:'Operations',kpi:'Insights',pfbv:'Insights',swaps:'My work',att:'Department',otpay:'Insights',clockq:'Administration',mreport:'Insights',backup:'Administration',group:'Insights',cssd:'Operations',msgs:'Department',mypt:'My work',home:'My work',roster:'My work',today:'My work',avail:'My work',leave:'My work',jobs:'Department',booking:'Department',patients:'Department',reports:'Department',er:'Department',beds:'Department',ot:'Department',stock:'Operations',buy:'Operations',stats:'Insights'};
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
const dur=m=>m<60?m+' min':m<2880?Math.floor(m/60)+' h '+String(m%60).padStart(2,'0')+' min':Math.floor(m/1440)+' d '+Math.floor(m%1440/60)+' h';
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

// ---------- v22: users grouped by role, roles & permissions per role
const ROLE_ORDER=['admin','head','employee','nurse','reception','hr','store','pharm','maint','quality','fin','support','viewer'];
const rKey=u=>u.crole&&cRole(u.crole)?'c_'+u.crole:(u.role||'viewer');
const rLabel=k=>k.startsWith('c_')?((cRole(k.slice(2))||{}).name||k):((BASE_ROLES.find(b=>b[0]===k)||[])[1]||roleName(k));
let uRoleF='';
function groupUsersDOM(){const list=$('#ov .uplist');if(!list)return;const items=[...list.querySelectorAll('.upi')];if(!items.length)return;
 const keyOf=el=>{const b=el.querySelector('[data-usel]');const u=b&&usersList[b.dataset.usel];return u?rKey(u):'viewer'};
 const ord=k=>{const i=ROLE_ORDER.indexOf(k);return i<0?50:i};const groups={};items.forEach(el=>{const k=keyOf(el);el.dataset.r=k;(groups[k]=groups[k]||[]).push(el)});
 const keys=Object.keys(groups).sort((a,b)=>ord(a)-ord(b)||a.localeCompare(b));list.innerHTML='';
 for(const k of keys){const h=document.createElement('div');h.className='uph';h.dataset.urh=k;h.innerHTML=`${esc(L(rLabel(k)))} <span>${groups[k].length}</span>`;list.appendChild(h);groups[k].forEach(el=>list.appendChild(el))}
 const ch=document.createElement('div');ch.className='uchips';ch.innerHTML=[['',L('All')+' '+items.length],...keys.map(k=>[k,L(rLabel(k))+' '+groups[k].length])].map(([k,l])=>`<button type="button" class="uchip ${uRoleF===k?'on':''}" data-urole="${esc(k)}">${esc(l)}</button>`).join('');list.parentNode.insertBefore(ch,list);uFilter()}
function uFilter(){document.querySelectorAll('#ov .upi').forEach(el=>{const q=($('#uSearch')||{}).value||'';el.hidden=(uRoleF&&el.dataset.r!==uRoleF)||(q&&!(el.dataset.q||'').includes(q.toLowerCase()))});document.querySelectorAll('#ov .uph').forEach(h=>{h.hidden=!document.querySelector(`#ov .upi[data-r="${h.dataset.urh}"]:not([hidden])`)})}
const _usersModal=usersModal;usersModal=function(){_usersModal.apply(this,arguments);groupUsersDOM()};
document.addEventListener('input',e=>{if(e.target&&e.target.id==='uSearch')setTimeout(uFilter,0)});

const PERM_LAYERS=[['My work',['today','avail']],['Department',['leave','jobs','booking','er','beds','ot']],['Operations',['hr']]];
const ALWAYS={head:['Dashboard','Roster','My file','Supply requests','Purchase requests'],employee:['Dashboard','Roster','My file','Leave','Jobs','Patients','Reports'],nurse:['Dashboard','Roster','Jobs','Supplies'],reception:['Dashboard','Roster','Front desk'],hr:['Dashboard','Roster','Staff records','Applicants'],store:['Dashboard','Roster','Inventory','Purchasing','Suppliers'],maint:['Dashboard','Roster','Inventory','Purchasing'],viewer:['Roster']};
let permSel='head';
function permUI(){const cols=rolesCols();if(!cols.some(c=>c[0]===permSel))permSel=cols[0][0];
 return `<div class="uchips">${cols.map(([k,l])=>`<button type="button" class="uchip ${k===permSel?'on':''}" data-prole="${esc(k)}">${esc(L(l))}</button>`).join('')}</div>
 ${cols.map(([k,l,c])=>{const on=PERMS.filter(([pk])=>perm(k,pk)).length,base=c?c.base:k;return `<div class="ppane" data-ppane="${esc(k)}" ${k===permSel?'':'hidden'}>
  <div class="pph"><b>${esc(L(l))}</b><span class="mut">${c?esc(L('Based on'))+': '+esc(L(roleName(c.base)))+' · ':''}<span data-pcnt>${on}</span> ${esc(L('of'))} ${PERMS.length} ${esc(L('on'))}</span>${c?`<button type="button" class="link danger" data-rdel="${esc(c.id)}">${esc(L('Remove'))}</button>`:''}</div>
  ${(ALWAYS[base]||[]).length?`<p class="hint" style="margin:4px 0 8px">${esc(L('Always included'))}: ${(ALWAYS[base]||[]).map(x=>esc(L(x))).join(' · ')}</p>`:''}
  ${PERM_LAYERS.map(([g,keys])=>`<div class="sgrp" style="padding-left:0">${esc(L(g))}</div>${keys.map(pk=>{const p=PERMS.find(x=>x[0]===pk);return p?`<label class="prow"><span>${esc(L(p[1]))}</span><input type="checkbox" class="tgl" data-perm="${esc(k)}.${pk}" ${perm(k,pk)?'checked':''} aria-label="${esc(l+': '+p[1])}"></label>`:''}).join('')}`).join('')}</div>`}).join('')}`}
document.addEventListener('click',e=>{const t=e.target.closest('[data-urole],[data-prole]');if(!t)return;
 if(t.dataset.urole!==undefined){uRoleF=t.dataset.urole;document.querySelectorAll('#ov [data-urole]').forEach(b=>b.classList.toggle('on',b===t));uFilter();return}
 permSel=t.dataset.prole;document.querySelectorAll('#ov [data-prole]').forEach(b=>b.classList.toggle('on',b===t));document.querySelectorAll('#ov [data-ppane]').forEach(p=>p.hidden=p.dataset.ppane!==permSel)});
document.addEventListener('change',e=>{const t=e.target;if(t&&t.dataset&&t.dataset.perm){const p=t.closest('.ppane');if(p)p.querySelector('[data-pcnt]').textContent=p.querySelectorAll('[data-perm]:checked').length}});
Object.assign(AR,{'Always included':'مشمول دائماً','of':'من','on':'مفعّل','All':'الكل'});
// person pane: sections and "can open" list that follows the role
const PERM_PAGE={today:'Today',avail:'Availability',leave:'Approve leave',jobs:'Manage jobs',booking:'Appointments',er:'ER board',beds:'Beds',ot:'Operating theatre',hr:'Department staff records'};
function accessFor(k){if(k==='admin')return [L('Everything in this hospital')];const base=k.startsWith('c_')?((cRole(k.slice(2))||{}).base||'viewer'):k;return [...new Set([...(ALWAYS[base]||[]),...PERMS.filter(([pk])=>perm(k,pk)).map(([pk])=>PERM_PAGE[pk]||pk)])].map(x=>L(x))}
function accessHTML(k){return `<div class="usec">${esc(L('Can open'))} <span class="mut">· ${esc(L(rLabel(k)))}</span></div><div class="achips">${accessFor(k).map(x=>`<span class="achip">${esc(x)}</span>`).join('')}</div><p class="hint" style="margin:6px 0 0">${esc(L('Change what a role can open in Hospital setup → Roles & permissions.'))}</p>`}
function decoratePeople(){document.querySelectorAll('#ov .upd').forEach(p=>{if(p.dataset.dec)return;p.dataset.dec=1;const row=p.querySelector('.urow');const u=usersList[row.dataset.uid]||{};
 const f=p.querySelector('.ufields');if(f){f.insertAdjacentHTML('beforebegin',`<div class="usec">${esc(L('Role and department'))}</div>`);f.insertAdjacentHTML('afterend',`<div class="uacc">${accessHTML(rKey(u))}</div>`)}
 const ed=p.querySelector('.ued');if(ed)ed.insertAdjacentHTML('beforebegin',`<div class="usec">${esc(L('Roster editing'))}</div>`);
 const ac=p.querySelector('.uact');if(ac)ac.insertAdjacentHTML('beforebegin',`<div class="usec">${esc(L('Account'))}</div>`)})}
const _gU=groupUsersDOM;groupUsersDOM=function(){_gU();decoratePeople()};
document.addEventListener('change',e=>{const t=e.target;if(t&&t.dataset&&t.dataset.u==='role'){const p=t.closest('.upd'),a=p&&p.querySelector('.uacc');if(a)a.innerHTML=accessHTML(t.value)}});
Object.assign(AR,{'Can open':'يمكنه فتح','Role and department':'الدور والقسم','Roster editing':'تعديل الجدول','Account':'الحساب','Everything in this hospital':'كل شيء في هذا المستشفى','Change what a role can open in Hospital setup → Roles & permissions.':'غيّر ما يفتحه كل دور من إعداد المستشفى ← الأدوار والصلاحيات.','Approve leave':'اعتماد الإجازات','Manage jobs':'إدارة الوظائف','Appointments':'المواعيد','Department staff records':'سجلات موظفي القسم','Doctor':'طبيب'});


// ---------- v23: clean dashboard look, search, page subtitles, staffing chart
Object.assign(IC,{search:'<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>'});
const PAGE_SUB={risk:'Likelihood and impact, treatment plans and review dates',audit:'Audit plan, findings and corrective actions',claims:'Track insurance claims, approvals, rejections and payments',comp:'Standards and regulations, what the system covers and what is left',codes:'Call a code and log the response',hk:'Cleaning rounds and bed turnaround',trans:'Porter and ambulance requests',diet:'Meal type per bed and the kitchen list',waste:'Bags, weights and contractor pickups',linen:'Clean and dirty linen per ward',mrf:'Where each paper file is',vis:'Visitor passes and who is inside',badges:'Print badges with a QR check',svc:'Services, packages and VAT',dfee:"Each doctor's share of payments, approved monthly",payroll:'Monthly salaries, GOSI and bank file',myslip:'Payslips',ann:'Notices from management',ho:'SBAR handover between shifts, initials only',train:'CME hours, licences and life-support courses',deskq:'Patients scan this at reception to check in',fair:'Nights, weekends and holidays per doctor',expiry:'Licences, policies, equipment service and stock in one place',clients:'Client hospitals, plans and trial requests',errs:'Problems users met on the site',fin:'Receipts, VAT and insurer receivable for any period',pol:'Read and sign the current versions',inc:'Report, investigate and close safety events',equip:'Report and fix breakdowns, plan servicing',kpi:'Live numbers against your targets',pfbv:'Ratings and comments after visits',swaps:'Offer a shift, colleagues take it, the manager approves',att:'Clock in and out by QR code, compared with the roster',otpay:'Hours over the contract, times the rate, for payroll',clockq:'Show at the department entrance',mreport:'One-page summary for management, ready to print or save as PDF',backup:'Download a full copy of this hospital and put it back if something goes wrong',group:'Every branch side by side',cssd:'Instrument sets, autoclave cycles and expiry',msgs:'Questions from patients, with replies',mypt:'Your upcoming visits and admitted patients',home:'Your day at a glance',roster:'Plan and publish the monthly duty roster',today:'Who is working today and tomorrow',avail:'Part-time availability and approvals',leave:'Leave requests and balances',jobs:'Open positions and applicants',booking:'Appointments, check-in and queue',patients:'Patients seen by doctors',reports:'Medical reports',stats:'Staffing, bookings and trends',hr:'Contracts, licences and attendance',stock:'Stock levels, batches and expiry',buy:'Purchase requests, orders and suppliers',er:'Live emergency department board',beds:'Ward and bed status',ot:'Theatre bookings by room'};
Object.assign(AR,{'Search anything':'ابحث عن أي شيء','Pages':'الصفحات','People':'الأشخاص','Staffing this month':'التغطية هذا الشهر','Doctors on duty each day':'عدد الأطباء المناوبين كل يوم','Today':'اليوم','Past':'مضت','Coming':'قادمة','No results':'لا توجد نتائج'});
for(const k in PAGE_SUB)if(!AR[PAGE_SUB[k]])AR[PAGE_SUB[k]]=AR[PAGE_SUB[k]]||PAGE_SUB[k];
const searchBox=()=>navList().length?`<div class="tsearch" role="search"><span class="tsi">${ic('search')}</span><input id="gSearch" type="search" autocomplete="off" placeholder="${esc(L('Search anything'))}" aria-label="${esc(L('Search anything'))}"><kbd class="hidem">Ctrl K</kbd><div class="tsr" id="gRes" hidden></div></div>`:'';
const _topHTML=topHTML;topHTML=function(){const h=_topHTML();const i=h.indexOf('</h2>');return i<0?h:h.slice(0,i+5)+searchBox()+h.slice(i+5)};
function gResults(q){q=q.trim().toLowerCase();if(!q)return [];const out=[];
 for(const[k,i,l]of navList()){const t=k==='roster'?T('tab_roster'):L(l);if(t.toLowerCase().includes(q)||l.toLowerCase().includes(q))out.push({g:'Pages',t,v:k,i})}
 const adm=isAdmin()?[['usersBtn','Users'],['setupBtn','Hospital setup'],['setBtn','Settings'],['logBtn','Activity log']]:[];for(const[id,l]of adm)if(L(l).toLowerCase().includes(q)||l.toLowerCase().includes(q))out.push({g:'Pages',t:L(l),btn:id,i:'gear'});
 for(const s of S.staff)if(s.name.toLowerCase().includes(q))out.push({g:'People',t:s.name,sid:s.id,i:'user',sub:deptName(s.dept)});
 return out.slice(0,9)}
function gShow(){const inp=$('#gSearch'),box=$('#gRes');if(!inp||!box)return;const R=gResults(inp.value);if(!inp.value.trim()){box.hidden=true;return}
 box.hidden=false;box.innerHTML=R.length?['Pages','People'].map(g=>{const r=R.filter(x=>x.g===g);return r.length?`<div class="tsg">${esc(L(g))}</div>`+r.map(x=>`<button type="button" class="tsx" data-gv="${esc(x.v||'')}" data-gb="${esc(x.btn||'')}" data-gs="${esc(x.sid||'')}">${ic(x.i)}<span>${esc(x.t)}${x.sub?` <small class="mut">${esc(x.sub)}</small>`:''}</span></button>`).join(''):''}).join(''):`<p class="hint" style="padding:10px">${esc(L('No results'))}</p>`}
function gGo(b){const v=b.dataset.gv,id=b.dataset.gb,sid=b.dataset.gs;$('#gRes').hidden=true;$('#gSearch').value='';
 if(v){const n=document.querySelector(`.side [data-view="${v}"]`);if(n)n.click();else{view=v;render()}return}
 if(id){const n=document.getElementById(id);if(n)n.click();return}
 if(sid){if((role==='admin'||role==='hr')&&navList().some(x=>x[0]==='hr')){ERP.hrSel=sid;const n=document.querySelector('.side [data-view="hr"]');if(n)n.click()}else{const n=document.querySelector('.side [data-view="roster"]');if(n)n.click();setTimeout(()=>{const r=document.querySelector(`[data-sid="${sid}"],[data-staff="${sid}"]`);if(r)r.scrollIntoView({block:'center'})},300)}}}
document.addEventListener('input',e=>{if(e.target&&e.target.id==='gSearch')gShow()});
document.addEventListener('keydown',e=>{if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'){const i=$('#gSearch');if(i){e.preventDefault();i.focus()}}
 if(e.target&&e.target.id==='gSearch'){const bs=[...document.querySelectorAll('#gRes .tsx')];if(e.key==='Enter'&&bs[0]){e.preventDefault();gGo(bs[0])}if(e.key==='Escape'){e.target.value='';gShow()}}});
document.addEventListener('click',e=>{const b=e.target.closest('.tsx');if(b){gGo(b);return}if(!e.target.closest('.tsearch')){const r=$('#gRes');if(r)r.hidden=true}});

function staffChart(){const [y,m]=S.cur.split('-').map(Number),n=new Date(y,m,0).getDate(),td=isoD(new Date());const D=[];
 for(let d=1;d<=n;d++){const ds=`${S.cur}-${String(d).padStart(2,'0')}`,by=dutyFor(ds);D.push({ds,d,c:Object.values(by).filter(g=>WORK_CATS(g.code)).reduce((s,g)=>s+g.list.length,0)})}
 const mx=Math.max(1,...D.map(x=>x.c)),top=Math.max(4,Math.ceil(mx/2)*2);const ticks=[top,top/2,0];
 return `<section class="band"><div class="hcard chartc"><div class="chh"><div><h3>${esc(L('Staffing this month'))}</h3><p class="hint" style="margin:2px 0 0">${esc(L('Doctors on duty each day'))} · ${esc(mName())}</p></div><div class="lgd"><span><i class="lgt"></i>${esc(L('Today'))}</span><span><i class="lgp"></i>${esc(L('Past'))}</span><span><i class="lgo"></i>${esc(L('Coming'))}</span></div></div>
 <div class="chart"><div class="chy">${ticks.map(t=>`<span>${t}</span>`).join('')}</div><div class="chb">${D.map(x=>`<div class="chc" title="${esc(fmtDate(x.ds))}: ${x.c}"><i class="${x.ds===td?'now':x.ds<td?'past':''}" style="height:${Math.round(x.c/top*100)}%"></i><small>${x.d%5===1||x.ds===td?x.d:''}</small></div>`).join('')}</div></div></div></section>`}
const _render=render;render=function(){_render.apply(this,arguments);try{if(screen!=='app')return;const h=document.querySelector('.modp .modh h2');if(h&&!h.nextElementSibling?.classList?.contains('psub')&&PAGE_SUB[view]){h.insertAdjacentHTML('afterend',`<p class="psub">${esc(L(PAGE_SUB[view]))}</p>`);const w=document.createElement('div');w.className='ptw';h.parentNode.insertBefore(w,h);w.appendChild(h);w.appendChild(w.nextElementSibling)}
 if(view==='home'&&(role==='admin'||role==='head')&&!$('.chartc')){const g=document.querySelector('.mainc .kgrid');const sec=g&&g.closest('section');if(sec)sec.insertAdjacentHTML('afterend',staffChart())}}catch(e){console.warn('v23',e)}};


// ---------- v24: sign-in page, staff data table with saved views
Object.assign(IC,{lock:'<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',eye:'<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',filter:'<path d="M3 5h18M6 12h12M10 19h4"/>',cols:'<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M9 4v16M15 4v16"/>',sort:'<path d="m8 9 4-4 4 4M8 15l4 4 4-4"/>',plus:'<path d="M12 5v14M5 12h14"/>',idc:'<rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="9" cy="11" r="2"/><path d="M14 10h4M14 14h4M6 16c.5-1.5 1.7-2 3-2s2.5.5 3 2"/>'});
Object.assign(AR,{'Welcome back!':'مرحباً بعودتك!','Sign in to see your roster, requests and team.':'سجّل الدخول لرؤية جدولك وطلباتك وفريقك.','Your roster, under control.':'جدولك تحت السيطرة.','Shifts, leave, part-time availability and approvals in one place.':'المناوبات والإجازات وتوفر الدوام الجزئي والموافقات في مكان واحد.','New here?':'جديد هنا؟','Show password':'إظهار كلمة المرور','All staff':'كل الموظفين','Part-timers':'الدوام الجزئي','Full-time':'دوام كامل','Part-time':'دوام جزئي','Expiring licences':'رخص قاربت على الانتهاء','New view':'عرض جديد','Filters':'التصفية','Columns':'الأعمدة','Not grouped':'بدون تجميع','Group by department':'تجميع حسب القسم','Group by type':'تجميع حسب نوع الدوام','Name':'الاسم','Type':'النوع','Contract':'العقد','SCFHS licence':'رخصة الهيئة','Shifts':'المناوبات','Hours':'الساعات','Overtime':'ساعات إضافية','selected':'محدد','Clear':'مسح','Expired':'منتهية','Within 60 days':'خلال 60 يوماً','Licence status':'حالة الرخصة','Save view':'حفظ العرض','View name':'اسم العرض','Open profile':'فتح الملف','Leave days':'أيام الإجازة'});

// ----- sign-in
function loginPage(){return `<main class="lgn2"><div class="lg2card">
 <div class="lg2brand"><img src="${logo()}" alt=""><b>${T('title')}</b></div>
 <h1>${esc(L('Welcome back!'))}</h1><p class="lg2sub">${esc(L('Sign in to see your roster, requests and team.'))}</p>
 <form id="loginF" class="gf"><label class="ifl2"><span class="sr-only">Employee ID, email or mobile</span>${ic('idc')}<input id="gId" autocomplete="username" inputmode="text" required placeholder="${esc(L('Employee ID, email or mobile'))}"></label>
 <label class="ifl2"><span class="sr-only">Password</span>${ic('lock')}<input id="gPw" type="password" autocomplete="current-password" required placeholder="${esc(L('Password'))}"><button type="button" class="eyeb" id="pwEye" aria-label="${esc(L('Show password'))}">${ic('eye')}</button></label>
 <p class="gerr" id="gErr" role="alert">${esc(gateMsg)}</p><button class="pri lg2btn" id="gGo">Sign in</button></form>
 <button type="button" class="link lg2fg" id="fgPw">${esc(L('Forgot your password?'))}</button><p class="hint lg2fgm" id="fgMsg" hidden>${esc(L('Ask the admin to reset it to your employee ID.'))}</p>
 <div class="lg2foot"><p>${esc(L('Not registered yet?'))} <button type="button" class="link" id="toSignup">${esc(L('Apply for part-time work'))}</button></p><p>${esc(L('Patient?'))} <button type="button" class="link" id="toBook">${esc(L('Book a doctor visit'))}</button></p>
 <div class="lg2tiny"><button class="link" id="toSetup">Setting up a new roster?</button>${langBtn()}<span class="ver">${APPV}</span></div></div></div></main><div id="meBar"></div>`}
document.addEventListener('click',e=>{if(e.target.closest('#fgPw')){const m=$('#fgMsg');if(m)m.hidden=!m.hidden}});
Object.assign(AR,{'Choose a shift…':'اختر مناوبة…','Forgot your password?':'نسيت كلمة المرور؟','Ask the admin to reset it to your employee ID.':'اطلب من المسؤول إعادة تعيينها إلى رقمك الوظيفي.','Not registered yet?':'لست مسجلاً بعد؟','Patient?':'مريض؟','Apply for part-time work':'قدّم على عمل بدوام جزئي','Book a doctor visit':'احجز موعداً مع طبيب'});
document.addEventListener('click',e=>{const b=e.target.closest('#pwEye');if(!b)return;const i=$('#gPw');i.type=i.type==='password'?'text':'password';b.classList.toggle('on',i.type==='text')});

// ----- staff data table
const TCOLS=[['name','Name'],['dept','Department'],['type','Type'],['con','Contract'],['lic','SCFHS licence'],['bls','BLS'],['acls','ACLS'],['shifts','Shifts'],['hrs','Hours'],['ot','Overtime'],['lv','Leave days']];
const TDEF=['name','dept','type','con','lic','bls','shifts','hrs','ot'];
const BUILT=[['all','All staff',{}],['pt','Part-timers',{type:'pt'}],['ft','Full-time',{type:'ft'}],['exp','Expiring licences',{exp:'soon'}]];
let myViews=[];try{myViews=JSON.parse(localStorage.getItem('hmg_views')||'[]')}catch(e){}
const saveViews=()=>{try{localStorage.setItem('hmg_views',JSON.stringify(myViews))}catch(e){}};
ERP.tv={view:'all',f:{},cols:[...TDEF],sort:['name',1],grp:'',sel:new Set(),showF:false,showC:false,q:''};
function tvRows(){const hd=role==='head'&&can('hr');const base=hd?S.staff.filter(s=>(myDept()&&s.dept===myDept())||s.id===myStaff):S.staff;const f=ERP.tv.f,q=(ERP.tv.q||'').toLowerCase();
 return base.map(s=>{const r=ERP.hr[s.id]||{},a=attend(s.id,S.cur),ex=['licExp','blsExp','aclsExp'].map(k=>daysTo(r[k])).filter(x=>x!=null);return{s,id:s.id,name:s.name,title:s.title||'',dept:deptName(s.dept),type:s.pt?'Part-time':'Full-time',con:r.conType||'',lic:r.licExp||'',bls:r.blsExp||'',acls:r.aclsExp||'',shifts:a.shifts||0,hrs:a.hrs||0,ot:a.base?a.ot:0,lv:a.lv||0,minExp:ex.length?Math.min(...ex):null}})
  .filter(x=>(!f.dept||x.s.dept===f.dept)&&(!f.type||(f.type==='pt')===!!x.s.pt)&&(!f.exp||(x.minExp!=null&&(f.exp==='gone'?x.minExp<0:x.minExp<=60)))&&(!q||(x.name+' '+x.title+' '+x.dept).toLowerCase().includes(q)))
  .sort((a,b)=>{const[k,d]=ERP.tv.sort;const va=a[k],vb=b[k];return (typeof va==='number'?va-vb:String(va||'~').localeCompare(String(vb||'~')))*d})}
const avIni=n=>String(n||'?').replace(/^dr\.?\s*/i,'').split(/\s+/).map(w=>w[0]||'').join('').slice(0,2).toUpperCase();
const avHue=n=>{let h=0;for(const c of String(n))h=(h*31+c.charCodeAt(0))%360;return h};
function expCell(d){if(!d)return '<span class="mut">—</span>';const n=daysTo(d);return `<span class="${n<0?'warnt':''}">${esc(fmtDate(d))}</span>${n<0?` <span class="xbad">${esc(L('Expired'))}</span>`:n<=60?` <small class="warnt">${n} d</small>`:''}`}
function tvCell(k,x){switch(k){case'name':return `<span class="tvn"><span class="tva" style="--h:${avHue(x.name)}">${esc(avIni(x.name))}</span><span><b>${esc(x.name)}</b>${x.title?`<small>${esc(x.title)}</small>`:''}</span></span>`;
 case'type':return x.type==='Part-time'?pill('ap-pending','Part-time'):esc(L('Full-time'));case'lic':case'bls':case'acls':return expCell(x[k]);case'ot':return x.ot>0?`<b class="warnt">+${x.ot}</b>`:x.ot<0?`<span class="mut">${x.ot}</span>`:'0';default:return esc(String(x[k]??''))}}
function staffTableHTML(){const tv=ERP.tv,R=tvRows(),cols=TCOLS.filter(c=>tv.cols.includes(c[0])),mgr=role==='admin'||role==='hr';const allSel=R.length&&R.every(x=>tv.sel.has(x.id));
 const tabs=`<div class="tvtabs" role="tablist">${BUILT.map(([id,l])=>`<button type="button" role="tab" class="tvt ${tv.view===id?'on':''}" data-tvv="${id}">${ic('lock')}${esc(L(l))}</button>`).join('')}${myViews.map(v=>`<button type="button" role="tab" class="tvt ${tv.view===v.id?'on':''}" data-tvv="${esc(v.id)}">${esc(v.name)}<span class="tvx" data-tvdel="${esc(v.id)}" aria-label="${esc(L('Remove'))}">×</span></button>`).join('')}<button type="button" class="tvt tvnew" id="tvNew">${ic('plus')}${esc(L('New view'))}</button></div>`;
 const grp=tv.grp==='dept'?x=>x.dept||'—':tv.grp==='type'?x=>L(x.type):null;let body='';
 const row=x=>`<tr data-tvr="${esc(x.id)}" class="${tv.sel.has(x.id)?'sel':''}"><td class="tvc"><input type="checkbox" data-tvs="${esc(x.id)}" ${tv.sel.has(x.id)?'checked':''} aria-label="${esc(x.name)}"></td>${cols.map(([k])=>`<td>${tvCell(k,x)}</td>`).join('')}</tr>`;
 if(grp){const G={};R.forEach(x=>(G[grp(x)]=G[grp(x)]||[]).push(x));body=Object.keys(G).sort().map(g=>`<tr class="tvg"><td colspan="${cols.length+1}">${esc(g)} <span class="mut">${G[g].length}</span></td></tr>`+G[g].map(row).join('')).join('')}else body=R.map(row).join('');
 const deps=S.depts||[];
 return pageWrap('Staff records',`<button id="tvSave">${esc(L('Save view'))}</button>${mgr?`<button id="hrCsv">${ic('dl')}${esc(L('Overtime'))} CSV</button>`:''}`,
 `${tabs}<div class="tvbar"><button type="button" class="tvdark ${tv.showF?'on':''}" id="tvF">${ic('filter')}${esc(L('Filters'))}${Object.values(tv.f).filter(Boolean).length?` <span class="tvb">${Object.values(tv.f).filter(Boolean).length}</span>`:''}</button>
  <select id="tvG" aria-label="Group"><option value="">${esc(L('Not grouped'))}</option><option value="dept" ${tv.grp==='dept'?'selected':''}>${esc(L('Group by department'))}</option><option value="type" ${tv.grp==='type'?'selected':''}>${esc(L('Group by type'))}</option></select>
  <input type="search" id="tvQ" placeholder="${esc(L('Search staff'))}" value="${esc(tv.q)}"><span class="grow"></span>
  <div class="tvcolw"><button type="button" id="tvC">${ic('cols')}${esc(L('Columns'))}</button>${tv.showC?`<div class="tvpop">${TCOLS.map(([k,l])=>`<label><input type="checkbox" data-tvcol="${k}" ${tv.cols.includes(k)?'checked':''} ${k==='name'?'disabled':''}>${esc(L(l))}</label>`).join('')}</div>`:''}</div></div>
 ${tv.showF?`<div class="tvfil"><label>${esc(L('Department'))}<select data-tvf="dept"><option value="">${esc(L('All'))}</option>${deps.map(d=>`<option value="${esc(d.id)}" ${tv.f.dept===d.id?'selected':''}>${esc(d.name)}</option>`).join('')}</select></label><label>${esc(L('Type'))}<select data-tvf="type"><option value="">${esc(L('All'))}</option><option value="ft" ${tv.f.type==='ft'?'selected':''}>${esc(L('Full-time'))}</option><option value="pt" ${tv.f.type==='pt'?'selected':''}>${esc(L('Part-time'))}</option></select></label><label>${esc(L('Licence status'))}<select data-tvf="exp"><option value="">${esc(L('All'))}</option><option value="soon" ${tv.f.exp==='soon'?'selected':''}>${esc(L('Within 60 days'))}</option><option value="gone" ${tv.f.exp==='gone'?'selected':''}>${esc(L('Expired'))}</option></select></label><button type="button" class="link" id="tvClr">${esc(L('Clear'))}</button></div>`:''}
 ${tv.sel.size?`<div class="tvselbar"><b>${tv.sel.size}</b> ${esc(L('selected'))}<button type="button" id="tvExp">${ic('dl')}CSV</button><button type="button" class="link" id="tvNone">${esc(L('Clear'))}</button></div>`:''}
 <div class="tvwrap"><table class="tvtab"><thead><tr><th class="tvc"><input type="checkbox" id="tvAll" ${allSel?'checked':''} aria-label="${esc(L('All'))}"></th>${cols.map(([k,l])=>`<th><button type="button" class="tvh ${tv.sort[0]===k?'on':''}" data-tvsort="${k}">${esc(L(l))}${tv.sort[0]===k?(tv.sort[1]>0?' ↑':' ↓'):ic('sort')}</button></th>`).join('')}</tr></thead><tbody>${body||`<tr><td colspan="${cols.length+1}" class="hint" style="padding:18px">${esc(L('No results'))}</td></tr>`}</tbody></table></div>
 <p class="hint">${R.length} · ${esc(mName())}</p>`)}
function tvCsv(ids){const R=tvRows().filter(x=>!ids||ids.has(x.id)),cols=TCOLS.filter(c=>ERP.tv.cols.includes(c[0]));const q=v=>`"${String(v??'').replace(/"/g,'""')}"`;
 const csv=[cols.map(c=>q(c[1])).join(','),...R.map(x=>cols.map(([k])=>q(k==='type'?x.type:x[k])).join(','))].join('\n');const a=document.createElement('a');a.href=URL.createObjectURL(new Blob(['﻿'+csv],{type:'text/csv'}));a.download=`staff-${S.cur}.csv`;a.click()}
const _hrHTML2=hrHTML;hrHTML=function(){if(!ERP.hrOk)return _hrHTML2();const mgr=role==='admin'||role==='hr',hd=role==='head'&&can('hr');if((mgr||hd)&&ERP.hrMode!=='profile')return staffTableHTML();const h=_hrHTML2();return (mgr||hd)?h.replace('<div class="modacts">',`<div class="modacts"><button id="hrBack">← ${esc(L('All staff'))}</button>`):h};
function tvSet(fn){fn(ERP.tv);render()}
document.addEventListener('click',e=>{if(screen!=='app'||view!=='hr')return;const t=e.target;
 const del=t.closest('[data-tvdel]');if(del){e.stopPropagation();myViews=myViews.filter(v=>v.id!==del.dataset.tvdel);saveViews();tvSet(tv=>{if(tv.view===del.dataset.tvdel)tv.view='all'});return}
 const v=t.closest('[data-tvv]');if(v){const id=v.dataset.tvv,b=BUILT.find(x=>x[0]===id),m=myViews.find(x=>x.id===id);tvSet(tv=>{tv.view=id;if(b){tv.f={...b[2]};tv.grp=''}else if(m){tv.f={...m.f};tv.cols=[...m.cols];tv.sort=[...m.sort];tv.grp=m.grp||''}tv.sel.clear()});return}
 const s=t.closest('[data-tvsort]');if(s){const k=s.dataset.tvsort;tvSet(tv=>{tv.sort=tv.sort[0]===k?[k,-tv.sort[1]]:[k,1]});return}
 const btn=t.closest('button');const id=btn&&btn.id;
 if(id==='tvF'){tvSet(tv=>tv.showF=!tv.showF);return}if(id==='tvC'){tvSet(tv=>tv.showC=!tv.showC);return}
 if(id==='tvClr'){tvSet(tv=>{tv.f={};tv.view='all'});return}if(id==='tvNone'){tvSet(tv=>tv.sel.clear());return}
 if(id==='tvExp'){tvCsv(ERP.tv.sel);return}if(id==='hrBack'){ERP.hrMode='table';render();return}
 if(id==='tvNew'||id==='tvSave'){modal(`<h3>${esc(L('Save view'))}</h3><label class="pl">${esc(L('View name'))}<input id="tvN" maxlength="30" placeholder="ER doctors"></label><p class="hint">Saves the current filters, columns, sorting and grouping on this device.</p><div class="bar"><button id="x">${esc(L('Cancel'))}</button><button class="pri" id="tvNOk">${esc(L('Save'))}</button></div>`);setTimeout(()=>$('#tvN')&&$('#tvN').focus(),50);return}
 if(id==='tvNOk'){const n=$('#tvN').value.trim();if(!n){toast(L('Enter a name.'));return}const tv=ERP.tv,nv={id:'v'+Date.now().toString(36),name:n,f:{...tv.f},cols:[...tv.cols],sort:[...tv.sort],grp:tv.grp};myViews.push(nv);saveViews();tv.view=nv.id;close();render();return}
 if(t.closest('.tvcolw')||t.closest('.tvc'))return;if(ERP.tv.showC&&!t.closest('.tvpop')){ERP.tv.showC=false;render();return}
 const r=t.closest('[data-tvr]');if(r){ERP.hrSel=r.dataset.tvr;ERP.hrMode='profile';render();scrollTo(0,0)}},true);
document.addEventListener('change',e=>{if(screen!=='app'||view!=='hr')return;const t=e.target;
 if(t.dataset.tvs){const tv=ERP.tv;t.checked?tv.sel.add(t.dataset.tvs):tv.sel.delete(t.dataset.tvs);render();return}
 if(t.id==='tvAll'){const tv=ERP.tv,R=tvRows();t.checked?R.forEach(x=>tv.sel.add(x.id)):tv.sel.clear();render();return}
 if(t.dataset.tvcol){const tv=ERP.tv,k=t.dataset.tvcol;tv.cols=t.checked?TCOLS.map(c=>c[0]).filter(c=>tv.cols.includes(c)||c===k):tv.cols.filter(c=>c!==k);render();return}
 if(t.dataset.tvf){tvSet(tv=>{tv.f={...tv.f,[t.dataset.tvf]:t.value};tv.view=''});return}
 if(t.id==='tvG'){tvSet(tv=>tv.grp=t.value);return}});
document.addEventListener('input',e=>{if(e.target&&e.target.id==='tvQ'){ERP.tv.q=e.target.value;const p=e.target.selectionStart;render();const i=$('#tvQ');if(i){i.focus();i.setSelectionRange(p,p)}}});

// ---------- v25: roster page in the same style as the other pages
rosterHead=function(){const edit=role==='admin'||(role==='employee'&&canRow(myStaff));
 return `<section class="band modp rhd"><div class="modh"><div class="ptw"><h2>${T('title')}</h2><p class="psub rsub"><span>${esc(mName())}</span>${isAdmin()||S.dept?`<span class="dot2">·</span><input class="dept rdept" id="dept" value="${esc(S.dept)}" placeholder="${esc(L('Unit or department'))}" aria-label="Unit or department" ${isAdmin()?'':'readonly'}>`:''}</p></div>
 <div class="modacts rtools2">${isAdmin()?`<button id="addDoc">${ic('user')}${T('b_add')}</button><button id="swapBtn">${ic('swap')}${T('b_swap')}</button>`:''}${role==='admin'?`<button id="arOpen">${ic('grid')}${esc(L('Auto-fill month'))}</button>`:''}${edit?`<button id="assign">${ic('cal')}${T('b_assign')}</button>`:''}${isAdmin()?`<button id="impTop">${ic('dl')}${esc(L('Import Excel'))}</button><input type="file" id="impX2" hidden accept=".xlsx,.xls,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"><button id="eraseBtn" class="danger">${ic('trash')}${esc(L('Erase'))}</button>`:''}<button id="pdf">${ic('dl')}${T('b_pdf')}</button>${role==='employee'?`<button id="reqNew2" class="pri">${ic('swap')}Request a change</button>`:''}</div></div></section>`};
function markToday(){if(view!=='roster')return;const t=new Date(),k=isoD(t).slice(0,7);if(k!==S.cur)return;const g=$('#grid');if(!g)return;const ths=[...g.querySelectorAll('thead th')];const idx=ths.findIndex(th=>th.firstChild&&th.firstChild.nodeType===3&&th.firstChild.textContent.trim()===String(t.getDate())&&!th.classList.contains('t'));if(idx<0)return;ths[idx].classList.add('tdy');g.querySelectorAll('tbody tr').forEach(r=>{const c=r.children[idx];if(c)c.classList.add('tdyc')})}
const _render25=render;render=function(){_render25.apply(this,arguments);try{markToday()}catch(e){}};

// ---------- v27: search in the doctors table
let rosterQ='';
function rqApply(){const g=$('#grid');if(!g)return;const q=rosterQ.trim().toLowerCase();let n=0,t=0;g.querySelectorAll('tbody tr').forEach(r=>{const nm=r.querySelector('.nm,td:nth-child(2)');if(!nm)return;t++;const ok=!q||nm.textContent.toLowerCase().includes(q);r.hidden=!ok;if(ok)n++});const c=$('#rqCount');if(c)c.textContent=q?`${n} ${L('of')} ${t}`:`${t} ${L('doctors')}`}
function rqInject(){if(view!=='roster'||$('#rq'))return rqApply();const w=$('#grid')&&$('#grid').closest('.wrap');if(!w)return;
 w.insertAdjacentHTML('beforebegin',`<div class="rqbar"><div class="rqbox">${ic('search')}<input id="rq" type="search" placeholder="${esc(L('Search doctors by name, ID or mobile'))}" value="${esc(rosterQ)}" autocomplete="off"></div><span class="mut" id="rqCount"></span></div>`);rqApply()}
const _render27=render;render=function(){_render27.apply(this,arguments);try{rqInject()}catch(e){}};
document.addEventListener('input',e=>{if(e.target&&e.target.id==='rq'){rosterQ=e.target.value;rqApply()}});
document.addEventListener('keydown',e=>{if(e.target&&e.target.id==='rq'&&e.key==='Escape'){e.target.value='';rosterQ='';rqApply()}});
Object.assign(AR,{'Search doctors by name, ID or mobile':'ابحث عن طبيب بالاسم أو الرقم أو الجوال','doctors':'أطباء'});


// ---------- v28: daily coverage and shift codes fold away until you open them
const foldOpen=k=>{try{return localStorage.getItem('hmg_fold_'+k)==='1'}catch(e){return false}};
document.addEventListener('click',e=>{const t=e.target.closest('[data-fold]');if(!t)return;const k=t.dataset.fold,o=!foldOpen(k);try{localStorage.setItem('hmg_fold_'+k,o?'1':'0')}catch(x){}t.setAttribute('aria-expanded',o);const b=document.querySelector('[data-foldb="'+k+'"]');if(b)b.hidden=!o;t.querySelector('small').textContent=L(o?'Hide':'Show')});
Object.assign(AR,{'Show':'إظهار','Hide':'إخفاء'});


// ---------- v29: top pill navigation, icon rail, soft cards (dashboard style)
try{if(!document.getElementById('fxFont'))document.head.insertAdjacentHTML('beforeend','<link id="fxFont" rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Jost:wght@400;500;600;700&display=swap">')}catch(e){}
Object.assign(IC,{menu2:'<path d="M5 8h14M5 12h14M5 16h14"/>',admin:'<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>'});
const FX_L=[['My work','grid'],['Department','heart'],['Operations','box'],['Insights','chart'],['Administration','admin']];
let fxLayer='';
function fxGroupOf(x){let k=NAV_G[x[0]]||'Department';if(x[0]==='hr')k=role==='admin'||role==='hr'||role==='head'?'Operations':'My work';if(x[0]==='stock'&&role==='nurse')k='Department';return k}
function fxAdmin(){const r=[];if(role==='hr')r.push(['applBtn','Applicants']);if(isAdmin()){r.push(['usersBtn','Users'],['setupBtn','Hospital setup'],['setBtn','Settings']);if(live&&authUser)r.push(['reqInbox','Requests']);r.push(['applBtn','Applicants'],['logBtn','Activity log']);if(isOwner)r.push(['hospBtn','Hospitals'])}return r}
function fxLayers(){const N=navList(),g={};N.forEach(x=>{(g[fxGroupOf(x)]=g[fxGroupOf(x)]||[]).push(x)});const A=fxAdmin();if(A.length)g['Administration']=[...(g['Administration']||[]),...A.map(([id,l])=>['@'+id,'gear',l])];return g}
function fxCur(){const g=fxLayers();if(fxLayer&&g[fxLayer])return fxLayer;for(const k in g)if(g[k].some(x=>x[0]===view))return k;return Object.keys(g)[0]}
const _shell29=shell;shell=function(content){const N=navList();if(!N.length)return _shell29(content);const g=fxLayers(),cur=fxCur(),items=g[cur]||[];
 const pill=x=>x[0].startsWith('@')?`<button type="button" class="fxp" data-px="${esc(x[0].slice(1))}">${esc(L(x[2]))}${x[0]==='@reqInbox'&&pendingCount()?`<span class="badge">${pendingCount()}</span>`:''}</button>`:`<button type="button" class="fxp ${view===x[0]?'on':''}" data-view="${x[0]}">${navLabel(x[0],x[2])}</button>`;
 const hn=hospName(HID)!=='Main hospital'?hospName(HID):(S.dept||hospName(HID));
 return `<div class="fx">${sideHTML()}<header class="fxtop"><div class="fxbrand"><img src="${logo()}" alt=""><span><b>${esc(hn)}</b><small>${esc(S.org||'')}</small></span></div><nav class="fxpills" aria-label="${esc(L(cur))}">${items.map(pill).join('')}</nav>${topHTML()}</header>
 <div class="fxbody"><nav class="fxrail" aria-label="Menu"><button type="button" class="fxr fxham" id="menuBtn3" aria-label="Menu" title="${esc(L('Menu'))}">${ic('menu2')}</button>${FX_L.filter(([k])=>g[k]).map(([k,i])=>`<button type="button" class="fxr ${k===cur?'on':''}" data-layer="${esc(k)}" aria-label="${esc(L(k))}" title="${esc(L(k))}">${ic(i)}<span class="fxtip">${esc(L(k))}</span></button>`).join('')}</nav>
 <div class="mainc"><div id="meBar"></div>${content}</div></div></div>${mnavHTML()}`};
document.addEventListener('click',e=>{const t=e.target.closest('[data-layer],[data-px],#menuBtn3');if(!t)return;
 if(t.id==='menuBtn3'){document.body.classList.toggle('navopen');return}
 if(t.dataset.px){const b=document.querySelector('.side #'+CSS.escape(t.dataset.px));if(b)b.click();return}
 const k=t.dataset.layer,g=fxLayers();fxLayer=k;const first=(g[k]||[])[0];if(first&&!first[0].startsWith('@')&&!g[k].some(x=>x[0]===view)){const n=document.querySelector(`.side [data-view="${first[0]}"]`);if(n){n.click();return}}render()},true);
document.addEventListener('click',e=>{const v=e.target.closest('.side [data-view],.mnav [data-view]');if(v)fxLayer=''});
Object.assign(AR,{'Menu':'القائمة'});

// ---------- v31: doctor details card from the roster (edit button for admins only)
function docInfo(sid){const s=S.staff.find(x=>x.id===sid);if(!s)return;const a=attend(sid,S.cur);const ini=String(s.name||'?').replace(/^dr\.?\s*/i,'').split(/\s+/).map(w=>w[0]||'').join('').slice(0,2).toUpperCase();
 const up=[];for(let i=0;i<7;i++){const d=addDays(new Date(),i),k=isoD(d).slice(0,7),c=(((S.months||{})[k]||{})[sid]||{})[String(d.getDate())];const code=c&&S.codes.find(x=>x.c===c);up.push(`<div class="dinext ${c?'':'off'}"><small>${esc(wdn(d.getDay()))} ${d.getDate()}</small><b>${esc(c||'–')}</b>${code&&code.h?`<small>${esc(code.h)}</small>`:''}</div>`)}
 const row=(l,v)=>v?`<div class="dirow"><span>${esc(L(l))}</span><b>${v}</b></div>`:'';
 modal(`<div class="dihead"><span class="dia">${esc(ini)}</span><div><h3 style="margin:0">${esc(s.name)}</h3><small class="mut">${esc([s.title,deptName(s.dept)].filter(Boolean).join(' · '))}</small> ${s.pt?pill('ap-pending','Part-time'):''}</div></div>
 <div class="digrid"><div class="kpi"><small>${esc(L('Shifts'))}</small><b>${a.shifts||0}</b></div><div class="kpi"><small>${esc(L('Hours'))}</small><b>${a.hrs||0}</b></div><div class="kpi"><small>${esc(L('Leave days'))}</small><b>${a.lv||0}</b></div></div><p class="hint" style="margin:4px 0 12px">${esc(mName())}</p>
 ${row('Employee ID',esc(s.emp||(sid===myStaff&&meDoc?meDoc.empId||'':'')))}${row('Mobile',s.mob?`<a href="tel:${esc(s.mob)}">${esc(s.mob)}</a>`:'')}${row('Max shifts per month',s.max?esc(s.max):'')}
 <div class="usec">${esc(L('Next 7 days'))}</div><div class="dinexts">${up.join('')}</div>
 <div class="bar">${s.mob&&isAdmin()?`<a class="btnl" target="_blank" rel="noopener" href="${esc(waLink(s.mob,''))}">WhatsApp</a>`:''}<span class="grow"></span><button id="x">${esc(L('Close'))}</button>${isAdmin()?`<button class="pri" data-edit="${esc(sid)}">${ic('edit')}${esc(L('Edit'))}</button>`:''}</div>`)}
document.addEventListener('click',e=>{const b=e.target.closest('[data-info]');if(!b||screen!=='app')return;e.preventDefault();e.stopPropagation();docInfo(b.dataset.info)},true);
if(!IC.edit)IC.edit='<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>';
Object.assign(AR,{'Next 7 days':'الأيام السبعة القادمة','Employee ID':'الرقم الوظيفي','Mobile':'الجوال','Max shifts per month':'الحد الأقصى للمناوبات شهرياً','Edit':'تعديل','Close':'إغلاق'});


// ---------- v32: front-desk payments, online payment (Moyasar), public hospital page, doctor timetable
Object.assign(AR,{'Payments':'المدفوعات','Visit fee (SAR)':'رسوم الزيارة (ريال)','Pay':'دفع','Paid':'مدفوع','Not paid':'غير مدفوع','Cash':'نقداً','mada':'مدى','Card':'بطاقة','Insurance':'تأمين','Online':'إلكتروني','Discount':'خصم','Amount':'المبلغ','Method':'طريقة الدفع','Receipt':'إيصال','Print':'طباعة','Payments today':'مدفوعات اليوم','Total':'الإجمالي','Check online payment':'تحقق من الدفع الإلكتروني','Pay now':'ادفع الآن','Clinic hours':'ساعات العيادة','Book':'احجز','Our doctors':'أطباؤنا','All departments':'كل الأقسام','Public hospital page':'صفحة المستشفى العامة','About the hospital':'نبذة عن المستشفى','Phone':'الهاتف','Address':'العنوان','Patients pay online when booking':'المريض يدفع إلكترونياً عند الحجز','Moyasar publishable key':'مفتاح ميسّر العام','Not available this week':'غير متاح هذا الأسبوع','Waiting for check':'بانتظار التحقق'});
const PAY_M=['Cash','mada','Card','Insurance'];
const sar=n=>(Math.round((+n||0)*100)/100).toLocaleString('en-US',{minimumFractionDigits:0,maximumFractionDigits:2});
const PAY={list:{},ok:0,checked:new Set()};
const QS=(()=>{try{return new URLSearchParams(location.search)}catch(e){return new URLSearchParams('')}})();
const PUBH=QS.get('hospital')||'';

// ----- settings in Hospital setup
const _setupModal32=setupModal;setupModal=function(){_setupModal32.apply(this,arguments);const box=$('#ov .box');if(!box||$('#payFs'))return;const f=[...box.querySelectorAll('fieldset.sg')].find(x=>/booking/i.test(x.querySelector('legend')?.textContent||''));const link=location.origin+location.pathname+'?hospital='+HID;
 const html=`<fieldset class="sg" id="payFs"><legend>${esc(L('Payments'))}</legend><div class="f"><label>${esc(L('Visit fee (SAR)'))}<input id="pyFee" type="number" min="0" step="1" value="${esc(S.fee||'')}" placeholder="150"></label><label>${esc(L('Moyasar publishable key'))}<input id="pyPk" value="${esc(S.payPk||'')}" placeholder="pk_live_..." autocomplete="off"></label></div><div class="days" style="margin:6px 0 0"><label><input type="checkbox" id="pyOn" ${S.payOn?'checked':''}>${esc(L('Patients pay online when booking'))}</label></div><p class="hint">Online payment also needs the secret key saved in Cloudflare (see the setup steps). Without it, patients can still pay at the front desk.</p></fieldset>
 <fieldset class="sg" id="pubFs"><legend>${esc(L('Public hospital page'))}</legend><div class="hrow"><input readonly value="${esc(link)}"><a class="btnl" target="_blank" rel="noopener" href="${esc(link)}">Open ↗</a></div><label class="pl">${esc(L('About the hospital'))}<textarea id="pbAbout" rows="2" maxlength="400">${esc(S.pubAbout||'')}</textarea></label><div class="f"><label>${esc(L('Phone'))}<input id="pbPhone" value="${esc(S.pubPhone||'')}" maxlength="20"></label><label>${esc(L('Address'))}<input id="pbAddr" value="${esc(S.pubAddr||'')}" maxlength="120"></label></div><p class="hint">Shows your departments, doctors and their clinic hours, with a Book button.</p></fieldset>`;
 if(f)f.insertAdjacentHTML('afterend',html);else box.insertAdjacentHTML('beforeend',html)};
const _setupSave32=setupSave;setupSave=async function(){if($('#pyFee')){S.fee=Math.max(0,+$('#pyFee').value||0);S.payPk=$('#pyPk').value.trim();S.payOn=$('#pyOn').checked&&!!S.payPk&&S.fee>0;S.pubAbout=$('#pbAbout').value.trim();S.pubPhone=$('#pbPhone').value.trim();S.pubAddr=$('#pbAddr').value.trim()}return _setupSave32.apply(this,arguments)};
const _pubInfo32=pubInfo;pubInfo=function(){const o=_pubInfo32();return{...o,fee:+S.fee||0,payOn:!!S.payOn,payPk:S.payPk||'',about:S.pubAbout||'',phone:S.pubPhone||'',addr:S.pubAddr||'',org:S.org||''}};

// ----- doctors' weekly clinic hours, published for patients (pub/hours)
let lastHours='';
function pushHours(){if(role!=='admin'||!MOD.availOk||!fb)return;const H={};for(const s of S.staff){if(s.hide)continue;const a=liveAvail(MOD.avail[s.id]);if(!a||!a.book||!a.week)continue;const w={};for(let d=0;d<7;d++){const r=(a.week[d]||[]).filter(x=>x.s&&x.e);if(r.length)w[d]=r.map(x=>({s:x.s,e:x.e}))}if(Object.keys(w).length)H[s.id]=w}
 const k=JSON.stringify(H);if(k===lastHours)return;lastHours=k;fb.setDoc(fb.doc(fs,HP('pub/hours')),{h:H,at:Date.now()}).catch(e=>console.warn('hours',e))}
function weekTable(w){const days=[0,1,2,3,4,5,6];return `<div class="wkt">${days.map(d=>`<div class="${w&&w[d]?'on':''}"><small>${esc(wdn(d))}</small>${w&&w[d]?w[d].map(r=>`<b>${esc(r.s)}</b><b class="we2">${esc(r.e)}</b>`).join(''):'<span>–</span>'}</div>`).join('')}</div>`}

// ----- front desk: take payment, receipt, daily report
function payAfter(sub,col){if(view==='booking'&&(role==='admin'||role==='reception')){const d=MOD.bDate||isoD(new Date());sub(fb.query(col('pay'),fb.where('date','==',d)),q=>{PAY.list={};q.forEach(x=>PAY.list[x.id]={...x.data(),_id:x.id});PAY.ok=1})}return false}
function payModal(id){const a=MOD.appt[id];if(!a)return;const p=MOD.apptP[id]||{};
 modal(`<h3>${esc(L('Pay'))}: ${esc(p.name||'')}</h3><p class="hint">${esc(staffName(a.staff))} · ${esc(fmtDate(a.date))}${a.token?' · #'+a.token:''}</p><div class="f"><label>${esc(L('Amount'))} (SAR)<input id="pyA" type="number" min="0" step="1" value="${esc(S.fee||'')}"></label><label>${esc(L('Discount'))} (SAR)<input id="pyD" type="number" min="0" step="1" value="0"></label><label>${esc(L('Method'))}<select id="pyM">${PAY_M.map(m=>`<option value="${m}">${esc(L(m))}</option>`).join('')}</select></label><label>${esc(L('Notes'))}<input id="pyN" maxlength="120" placeholder="Insurance company, approval no."></label></div><p class="amsg bad" id="pyErr" hidden></p>
 <div class="bar"><button id="x">${esc(L('Cancel'))}</button><button class="pri" id="pyOk" data-id="${esc(id)}">${esc(L('Paid'))}</button></div>`)}
async function payDo(id,online){const a=MOD.appt[id];if(!a)return;const p=MOD.apptP[id]||{};let amt,disc=0,m,note='';
 if(online){amt=online.amount/100;m='Online';note='Moyasar '+online.id}else{amt=+$('#pyA').value;disc=+$('#pyD').value||0;m=$('#pyM').value;note=$('#pyN').value.trim();if(!(amt>=0)||disc<0||disc>amt){const e=$('#pyErr');e.textContent=L('Check the amount and discount.');e.hidden=false;return}}
 const no='R'+Date.now().toString(36).toUpperCase().slice(-6),rec={no,appt:id,staff:a.staff,doctor:staffName(a.staff),name:p.name||'',date:a.date,amount:amt,discount:disc,net:Math.round((amt-disc)*100)/100,method:m,note,by:authUser.uid,byName:meDoc.name||'',at:Date.now()};
 try{const b=fb.writeBatch(fs);b.set(fb.doc(fs,HP('pay'),no),rec);b.update(fb.doc(fs,HP('appt'),id),{paid:true,payNo:no,payNet:rec.net,payMethod:m});await b.commit();logAct('pay',`Payment ${no}: ${sar(rec.net)} SAR ${m} (${rec.name})`);receipt(rec)}catch(e){toast(fbErr(e))}}
function receipt(r){modal(`<div class="rcpt" id="rcpt"><div class="rch"><img src="${logo()}" alt=""><div><b>${esc(hospName(HID)!=='Main hospital'?hospName(HID):S.org||'')}</b><small>${esc(S.org||'')}</small></div></div><h3>${esc(L('Receipt'))} ${esc(r.no)}</h3>
 <div class="dirow"><span>${esc(L('Patient'))}</span><b>${esc(r.name)}</b></div><div class="dirow"><span>${esc(L('Doctor'))}</span><b>${esc(r.doctor)}</b></div><div class="dirow"><span>${esc(L('Date'))}</span><b>${esc(fmtDate(r.date))} · ${esc(new Date(r.at).toLocaleTimeString([], {hour:'2-digit',minute:'2-digit'}))}</b></div>
 <div class="dirow"><span>${esc(L('Amount'))}</span><b>${sar(r.amount)} SAR</b></div>${r.discount?`<div class="dirow"><span>${esc(L('Discount'))}</span><b>−${sar(r.discount)} SAR</b></div>`:''}<div class="dirow rct"><span>${esc(L('Total'))}</span><b>${sar(r.net)} SAR</b></div><div class="dirow"><span>${esc(L('Method'))}</span><b>${esc(L(r.method))}</b></div><p class="hint">${esc(r.byName)}</p></div>
 <div class="bar"><button id="x">${esc(L('Close'))}</button><button class="pri" id="rcPrint">${ic('dl')}${esc(L('Print'))}</button></div>`)}
function payReport(){const P=Object.values(PAY.list).sort((a,b)=>b.at-a.at);const tot={};P.forEach(p=>tot[p.method]=(tot[p.method]||0)+(+p.net||0));const all=P.reduce((s,p)=>s+(+p.net||0),0);
 return `<section class="hcard payrep" style="margin-top:16px"><div class="row2" style="justify-content:space-between;align-items:center"><h3 style="margin:0">${esc(L('Payments today'))} · ${esc(fmtDate(MOD.bDate||isoD(new Date())))}</h3><button id="payCsv">${ic('dl')}CSV</button></div>
 <div class="kmini" style="margin-top:10px"><div class="kpi"><small>${esc(L('Total'))}</small><b>${sar(all)}</b></div>${[...PAY_M,'Online'].map(m=>`<div class="kpi"><small>${esc(L(m))}</small><b>${sar(tot[m]||0)}</b></div>`).join('')}</div>
 ${P.length?`<div class="wrap" style="max-height:none"><table class="apt bkt"><tr><th>${esc(L('Receipt'))}</th><th>${esc(L('Patient'))}</th><th>${esc(L('Doctor'))}</th><th>${esc(L('Method'))}</th><th>${esc(L('Total'))}</th><th></th></tr>${P.map(p=>`<tr><td>${esc(p.no)}</td><td>${esc(p.name)}</td><td>${esc(p.doctor)}</td><td>${esc(L(p.method))}</td><td><b>${sar(p.net)}</b></td><td><button data-rcp="${esc(p._id)}">${esc(L('Receipt'))}</button></td></tr>`).join('')}</table></div>`:`<p class="hint">${esc(L('No payments yet.'))}</p>`}</section>`}
function deskDecorate(){if(view!=='booking'||!frontDesk())return;document.querySelectorAll('tr[data-appt]').forEach(tr=>{if(tr.dataset.pd)return;tr.dataset.pd=1;const id=tr.dataset.appt,a=MOD.appt[id];if(!a)return;const t=tr.querySelector('.tacts');if(!t)return;
  if(a.paid)t.insertAdjacentHTML('afterbegin',`<span class="lga ap-active">${esc(L('Paid'))} ${sar(a.payNet)}</span>`);
  else if(a.payId)t.insertAdjacentHTML('afterbegin',`<button class="pri" data-pchk="${esc(id)}">${esc(L('Check online payment'))}</button>`);
  else if(a.status!=='noshow')t.insertAdjacentHTML('afterbegin',`<button data-pay="${esc(id)}">${esc(L('Pay'))}</button>`)});
 if(PAY.ok&&!$('.payrep')){const host=document.querySelector('.modp');if(host)host.insertAdjacentHTML('beforeend',payReport())}}
async function payCheck(id){const a=MOD.appt[id];if(!a||!a.payId)return;try{const r=await fetch('/api/pay-check?id='+encodeURIComponent(a.payId));const j=await r.json();if(!r.ok)throw new Error(j.error||('HTTP '+r.status));
 const need=Math.round((+S.fee||0)*100);if(j.status!=='paid'&&j.status!=='captured'){toast(`Payment status: ${j.status}`);return}if((j.metadata||{}).appt&&j.metadata.appt!==id){toast('This payment belongs to another appointment.');return}if(need&&j.amount<need){toast(`Paid ${j.amount/100} SAR, less than the fee.`);return}
 await payDo(id,j)}catch(e){toast((e&&e.message)||'Could not check the payment.')}}
function payCsv(){const P=Object.values(PAY.list).sort((a,b)=>a.at-b.at),q=v=>`"${String(v??'').replace(/"/g,'""')}"`;const csv=['Receipt,Time,Patient,Doctor,Method,Amount,Discount,Net,Note,By',...P.map(p=>[p.no,new Date(p.at).toLocaleTimeString(),p.name,p.doctor,p.method,p.amount,p.discount,p.net,p.note,p.byName].map(q).join(','))].join('\n');const x=document.createElement('a');x.href=URL.createObjectURL(new Blob(['﻿'+csv],{type:'text/csv'}));x.download=`payments-${MOD.bDate||isoD(new Date())}.csv`;x.click()}

// ----- patient: pay online after booking (Moyasar form)
function loadMoyasar(){return new Promise((ok,no)=>{if(window.Moyasar)return ok();const c=document.createElement('link');c.rel='stylesheet';c.href='https://cdn.moyasar.com/mpf/1.15.0/moyasar.css';document.head.appendChild(c);const s=document.createElement('script');s.src='https://cdn.moyasar.com/mpf/1.15.0/moyasar.js';s.onload=()=>ok();s.onerror=()=>no(new Error('Could not load the payment form.'));document.head.appendChild(s)})}
async function payOnline(h,id,info,label){if(!info||!info.payOn||!info.payPk||!info.fee)return;modal(`<h3>${esc(L('Pay now'))} · ${sar(info.fee)} SAR</h3><p class="hint">${esc(label||'')}</p><div class="mysr-form"></div><p class="hint">You can also pay at the front desk.</p><div class="bar"><button id="x">${esc(L('Later'))}</button></div>`);
 try{await loadMoyasar();window.Moyasar.init({element:'.mysr-form',amount:Math.round(info.fee*100),currency:'SAR',description:`Visit ${id}`,publishable_api_key:info.payPk,callback_url:location.origin+location.pathname+`?payh=${encodeURIComponent(h)}&paya=${encodeURIComponent(id)}`,supported_networks:['mada','visa','mastercard'],methods:['creditcard'],metadata:{hid:h,appt:id},
  on_completed:async p=>{try{await fb.updateDoc(fb.doc(fs,HPx(h,'appt'),id),{payId:p.id,payAt:Date.now()})}catch(e){console.warn('payId',e)}}})}catch(e){toast(e.message)}}
const _bookDo32=bookDo;bookDo=async function(t){const{h,doc,date}=PT,id=`${doc}_${date}_${t.replace(':','')}`,info=PT.info;await _bookDo32.apply(this,arguments);if(PT.v==='mine'&&info&&info.payOn)payOnline(h,id,info,`${(info.doctors.find(x=>x.id===doc)||{}).name||''} · ${fmtDate(date)} ${t}`)};
async function payReturn(){const h=QS.get('payh'),a=QS.get('paya'),pid=QS.get('id'),st=QS.get('status');if(!h||!a||!pid)return;const wait=()=>new Promise(r=>{const i=setInterval(()=>{if(authUser&&fb){clearInterval(i);r()}},300);setTimeout(()=>{clearInterval(i);r()},15000)});await wait();
 if(st==='paid'&&authUser){try{await fb.updateDoc(fb.doc(fs,HPx(h,'appt'),a),{payId:pid,payAt:Date.now()})}catch(e){}toast('Payment received. The hospital will confirm it.')}else if(st)toast(`Payment ${st}${QS.get('message')?': '+QS.get('message'):''}`);
 try{history.replaceState(null,'',location.pathname)}catch(e){}}
setTimeout(payReturn,500);

// ----- patient booking: show the doctor's weekly clinic hours
const PTH={};
async function ptHours(h){if(PTH[h]!==undefined)return PTH[h];PTH[h]=null;try{const d=await fb.getDoc(fb.doc(fs,HPx(h,'pub/hours')));PTH[h]=d.exists()?d.data().h||{}:{}}catch(e){PTH[h]={}}if(screen==='patient')ptRender();return PTH[h]}
function ptDecorate(){if(screen!=='patient'||PT.v!=='book'||!PT.h||!PT.doc)return;const H=PTH[PT.h];if(H===undefined){ptHours(PT.h);return}if(!H||$('.pttt'))return;const host=document.querySelector('.ptdocs');if(!host)return;
 host.insertAdjacentHTML('afterend',`<div class="pttt"><div class="usec">${esc(L('Clinic hours'))}</div>${H[PT.doc]?weekTable(H[PT.doc]):`<p class="hint">${esc(L('Not available this week'))}</p>`}</div>`)}
try{const pre=QS.get('pre');if(pre)sessionStorage.setItem('hmg_pre',pre)}catch(e){}
const _loadPtHosps32=loadPtHosps;loadPtHosps=async function(){await _loadPtHosps32.apply(this,arguments);let pre='';try{pre=sessionStorage.getItem('hmg_pre')||''}catch(e){}if(!pre)return;try{sessionStorage.removeItem('hmg_pre')}catch(e){}const[h,d]=pre.split('__');if(PT.hosps&&PT.hosps.some(x=>x.id===h)){PT.h=h;await loadPtInfo();if(d&&PT.info.doctors.some(x=>x.id===d)){PT.doc=d;const dd=PT.info.doctors.find(x=>x.id===d);PT.dept=dd.dept||''}ptRender()}};

// ----- public hospital page (?hospital=ID)
const PB={info:null,hours:null,name:'',dept:'',err:''};
async function pubLoad(){if(!fb){setTimeout(pubLoad,300);return}try{const[n,i,h]=await Promise.all([fb.getDoc(fb.doc(fs,'pubHosp',PUBH)),fb.getDoc(fb.doc(fs,HPx(PUBH,'pub/info'))),fb.getDoc(fb.doc(fs,HPx(PUBH,'pub/hours')))]);PB.name=n.exists()?n.data().name:'';PB.info=i.exists()?i.data():{depts:[],doctors:[]};PB.hours=h.exists()?h.data().h||{}:{}}catch(e){PB.err='This page could not be loaded.'}render()}
function hospPage(){const I=PB.info;if(!I)return `<main class="pubp"><p class="hint" style="padding:40px;text-align:center">${PB.err?esc(PB.err):L('Loading…')}</p></main>`;
 const deps=(I.depts||[]).filter(d=>(I.doctors||[]).some(x=>x.dept===d.id)),docs=(I.doctors||[]).filter(d=>!PB.dept||d.dept===PB.dept);const nm=PB.name||I.name||'';
 return `<main class="pubp"><header class="pubh"><img src="${logo()}" alt=""><div><h1>${esc(nm)}</h1>${I.org?`<p>${esc(I.org)}</p>`:''}</div><span class="grow"></span>${langBtn()}</header>
 <section class="pubhero"><div>${I.about?`<p class="pubab">${esc(I.about)}</p>`:''}<div class="pubct">${I.phone?`<a href="tel:${esc(I.phone)}">☎ ${esc(I.phone)}</a>`:''}${I.addr?`<span>📍 ${esc(I.addr)}</span>`:''}${I.fee?`<span>${esc(L('Visit fee (SAR)'))}: <b>${sar(I.fee)}</b></span>`:''}</div></div>${I.booking?`<a class="btnl pri pubbk" href="./?pre=${encodeURIComponent(PUBH)}">${esc(L('Book a doctor visit'))}</a>`:''}</section>
 <section class="pubsec"><h2>${esc(L('Our doctors'))}</h2>${deps.length>1?`<div class="uchips">${[['',L('All departments')],...deps.map(d=>[d.id,d.name])].map(([k,l])=>`<button type="button" class="uchip ${PB.dept===k?'on':''}" data-pbd="${esc(k)}">${esc(l)}</button>`).join('')}</div>`:''}
 <div class="pubgrid">${docs.map(d=>`<article class="pubdoc"><div class="dihead"><span class="dia">${esc(String(d.name||'?').replace(/^dr\.?\s*/i,'').split(/\s+/).map(w=>w[0]||'').join('').slice(0,2).toUpperCase())}</span><div><b>${esc(d.name)}</b><small class="mut">${esc([d.title,(I.depts||[]).find(x=>x.id===d.dept)?.name].filter(Boolean).join(' · '))}</small></div></div>
  <div class="usec">${esc(L('Clinic hours'))}</div>${PB.hours&&PB.hours[d.id]?weekTable(PB.hours[d.id]):`<p class="hint">${esc(L('Not available this week'))}</p>`}
  ${I.booking&&PB.hours&&PB.hours[d.id]?`<a class="btnl pri" href="./?pre=${encodeURIComponent(PUBH+'__'+d.id)}">${esc(L('Book'))}</a>`:''}</article>`).join('')||`<p class="hint">${esc(L('No doctors listed yet.'))}</p>`}</div></section>
 <footer class="pubf">${esc(nm)} · ${new Date().getFullYear()}</footer></main>`}
if(PUBH)setTimeout(pubLoad,0);

// ----- hooks
const _render32=render;render=function(){if(PUBH){applyBrand();$('#root').innerHTML=hospPage();return}_render32.apply(this,arguments);try{deskDecorate();ptDecorate();if(view==='home'||view==='avail')pushHours()}catch(e){console.warn('v32',e)}};
const _ptRender32=typeof ptRender==='function'?ptRender:null;if(_ptRender32)ptRender=function(){_ptRender32.apply(this,arguments);try{ptDecorate()}catch(e){}};
document.addEventListener('click',async e=>{const t=e.target.closest('button,[data-pbd]');if(!t)return;
 if(t.dataset.pbd!==undefined&&PUBH){PB.dept=t.dataset.pbd;render();return}
 if(screen!=='app')return;
 if(t.dataset.pay){e.stopImmediatePropagation();payModal(t.dataset.pay);return}
 if(t.id==='pyOk'){t.disabled=true;await payDo(t.dataset.id);t.disabled=false;return}
 if(t.dataset.pchk){e.stopImmediatePropagation();t.disabled=true;await payCheck(t.dataset.pchk);t.disabled=false;return}
 if(t.dataset.rcp){receipt(PAY.list[t.dataset.rcp]);return}
 if(t.id==='rcPrint'){document.body.classList.add('printrc');window.print();setTimeout(()=>document.body.classList.remove('printrc'),500);return}
 if(t.id==='payCsv'){payCsv();return}},true);


// ---------- v33: admissions and discharge bills, appointment approval, my patients, staff sign-up approval
Object.assign(AR,{'Admissions':'التنويم','Admit':'تنويم','Patient name':'اسم المريض','File no.':'رقم الملف','Attending doctor':'الطبيب المعالج','Room rate per day':'سعر الغرفة لليوم','Room rates':'أسعار الغرف','Discharge bill':'فاتورة الخروج','Days':'الأيام','Room':'الغرفة','Doctor fee':'أتعاب الطبيب','Medicines':'الأدوية','Other charges':'رسوم أخرى','Add line':'إضافة بند','Save bill':'حفظ الفاتورة','Discharge and bill':'خروج وفاتورة','Currently admitted':'المنومون حالياً','Discharged today':'خرجوا اليوم','Bill':'فاتورة','Invoice':'فاتورة','Appointments need approval':'المواعيد تحتاج موافقة','Requested':'طلب','Approve':'موافقة','Reject':'رفض','Waiting for approval':'بانتظار الموافقة','My patients':'مرضاي','Upcoming visits':'الزيارات القادمة','Admitted patients':'المرضى المنومون','Short note':'ملاحظة قصيرة','Joining as':'الانضمام كـ','Full-time doctor':'طبيب دوام كامل','Part-time doctor':'طبيب دوام جزئي','Nurse':'ممرض/ة','Approve as':'الموافقة كـ','Staff applicants':'المتقدمون للعمل','Not confirmed':'لم يُؤكد','No one admitted.':'لا يوجد منومون.','Reject this request?':'رفض هذا الطلب؟'});
const ADM={list:{},ok:0,mine:{},myAppt:{},myOk:0};
const admRole=()=>['admin','nurse','head','reception'].includes(role);
const BED_RATE=c=>+((S.bedRates||{})[c]||0);
const daysIn=(a,b)=>{const d0=new Date(a);d0.setHours(0,0,0,0);const d1=new Date(b||Date.now());d1.setHours(0,0,0,0);return Math.max(1,Math.round((d1-d0)/864e5))};
function admAfter(sub,col){
 if((view==='beds'||view==='er')&&admRole()){sub(fb.query(col('adm'),fb.where('status','==','in')),q=>{ADM.list={};q.forEach(d=>ADM.list[d.id]={...d.data(),_id:d.id});ADM.ok=1});
  const t0=new Date();t0.setHours(0,0,0,0);sub(fb.query(col('adm'),fb.where('outAt','>=',t0.getTime())),q=>{ADM.out={};q.forEach(d=>ADM.out[d.id]={...d.data(),_id:d.id})})}
 if(view==='mypt'&&myStaff){const td=isoD(new Date());sub(fb.query(col('appt'),fb.where('staff','==',myStaff),fb.where('date','>=',td)),q=>{ADM.myAppt={};q.forEach(d=>ADM.myAppt[d.id]={...d.data(),_id:d.id});ADM.myOk=1;myPtNames()});
  sub(fb.query(col('adm'),fb.where('doc','==',myStaff),fb.where('status','==','in')),q=>{ADM.mine={};q.forEach(d=>ADM.mine[d.id]={...d.data(),_id:d.id})});return true}
 return false}

// ----- admit: called from the bed map when a patient goes into a bed
const _bedModal33=bedModal;bedModal=function(id){_bedModal33(id);const b=CL.beds[id];if(!b)return;const box=$('#ov .box');if(!box)return;
 if(admRole()&&(b.st==='free'||b.st==='res')&&$('#bI')){$('#bI').closest('.f').insertAdjacentHTML('beforeend',`<label>${esc(L('Patient name'))}<input id="admName" maxlength="80" autocomplete="off"></label><label>${esc(L('File no.'))}<input id="admFile" maxlength="20" autocomplete="off"></label><label>${esc(L('Attending doctor'))}<select id="admDoc">${staffOpts('')}</select></label><label>${esc(L('Room rate per day'))} (SAR)<input id="admRate" type="number" min="0" value="${esc(BED_RATE(b.cls)||'')}"></label>`)}
 if(b.st==='occ'){const a=Object.values(ADM.list).find(x=>x.bed===id);const bar=box.querySelector('.row2');if(bar){const dis=bar.querySelector('[data-bact="clean"]');if(dis){dis.textContent=L('Discharge and bill');dis.dataset.bact='';dis.dataset.disch=id}if(a)bar.insertAdjacentHTML('beforeend',`<button data-admbill="${esc(a._id)}">${esc(L('Bill'))}</button>`)}
  if(a)box.querySelector('h3').insertAdjacentHTML('afterend',`<p class="hint">${esc(a.name||'')}${a.file?' · '+esc(a.file):''}${a.doc?' · '+esc(staffName(a.doc)):''} · ${esc(L('Days'))}: ${daysIn(a.inAt)}</p>`)}};
const _bedAct33=bedAct;bedAct=async function(id,st){const b=CL.beds[id];const admit=(st==='occ')&&b&&$('#admName');const iniIn=($('#bI')&&$('#bI').value||'').trim().toUpperCase();const extra=admit?{name:$('#admName').value.trim(),file:$('#admFile').value.trim(),doc:$('#admDoc').value,rate:+$('#admRate').value||0}:null;
 await _bedAct33(id,st);if(!extra||!iniOk(iniIn)||$('#ov.on'))return;const ini=(b.ini||'').trim()||((CL.beds[id]||{}).ini||'');
 try{const r=await fb.addDoc(fb.collection(fs,HP('adm')),{bed:id,bedName:b.ward+' · '+b.name,cls:b.cls||'',ini:iniIn||ini,...extra,status:'in',inAt:Date.now(),items:[],by:authUser.uid,byName:meDoc.name||''});await fb.updateDoc(fb.doc(fs,HP('beds'),id),{adm:r.id});logAct('beds',`Admitted to ${b.ward} ${b.name}`)}catch(e){toast(fbErr(e))}};
function billModal(aid,discharge){const a=ADM.list[aid]||(ADM.out||{})[aid];if(!a)return;const days=daysIn(a.inAt,a.outAt);const items=a.items&&a.items.length?a.items:[{t:'med',d:'',q:1,p:0}];
 const row=(x,i)=>`<div class="bil" data-bl="${i}"><select data-bt aria-label="Type"><option value="med" ${x.t==='med'?'selected':''}>${esc(L('Medicines'))}</option><option value="oth" ${x.t==='oth'?'selected':''}>${esc(L('Other charges'))}</option></select><input data-bd value="${esc(x.d||'')}" placeholder="Paracetamol 500mg" maxlength="80"><input data-bq type="number" min="0" value="${esc(x.q??1)}" aria-label="Qty"><input data-bp type="number" min="0" step="0.5" value="${esc(x.p??0)}" aria-label="Price"><button type="button" class="icon" data-blrm aria-label="${esc(L('Remove'))}">${ic('xx')}</button></div>`;
 modal(`<h3>${esc(L('Discharge bill'))}: ${esc(a.name||a.ini)}</h3><p class="hint">${esc(a.bedName)} · ${esc(fmtDate(isoD(new Date(a.inAt))))}${a.doc?' · '+esc(staffName(a.doc)):''}</p>
 <div class="f"><label>${esc(L('Days'))}<input id="blDays" type="number" min="1" value="${days}"></label><label>${esc(L('Room rate per day'))}<input id="blRate" type="number" min="0" value="${esc(a.rate||BED_RATE(a.cls)||0)}"></label><label>${esc(L('Doctor fee'))}<input id="blFee" type="number" min="0" value="${esc(a.docFee||0)}"></label><label>${esc(L('Discount'))}<input id="blDisc" type="number" min="0" value="${esc(a.disc||0)}"></label></div>
 <div class="usec">${esc(L('Medicines'))} / ${esc(L('Other charges'))} <small class="mut">(qty × price)</small></div><div id="blRows">${items.map(row).join('')}</div><button type="button" id="billAdd">+ ${esc(L('Add line'))}</button>
 <div class="dirow rct" style="margin-top:10px"><span>${esc(L('Total'))}</span><b id="blTot">0</b></div><p class="amsg bad" id="blErr" hidden></p>
 <div class="bar"><button id="x">${esc(L('Cancel'))}</button><button class="pri" id="blOk" data-id="${esc(aid)}" data-dis="${discharge?1:''}">${esc(L(discharge?'Discharge and bill':'Save bill'))}</button></div>`);billTot();$('#ov .box').dataset.blrow=row({t:'med',d:'',q:1,p:0},0)}
function billRead(){const lines=[...document.querySelectorAll('#blRows .bil')].map(r=>({t:r.querySelector('[data-bt]').value,d:r.querySelector('[data-bd]').value.trim(),q:+r.querySelector('[data-bq]').value||0,p:+r.querySelector('[data-bp]').value||0})).filter(x=>x.d||x.p);const days=Math.max(1,+$('#blDays').value||1),rate=+$('#blRate').value||0,fee=+$('#blFee').value||0,disc=+$('#blDisc').value||0;
 const sub=days*rate+fee+lines.reduce((s,x)=>s+x.q*x.p,0);return{lines,days,rate,fee,disc,sub,total:Math.round((sub-disc)*100)/100}}
function billTot(){const t=$('#blTot');if(!t)return;const b=billRead();t.textContent=sar(b.total)+' SAR'}
async function billSave(aid,discharge){const a=ADM.list[aid]||(ADM.out||{})[aid];if(!a)return;const b=billRead();if(b.disc>b.sub||b.lines.some(x=>x.q<0||x.p<0)){const e=$('#blErr');e.textContent=L('Check the amounts.');e.hidden=false;return}
 const no=a.billNo||'B'+Date.now().toString(36).toUpperCase().slice(-6),u={items:b.lines,days:b.days,rate:b.rate,docFee:b.fee,disc:b.disc,total:b.total,billNo:no,billAt:Date.now(),billBy:meDoc.name||''};
 try{const w=fb.writeBatch(fs);if(discharge){u.status='out';u.outAt=Date.now();if(a.bed&&CL.beds[a.bed])w.update(fb.doc(fs,HP('beds'),a.bed),{st:'clean',ini:'',since:Date.now(),er:null,adm:null,upd:Date.now(),by:meDoc.name||''})}w.update(fb.doc(fs,HP('adm'),aid),u);await w.commit();logAct('beds',`${discharge?'Discharged and billed':'Bill saved'} ${no}: ${sar(b.total)} SAR`);invoice({...a,...u})}catch(e){toast(fbErr(e))}}
function invoice(a){const rows=[[`${L('Room')} · ${a.bedName}`,`${a.days} × ${sar(a.rate)}`,a.days*a.rate],...(a.docFee?[[`${L('Doctor fee')}${a.doc?' · '+staffName(a.doc):''}`,'',a.docFee]]:[]),...(a.items||[]).map(x=>[`${L(x.t==='med'?'Medicines':'Other charges')}: ${x.d}`,`${x.q} × ${sar(x.p)}`,x.q*x.p])];
 modal(`<div class="rcpt" id="rcpt"><div class="rch"><img src="${logo()}" alt=""><div><b>${esc(hospName(HID)!=='Main hospital'?hospName(HID):S.org||'')}</b><small>${esc(S.org||'')}</small></div></div><h3>${esc(L('Invoice'))} ${esc(a.billNo)}</h3>
 <div class="dirow"><span>${esc(L('Patient'))}</span><b>${esc(a.name||a.ini)}${a.file?' · '+esc(a.file):''}</b></div><div class="dirow"><span>${esc(L('Admissions'))}</span><b>${esc(fmtDate(isoD(new Date(a.inAt))))}${a.outAt?' → '+esc(fmtDate(isoD(new Date(a.outAt)))):''}</b></div>
 <table class="apt inv"><tr><th>${esc(L('Item'))}</th><th></th><th style="text-align:end">SAR</th></tr>${rows.map(r=>`<tr><td>${esc(r[0])}</td><td class="mut">${esc(r[1])}</td><td style="text-align:end">${sar(r[2])}</td></tr>`).join('')}${a.disc?`<tr><td>${esc(L('Discount'))}</td><td></td><td style="text-align:end">−${sar(a.disc)}</td></tr>`:''}</table>
 <div class="dirow rct"><span>${esc(L('Total'))}</span><b>${sar(a.total)} SAR</b></div><p class="hint">${esc(a.billBy||'')}</p></div><div class="bar"><button id="x">${esc(L('Close'))}</button><button class="pri" id="rcPrint">${ic('dl')}${esc(L('Print'))}</button></div>`)}
function admPanel(){if(!ADM.ok)return '';const A=Object.values(ADM.list).sort((a,b)=>a.inAt-b.inAt),O=Object.values(ADM.out||{}).sort((a,b)=>b.outAt-a.outAt);
 return `<section class="hcard admp" style="margin-top:16px"><div class="row2" style="justify-content:space-between;align-items:center"><h3 style="margin:0">${esc(L('Currently admitted'))} (${A.length})</h3>${isAdmin()?`<button id="rateBtn">${esc(L('Room rates'))}</button>`:''}</div>
 ${A.length?`<div class="wrap" style="max-height:none;margin-top:10px"><table class="apt bkt"><tr><th>${esc(L('Patient'))}</th><th>${esc(L('Bed'))}</th><th>${esc(L('Attending doctor'))}</th><th>${esc(L('Days'))}</th><th></th></tr>${A.map(a=>`<tr><td><b>${esc(a.name||a.ini)}</b> <small class="mut">${esc(a.file||'')}</small></td><td>${esc(a.bedName)}</td><td>${esc(staffName(a.doc)||'—')}</td><td>${daysIn(a.inAt)}</td><td><div class="tacts"><button data-admbill="${esc(a._id)}">${esc(L('Bill'))}</button><button class="pri" data-admout="${esc(a._id)}">${esc(L('Discharge and bill'))}</button></div></td></tr>`).join('')}</table></div>`:`<p class="hint">${esc(L('No one admitted.'))}</p>`}
 ${O.length?`<h3 style="margin-top:16px">${esc(L('Discharged today'))}</h3><div class="wrap" style="max-height:none"><table class="apt bkt"><tr><th>${esc(L('Patient'))}</th><th>${esc(L('Bed'))}</th><th>${esc(L('Total'))}</th><th></th></tr>${O.map(a=>`<tr><td>${esc(a.name||a.ini)}</td><td>${esc(a.bedName)}</td><td><b>${sar(a.total)}</b></td><td><button data-inv="${esc(a._id)}">${esc(L('Invoice'))}</button></td></tr>`).join('')}</table></div>`:''}</section>`}
function rateModal(){modal(`<h3>${esc(L('Room rates'))}</h3><p class="hint">SAR per day for each bed type. Used when a patient is admitted.</p><div class="f">${BED_CLS.map(c=>`<label>${esc(L(c))}<input type="number" min="0" data-rate="${esc(c)}" value="${esc(BED_RATE(c)||'')}"></label>`).join('')}</div><div class="bar"><button id="x">${esc(L('Cancel'))}</button><button class="pri" id="rateOk">${esc(L('Save'))}</button></div>`)}
async function rateSave(){snap();S.bedRates={};document.querySelectorAll('[data-rate]').forEach(i=>{if(+i.value>0)S.bedRates[i.dataset.rate]=+i.value});markDirty();close();await saveNow(true);render()}

// ----- appointments that need approval
const _setupModal33=setupModal;setupModal=function(){_setupModal33.apply(this,arguments);const on=$('#bkOn');if(on&&!$('#bkAp'))on.closest('.days').insertAdjacentHTML('beforeend',`<label><input type="checkbox" id="bkAp" ${S.bookApprove?'checked':''}>${esc(L('Appointments need approval'))}</label>`)};
const _setupSave33=setupSave;setupSave=async function(){if($('#bkAp'))S.bookApprove=$('#bkAp').checked;return _setupSave33.apply(this,arguments)};
const _pubInfo33=pubInfo;pubInfo=function(){return{..._pubInfo33(),approve:!!S.bookApprove}};
const _bookDo33=bookDo;bookDo=async function(t){if(PT.info&&PT.info.approve){const _set=fb.runTransaction;fb.runTransaction=(db,fn)=>_set(db,tx=>fn(new Proxy(tx,{get(o,k){if(k==='set')return(ref,data,...r)=>{if(data&&data.status==='booked')data={...data,status:'requested'};return o.set(ref,data,...r)};const v=o[k];return typeof v==='function'?v.bind(o):v}})));try{await _bookDo33.apply(this,arguments)}finally{fb.runTransaction=_set}if(PT.v==='mine')toast(L('Waiting for approval'))}else await _bookDo33.apply(this,arguments)};
async function apptDecide(id,ok){const a=MOD.appt[id];if(!a)return;try{if(ok){await fb.updateDoc(fb.doc(fs,HP('appt'),id),{status:'booked',approvedBy:meDoc.name||'',approvedAt:Date.now()})}else{const b=fb.writeBatch(fs);b.delete(fb.doc(fs,HP('appt'),id,'p','info'));b.delete(fb.doc(fs,HP('appt'),id));await b.commit()}
 if(a.uid)await sendNotif(a.uid,ok?`Your visit with ${staffName(a.staff)} on ${fmtDate(a.date)} is confirmed.`:`Sorry, your requested visit with ${staffName(a.staff)} on ${fmtDate(a.date)} could not be confirmed. Please choose another time.`);logAct('approve',`Appointment ${ok?'approved':'rejected'}: ${staffName(a.staff)} ${a.date}`)}catch(e){toast(fbErr(e))}}
function deskApprove(){if(view!=='booking'||!frontDesk())return;document.querySelectorAll('tr[data-appt]').forEach(tr=>{const a=MOD.appt[tr.dataset.appt];if(!a||a.status!=='requested'||tr.dataset.rq)return;tr.dataset.rq=1;const st=tr.querySelector('.lga');if(st){st.className='lga ap-pending';st.textContent=L('Requested')}const t=tr.querySelector('.tacts');if(t)t.innerHTML=`<button class="pri" data-apok2="${esc(a._id)}">${esc(L('Approve'))}</button><button class="danger" data-apno2="${esc(a._id)}">${esc(L('Reject'))}</button>`})}
async function ptMineStatus(){if(screen!=='patient'||PT.v!=='mine'||!PT.mine)return;for(const m of PT.mine){if(m._st!==undefined||m.startMs<Date.now())continue;m._st='';try{const d=await fb.getDoc(fb.doc(fs,HPx(m.hid,'appt'),m.id));m._st=d.exists()?d.data().status:'gone'}catch(e){m._st='?'}}
 document.querySelectorAll('[data-ptcan]').forEach(b=>{const m=PT.mine.find(x=>x._k===b.dataset.ptcan||x.id===b.dataset.ptcan);if(!m||!m._st||b.parentNode.querySelector('.ptst'))return;if(m._st==='requested')b.insertAdjacentHTML('beforebegin',`<span class="lga ap-pending ptst">${esc(L('Waiting for approval'))}</span>`);if(m._st==='gone')b.insertAdjacentHTML('beforebegin',`<span class="lga ap-suspended ptst">${esc(L('Not confirmed'))}</span>`)})}

// ----- doctor: my patients
async function myPtNames(){for(const id in ADM.myAppt){const a=ADM.myAppt[id];if(a._p!==undefined)continue;a._p=null;try{const d=await fb.getDoc(fb.doc(fs,HP('appt'),id,'p','info'));a._p=d.exists()?d.data():{}}catch(e){a._p={}}}if(view==='mypt')render()}
function myPtHTML(){if(!myStaff)return pageWrap('My patients','',`<p class="hint">Your account is not linked to a doctor row.</p>`);const A=Object.values(ADM.myAppt).filter(a=>a.status!=='noshow').sort((a,b)=>(a.date+a.time).localeCompare(b.date+b.time)),M=Object.values(ADM.mine);
 const tm=a=>a.walkin?a.time.slice(1,3)+':'+a.time.slice(3,5):a.time.slice(0,2)+':'+a.time.slice(2);
 return pageWrap('My patients','',`<h3>${esc(L('Upcoming visits'))} (${A.length})</h3>${!ADM.myOk?`<p class="hint">${L('Loading…')}</p>`:A.length?`<div class="wrap" style="max-height:none"><table class="apt bkt"><tr><th>${esc(L('Date'))}</th><th>${esc(L('Patient'))}</th><th>${esc(L('Status'))}</th><th>${esc(L('Short note'))}</th></tr>${A.map(a=>`<tr><td><b>${esc(fmtDate(a.date))}</b> ${esc(tm(a))}</td><td>${esc((a._p&&a._p.name)||'…')}<small class="mut" style="display:block">${esc((a._p&&a._p.note)||'')}</small></td><td>${pill(a.status==='done'?'ap-active':a.status==='requested'?'ap-pending':'lg-save',a.status)}</td><td><input class="dnote" data-dnote="${esc(a._id)}" value="${esc(a.dnote||'')}" maxlength="120" placeholder="${esc(L('Follow-up next week'))}"></td></tr>`).join('')}</table></div><p class="hint">Short reminders only. Don't write medical details here.</p>`:`<p class="hint">${esc(L('No appointments.'))}</p>`}
 <h3 style="margin-top:18px">${esc(L('Admitted patients'))} (${M.length})</h3>${M.length?`<div class="wrap" style="max-height:none"><table class="apt bkt"><tr><th>${esc(L('Patient'))}</th><th>${esc(L('Bed'))}</th><th>${esc(L('Days'))}</th></tr>${M.map(a=>`<tr><td><b>${esc(a.name||a.ini)}</b></td><td>${esc(a.bedName)}</td><td>${daysIn(a.inAt)}</td></tr>`).join('')}</table></div>`:`<p class="hint">${esc(L('No one admitted.'))}</p>`}`)}

// ----- staff sign-up: choose doctor or nurse, admin approves as a role
let apJoin='';
const _applApprove33=applApprove;applApprove=function(uid){const a=appls[uid];if(!a)return;const f=a.f||{};if(apJoin===uid){apJoin='';return _applApprove33(uid)}
 modal(`<h3>${esc(L('Approve as'))}: ${esc(f.name||a.contact)}</h3><div class="f"><label>${esc(L('Role'))}<select id="apRole"><option value="pt" ${f.join!=='ft'&&f.join!=='nurse'?'selected':''}>${esc(L('Part-time doctor'))}</option><option value="ft" ${f.join==='ft'?'selected':''}>${esc(L('Full-time doctor'))}</option><option value="nurse" ${f.join==='nurse'?'selected':''}>${esc(L('Nurse'))}</option></select></label><label>${esc(L('Department'))}<select id="apDept"><option value="">—</option>${(S.depts||[]).map(d=>`<option value="${esc(d.id)}">${esc(d.name)}</option>`).join('')}</select></label></div>
 <div class="bar"><button id="x">${esc(L('Cancel'))}</button><button class="pri" id="apGo" data-uid="${esc(uid)}">${esc(L('Approve'))}</button></div>`)};
async function applApprove2(uid){const a=appls[uid];if(!a)return;const r=$('#apRole').value,dp=$('#apDept').value,f=a.f||{};close();
 if(r==='pt'&&!dp){apJoin=uid;return _applApprove33(uid)}
 if(!(isOwner||(meDoc.hosp||'main')===HID)){toast('You can only approve into your own hospital.');return}
 try{const b=fb.writeBatch(fs);let st=null;if(r!=='nurse'){st={id:'s'+Date.now().toString(36),name:f.name||a.contact,title:f.title||'GP',emp:'',mob:f.mob||(a.kind==='phone'?a.contact:''),pt:r==='pt',...(dp?{dept:dp}:{})};b.set(fb.doc(fs,'users',uid),{empId:a.contact,name:st.name,role:'employee',staff:st.id,hosp:HID,...(r==='pt'?{pt:true}:{}),...(dp?{dept:dp}:{})})}
  else b.set(fb.doc(fs,'users',uid),{empId:a.contact,name:f.name||a.contact,role:'nurse',hosp:HID,...(dp?{dept:dp}:{})});
  b.update(fb.doc(fs,'applicants',uid),{status:'active',hosp:HID,decided:Date.now(),by:authUser.uid,as:r});await b.commit();
  if(st){snap();S.staff.push(st);markDirty();await saveNow(true)}render();logAct('account',`Approved applicant ${f.name||a.contact} as ${r}`);toast(`${f.name||a.contact} approved. They can sign in now.`);applModal()}catch(e){toast(fbErr(e))}}

// ----- hooks
const _bedsHTML33=bedsHTML;bedsHTML=function(){return _bedsHTML33()+(admRole()?admPanel():'')};
const _render33=render;render=function(){_render33.apply(this,arguments);try{deskApprove();ptMineStatus()}catch(e){console.warn('v33',e)}};
document.addEventListener('input',e=>{if(e.target.closest&&e.target.closest('#blRows')||['blDays','blRate','blFee','blDisc'].includes(e.target.id))billTot()});
let dnT={};document.addEventListener('change',e=>{const t=e.target;if(t.dataset&&t.dataset.dnote){const id=t.dataset.dnote;fb.updateDoc(fb.doc(fs,HP('appt'),id),{dnote:t.value.trim().slice(0,120)}).then(()=>toast(L('Saved'))).catch(er=>toast(fbErr(er)))}});
document.addEventListener('click',async e=>{const t=e.target.closest('button');if(!t||screen!=='app')return;
 if(t.dataset.disch){e.stopImmediatePropagation();const a=Object.values(ADM.list).find(x=>x.bed===t.dataset.disch);if(a)billModal(a._id,true);else bedAct(t.dataset.disch,'clean');return}
 if(t.dataset.admbill){billModal(t.dataset.admbill,false);return}if(t.dataset.admout){billModal(t.dataset.admout,true);return}if(t.dataset.inv){invoice(ADM.out[t.dataset.inv]);return}
 if(t.id==='billAdd'){$('#blRows').insertAdjacentHTML('beforeend',$('#ov .box').dataset.blrow);return}if(t.dataset.blrm!==undefined){t.closest('.bil').remove();billTot();return}
 if(t.id==='blOk'){t.disabled=true;await billSave(t.dataset.id,!!t.dataset.dis);t.disabled=false;return}
 if(t.id==='rateBtn'){rateModal();return}if(t.id==='rateOk'){rateSave();return}
 if(t.dataset.apok2){e.stopImmediatePropagation();t.disabled=true;await apptDecide(t.dataset.apok2,true);return}if(t.dataset.apno2){e.stopImmediatePropagation();if(confirmBox(L('Reject this request?'))){t.disabled=true;await apptDecide(t.dataset.apno2,false)}return}
 if(t.id==='apGo'){t.disabled=true;await applApprove2(t.dataset.uid);return}},true);

if(!IC.mail)IC.mail='<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/>';

