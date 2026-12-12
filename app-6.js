// ---------- v51: demo sign-in accounts + "View as" for the owner
const DEMO_PW='Demo2026!';
const DEMO_ROLES=[['employee','doctor','Doctor'],['head','head','Head of department'],['nurse','nurse','Nurse'],['reception','reception','Receptionist'],['hr','hr','HR officer'],['store','store','Store officer'],['pharm','pharmacist','Pharmacist'],['maint','maint','Maintenance'],['quality','quality','Quality officer'],['fin','finance','Finance officer'],['support','support','Support staff']];
// Hospital admin is left out on purpose: a shared demo password must never hold admin rights.
async function demoLogins(hid){const code=hid.replace(/^demo-/,'').replace(/[^a-z0-9]/g,'').slice(0,6)||'demo',out=[];
 for(const [rl,slug,label] of DEMO_ROLES){const id=`demo${code}-${slug}`;
  try{const ex=await fb.getDoc(fb.doc(fs,'logins',id));if(ex.exists()){out.push({id,role:rl,label,ok:true});continue}
   const {uid,email}=await createLogin(id,DEMO_PW);
   const rec={empId:id,name:'Demo '+label,role:rl,mustChange:false,hosp:hid,demo:true};if(rl==='employee')rec.staff='demo0';if(rl==='head')rec.staff='demo1';
   const b=fb.writeBatch(fs);b.set(fb.doc(fs,'users',uid),rec);b.set(fb.doc(fs,'logins',id),{email,uid});await b.commit();out.push({id,uid,role:rl,label,ok:true})}
  catch(e){out.push({id,role:rl,label,ok:false,err:fbErr(e)});console.warn('demo login',id,e);if(String(e&&e.code).includes('too-many-requests'))break}}
 try{await fb.setDoc(fb.doc(fs,'hospitals',hid),{demoLogins:out.filter(x=>x.ok).map(({id,uid,role,label})=>({id,uid:uid||'',role,label}))},{merge:true})}catch(e){}
 return out}
function demoLoginsModal(hid){const L2=((hosps[hid]||{}).demoLogins)||[];
 modal(`<h3>${esc(L('Demo sign-in accounts'))}</h3><p class="hint">${esc(L('Everyone uses the same password'))}: <b>${DEMO_PW}</b>. ${esc(L('These accounts only see the demo hospital. Delete the demo when you finish showing it.'))}</p>
 ${L2.length?`<div class="tvwrap"><table class="tvtab"><thead><tr><th>${esc(L('Role'))}</th><th>${esc(L('Sign-in ID'))}</th></tr></thead><tbody>${L2.map(x=>`<tr><td>${esc(L(x.label))}</td><td><code>${esc(x.id)}</code></td></tr>`).join('')}</tbody></table></div>`:v47none('No demo accounts yet.')}
 <div class="bar">${L2.length?'':`<button id="dlMake" data-h="${esc(hid)}">${esc(L('Make demo accounts'))}</button>`}<button id="dlCsv" data-h="${esc(hid)}">${ic('dl')}CSV</button><button class="pri" id="x">${esc(L('Close'))}</button></div>`,true)}
// create the accounts right after the demo hospital is made
const _demoCreate51=demoCreate;demoCreate=async function(){const before=new Set(Object.keys(hosps||{}));await _demoCreate51.apply(this,arguments);
 const hid=HID&&HID.startsWith('demo-')&&!before.has(HID)?HID:Object.keys(hosps||{}).find(h=>h.startsWith('demo-')&&!before.has(h));if(!hid)return;
 toast(L('Making demo sign-in accounts…'));const out=await demoLogins(hid);hosps[hid]=hosps[hid]||{};hosps[hid].demoLogins=out.filter(x=>x.ok);
 const bad=out.filter(x=>!x.ok).length;toast(bad?`${out.length-bad} ${L('demo accounts made')}, ${bad} ${L('failed')}`:L('Demo accounts ready.'));demoLoginsModal(hid)};
// remove the accounts' access when the demo is deleted (their profiles and sign-in IDs are deleted)
const _demoDelete51=demoDelete;demoDelete=async function(h){const L2=((hosps[h]||{}).demoLogins)||[];await _demoDelete51.apply(this,arguments);
 try{if((await fb.getDoc(fb.doc(fs,'hospitals',h))).exists())return}catch(e){return} // not deleted (cancelled or failed)
 for(const x of L2){try{const b=fb.writeBatch(fs);if(x.uid)b.delete(fb.doc(fs,'users',x.uid));b.delete(fb.doc(fs,'logins',x.id));await b.commit()}catch(e){console.warn(e)}}};
// add a "Demo accounts" button next to each demo hospital on the Clients page
const _render51=render;render=function(){_render51.apply(this,arguments);try{if(screen!=='app')return;
 if(view==='clients'&&isOwner)document.querySelectorAll('.tacts').forEach(td=>{const del=td.querySelector('[data-demodel],[data-dmdel]');const h=del&&(del.dataset.demodel||del.dataset.dmdel||del.dataset.h);if(h&&!td.querySelector('[data-dlshow]'))td.insertAdjacentHTML('afterbegin',`<button data-dlshow="${esc(h)}">${esc(L('Demo accounts'))}</button>`)});
 v51ViewAsBar()}catch(e){console.warn('v51',e)}};
// ---------- View as (owner only): see the app as each role, without signing out
const VA={role:'',owner:false};
const VA_ROLES=[['admin','Hospital admin'],['head','Head of department'],['employee','Doctor'],['nurse','Nurse'],['reception','Receptionist'],['hr','HR officer'],['store','Store officer'],['pharm','Pharmacist'],['maint','Maintenance'],['quality','Quality officer'],['fin','Finance officer'],['support','Support staff'],['viewer','Viewer']];
const _computeRole51=computeRole;computeRole=function(){if(VA.role){isOwner=false;role=VA.role;const st=(S.staff||[]).filter(x=>!x.hide);myStaff=['employee','head'].includes(VA.role)&&st[0]?st[0].id:null;adminWarn='';return}return _computeRole51.apply(this,arguments)};
function viewAs(r){if(r){if(!VA.role)VA.owner=isOwner;if(!VA.owner)return;VA.role=r}else{if(!VA.role)return;VA.role='';isOwner=VA.owner}computeRole();MOD.key='';view='home';render();toast(r?`${L('Viewing as')} ${L((VA_ROLES.find(x=>x[0]===r)||[,''])[1])}`:L('Back to your own view'))}
function v51ViewAsBar(){const can=VA.role?VA.owner:isOwner;let bar=document.getElementById('vaBar');
 if(!can||screen!=='app'){if(bar)bar.remove();return}
 const sel=`<select id="vaSel" aria-label="${esc(L('View as'))}"><option value="">${esc(L('My own view (owner)'))}</option>${VA_ROLES.map(([k,l])=>`<option value="${k}" ${VA.role===k?'selected':''}>${esc(L(l))}</option>`).join('')}</select>`;
 const html=VA.role?`<div id="vaBar" class="vabar on" role="status"><b>${esc(L('Viewing as'))}:</b>${sel}<small>${esc(L('Changes you make here are real and saved as you.'))}</small><button id="vaExit">${esc(L('Exit'))}</button></div>`
  :`<div id="vaBar" class="vabar"><span>${esc(L('View as'))}</span>${sel}</div>`;
 if(bar){if(bar.dataset.k===VA.role+'|'+lang)return;bar.remove()}document.body.insertAdjacentHTML('beforeend',html);document.getElementById('vaBar').dataset.k=VA.role+'|'+lang}
document.addEventListener('change',e=>{if(e.target.id==='vaSel')viewAs(e.target.value)});
document.addEventListener('click',e=>{const t=e.target.closest('button');if(!t)return;
 if(t.id==='vaExit')viewAs('');else if(t.dataset.dlshow)demoLoginsModal(t.dataset.dlshow);
 else if(t.id==='dlMake'){t.disabled=true;demoLogins(t.dataset.h).then(o=>{hosps[t.dataset.h]=hosps[t.dataset.h]||{};hosps[t.dataset.h].demoLogins=o.filter(x=>x.ok);demoLoginsModal(t.dataset.h)})}
 else if(t.id==='dlCsv'){const L2=((hosps[t.dataset.h]||{}).demoLogins)||[];v49csv('demo-accounts',[['Role','Sign-in ID','Password'],...L2.map(x=>[x.label,x.id,DEMO_PW])])}});
{const st=document.createElement('style');st.textContent=`.vabar{position:fixed;inset-inline-end:14px;bottom:84px;z-index:60;display:flex;gap:8px;align-items:center;background:var(--card);border:1px solid var(--line);border-radius:999px;padding:6px 8px 6px 14px;box-shadow:0 10px 30px -10px rgba(11,18,32,.35);font-size:13px}
.vabar select{min-height:34px!important;padding:4px 10px!important;font-size:13px}.vabar.on{inset-inline:12px;bottom:84px;border-radius:16px;flex-wrap:wrap;background:#FEF3C7;border-color:#F59E0B;color:#451A03}.vabar.on small{flex:1;min-width:160px}
@media(min-width:900px){.vabar{bottom:18px}.vabar.on{inset-inline-start:auto;max-width:720px}}`;document.head.appendChild(st)}
Object.assign(AR,{'Demo sign-in accounts':'حسابات الدخول التجريبية','Everyone uses the same password':'الجميع يستخدم كلمة المرور نفسها','These accounts only see the demo hospital. Delete the demo when you finish showing it.':'هذه الحسابات ترى المستشفى التجريبي فقط. احذفه عند الانتهاء من العرض.','Sign-in ID':'معرّف الدخول','No demo accounts yet.':'لا توجد حسابات تجريبية بعد.','Make demo accounts':'إنشاء حسابات تجريبية','Making demo sign-in accounts…':'جارٍ إنشاء حسابات الدخول التجريبية…','demo accounts made':'حساب تجريبي أُنشئ','failed':'فشل','Demo accounts ready.':'الحسابات التجريبية جاهزة.','Demo accounts':'الحسابات التجريبية',
'View as':'العرض كـ','Viewing as':'العرض كـ','My own view (owner)':'عرضي الخاص (المالك)','Changes you make here are real and saved as you.':'أي تغيير هنا حقيقي ويُحفظ باسمك.','Exit':'خروج','Back to your own view':'عدت إلى عرضك الخاص','Hospital admin':'مدير المستشفى','Head of department':'رئيس القسم','Doctor':'طبيب','Nurse':'ممرض','Receptionist':'موظف الاستقبال','HR officer':'موظف الموارد البشرية','Store officer':'أمين المستودع','Pharmacist':'صيدلي','Maintenance':'الصيانة','Quality officer':'مسؤول الجودة','Finance officer':'موظف المالية','Support staff':'موظفو الدعم','Viewer':'مشاهد'});

// ---------- v52: much fuller demo hospital (roster for 30 staff over two months, nurses, equipment, stock, wards, money, quality)
async function demoSeedMore(hid){
 const H=p=>'hospitals/'+hid+'/'+p,now=Date.now(),D=864e5,uid=authUser.uid,td=new Date(),iso=d=>isoD(d),day=n=>iso(new Date(now+n*D));
 const ym0=iso(td).slice(0,7),nx=new Date(td.getFullYear(),td.getMonth()+1,1),ym1=iso(nx).slice(0,7);
 const nd=ym=>{const[y,m]=ym.split('-').map(Number);return new Date(y,m,0).getDate()};
 const pick=(a,i)=>a[i%a.length];
 let cfg={};try{const c=await fb.getDoc(fb.doc(fs,H('app/config')));cfg=c.exists()?c.data():{}}catch(e){}
 const has=c=>(cfg.codes||[]).some(x=>x.c===c);const DC=has('D')?'D':'',NC=has('N')?'N':'',EC=has('E')?'E':'',AL=has('AL')?'AL':'',SL=has('SL')?'SL':'';
 // departments + staff
 const depts=[{id:'d1',name:'Emergency'},{id:'d2',name:'Internal medicine'},{id:'d3',name:'Pediatrics'},{id:'d4',name:'Intensive care'},{id:'d5',name:'Surgery'},{id:'d6',name:'Nursing'}];
 const old=(cfg.staff||[]).filter(s=>/^demo\d$/.test(s.id));
 const docN=['Dr Demo Alanazi','Dr Demo Alqahtani','Dr Demo Alharbi','Dr Demo Alotaibi','Dr Demo Alshehri','Dr Demo Alzahrani','Dr Demo Alghamdi','Dr Demo Aldosari','Dr Demo Almutairi','Dr Demo Alshammari','Dr Demo Albalawi','Dr Demo Alrashidi','Dr Demo Alenezi','Dr Demo Alsubaie','Dr Demo Alyami','Dr Demo Almalki','Dr Demo Asiri','Dr Demo Alamri','Dr Demo Hakami','Dr Demo Alfaifi'];
 const nurN=['Nurse Demo Maria','Nurse Demo Joy','Nurse Demo Aisha','Nurse Demo Reem','Nurse Demo Grace','Nurse Demo Fatima','Nurse Demo Anna','Nurse Demo Noura','Nurse Demo Liza','Nurse Demo Sara'];
 const titles=['Consultant','Consultant','Specialist','Specialist','Specialist','Resident','Resident','GP'];
 const langs=['Arabic, English','English, Arabic','Arabic, English, Urdu','English, Tagalog'];
 const staff=docN.map((n,i)=>({...(old.find(o=>o.id==='demo'+i)||{}),id:'demo'+i,name:n,title:pick(titles,i),dept:depts[i%5].id,room:String(101+i),langs:pick(langs,i),pt:i===7||i===19}))
  .concat(nurN.map((n,i)=>({id:'demon'+i,name:n,title:i<2?'Charge nurse':'Staff nurse',dept:'d6',room:'',langs:pick(langs,i+2),pt:false})));
 const ops=[];const put=(p,d)=>ops.push([p,d]);
 put(H('app/config'),{...cfg,depts,staff,org:cfg.org||'Demo Hospital (sample data)',visit:{from:'16:00',to:'21:00',max:2},kpi:{erWait:60,occ:85,rating:4,eqDue:0}});
 put(H('private/contacts'),{m:Object.fromEntries(staff.map((s,i)=>[s.id,'05000'+String(10000+i).slice(-5)])),e:Object.fromEntries(staff.map((s,i)=>[s.id,'E'+(2001+i)]))});
 // roster: two months, rotation D D N N off off (doctors) and D D E N off off (nurses), a few leave blocks
 for(const [i,s] of staff.entries()){const m={};for(const ym of [ym0,ym1]){const mm={},n=nd(ym);
   for(let d=1;d<=n;d++){const k=(d+i)%6;if(s.pt){if((d+i)%5===0&&DC)mm[d]=DC;continue}
    const c=s.id.startsWith('demon')?[DC,DC,EC||DC,NC,'',''][k]:[DC,DC,NC,NC,'',''][k];if(c)mm[d]=c}
   if(AL&&i%7===3){const st=(i*3)%20+3;for(let d=st;d<st+5&&d<=n;d++)mm[d]=AL}
   if(SL&&i===11&&ym===ym0){const t=td.getDate();mm[t]=SL}
   m[ym]=mm}put(H('sched/'+s.id),{staff:s.id,m})}
 // staff records: licences, BLS/ACLS, contracts, CME
 staff.forEach((s,i)=>{const lic=[-5,12,25,40,55,90,200,320,400,500][i%10];put(H('hrrec/'+s.id),{dept:s.dept,licNo:'SCFHS-'+(18000+i*37),licExp:day(lic),blsExp:day(((i*53)%400)-20),aclsExp:s.id.startsWith('demon')?'':day(((i*71)%500)+30),conType:s.pt?'Part-time':'Full-time',conEnd:day(((i*97)%700)+45),notes:'',cme:[{t:'Advanced airway workshop',prov:'SCFHS',date:day(-60-i*3),h:6},{t:'Sepsis update',prov:'Demo Hospital',date:day(-20-i),h:2}],updated:now,by:'Demo HR'})});
 // leave requests
 [[2,'annual',10,14,'pending','Family visit'],[5,'annual',20,26,'pending','Travel'],[9,'emergency',2,3,'pending','Family emergency'],[1,'annual',-20,-12,'approved',''],[4,'sick',-6,-5,'approved','Flu'],[13,'annual',30,40,'approved','Umrah'],[16,'study',8,9,'approved','Conference'],[6,'annual',4,8,'rejected','Too many on leave that week']].forEach(([si,type,a,b,status,reason],i)=>{const s=staff[si];put(H('leave/lv'+i),{uid:'demo-u'+si,staff:s.id,name:s.name,dept:s.dept,type,from:day(a),to:day(b),reason,status,at:now-(i+1)*36e5,conf:0,...(status!=='pending'?{decided:now-i*36e5,by:'Demo Admin'}:{})})});
 // announcements and shift handovers
 [['Fire drill on Sunday','Fire drill at 10:00. Follow the evacuation plan.'],['New infusion pumps arrive next week','Training sessions on Monday and Tuesday at 13:00 in the skills lab.'],['CBAHI survey preparation','Please review your unit policies and sign them in Policies and SOPs.']].forEach(([title,body],i)=>put(H('ann/an'+i),{title,body,until:day(14),roles:[],by:uid,byName:'Demo Admin',at:now-i*864e5,reads:{}}));
 [['Ward 3A','night',[['Ward 3A · B1','AK'],['Ward 3A · B3','FH'],['Ward 3A · B5','RT']],'Bed 3 needs repeat potassium at 06:00. Bed 5 family meeting at 10:00.'],['ER','day',[['ER bay 1','DM1'],['ER bay 2','DM2']],'Two waiting for CT. One admission pending a bed in ICU.'],['ICU','night',[['ICU · I2','MS'],['ICU · I4','NA']],'I2 weaning plan at 08:00. I4 on noradrenaline, stable.']].forEach(([unit,shift,items,notes],i)=>put(H('ho/ho'+i),{date:day(-i),shift,unit,items:items.map(([bed,ini])=>({bed,ini})),notes,from:uid,fromName:pick(nurN,i),at:now-i*12*36e5,ack:{}}));
 // attendance today for people on duty
 const dnum=td.getDate();staff.forEach((s,i)=>{const k=(dnum+i)%6;if(s.pt||k>3)return;const inAt=new Date(td.getFullYear(),td.getMonth(),dnum,k<2?7:19,50+(i%9)).getTime();if(inAt>now)return;put(H('att/demo-u'+i+'_'+iso(td)),{uid:'demo-u'+i,staff:s.id,name:s.name,role:s.id.startsWith('demon')?'nurse':'employee',date:iso(td),in:inAt,code:'demo'})});
 // equipment and repair tickets
 const EQ=[['Defibrillator','BM-0043','ER resus 2',-3,'ok'],['Ventilator','BM-0108','ICU bed 2',20,'ok'],['Ventilator','BM-0109','ICU bed 4',45,'ok'],['Infusion pump','BM-0231','Ward 3A',90,'ok'],['Infusion pump','BM-0232','Ward 3B',5,'ok'],['Syringe pump','BM-0240','ICU',150,'ok'],['ECG machine','BM-0310','ER',30,'svc'],['Portable X-ray','BM-0402','Radiology',75,'ok'],['Ultrasound','BM-0405','ER',110,'ok'],['Suction unit','BM-0501','OR 2',-12,'svc'],['Anaesthesia machine','BM-0520','OR 1',60,'ok'],['Blood gas analyser','BM-0610','ICU',14,'ok'],['Glucometer','BM-0701','Ward 3A',200,'ok'],['Crash cart','BM-0801','Ward 3B',8,'ok'],['Oxygen concentrator','BM-0902','Ward 3B',240,'ok']];
 EQ.forEach(([n,t,l,nx,st],i)=>put(H('equip/eqx'+i),{name:n,tag:t,loc:l,every:180,last:day(nx-180),next:day(nx),st,at:now,upd:now}));
 [['eqx6','ECG machine','BM-0310','Leads give a noisy signal','work'],['eqx9','Suction unit','BM-0501','Weak suction pressure','work'],['eqx3','Infusion pump','BM-0231','Occlusion alarm with no blockage','open'],['eqx13','Crash cart','BM-0801','Drawer lock broken','open'],['eqx1','Ventilator','BM-0108','Flow sensor error','done']].forEach(([eq,name,tag,problem,status],i)=>put(H('tix/tx'+(i+1)),{eq,name,tag,problem,by:uid,byName:pick(nurN,i),status,at:now-(i+1)*5*36e5,...(status==='work'?{startAt:now-i*36e5}:{}),...(status==='done'?{fix:'Sensor replaced and tested',doneAt:now-36e5,doneBy:'Demo Biomedical'}:{})}));
 // stock, suppliers, requests, purchasing
 const IT=[['Surgical gloves (M)','box',38,40],['Surgical gloves (L)','box',12,40],['IV cannula 20G','pc',260,200],['IV cannula 22G','pc',90,150],['Normal saline 1L','bag',140,120],['Ringer lactate 1L','bag',35,80],['Syringe 5 ml','pc',900,500],['Syringe 10 ml','pc',300,400],['Gauze 10x10','pack',75,100],['Alcohol swabs','box',22,30],['N95 masks','box',8,20],['Surgical masks','box',60,50],['Urinary catheter 16Fr','pc',44,30],['ECG electrodes','pack',15,25],['Hand sanitiser 500 ml','bottle',70,60]];
 IT.forEach(([name,unit,qty,min],i)=>put(H('items/itx'+i),{name,unit,qty,min,loc:i%2?'Ward store':'Main store',cat:'Medical consumables',batches:[{lot:'L'+(4100+i),exp:day(60+i*30),qty}],ctl:false,at:now,updated:now}));
 IT.slice(0,10).forEach(([name],i)=>put(H('moves/mvx'+i),{item:'itx'+i,name,type:i%3?'out':'in',qty:i%3?10+i:100,dept:i%3?pick(['ER','Ward 3A','ICU','OR'],i):'',note:i%3?'Supply request':'Delivery',by:uid,byName:'Demo Store',at:now-i*7*36e5}));
 [['MedSupply Arabia','Khalid','0110000001','orders@medsupply.example'],['Gulf Surgical Co.','Huda','0120000002','sales@gulfsurgical.example'],['Riyadh Pharma Trading','Omar','0110000003','info@rpt.example'],['Clean Linen Services','Maha','0110000004','care@cleanlinen.example']].forEach(([name,contact,phone,email],i)=>put(H('suppliers/sp'+i),{name,contact,phone,email,at:now}));
 [['ER',[['Surgical gloves (L)',10,'itx1'],['N95 masks',5,'itx10']],'pending'],['Ward 3A',[['IV cannula 22G',50,'itx3']],'pending'],['ICU',[['ECG electrodes',10,'itx13']],'issued']].forEach(([dept,lines,status],i)=>put(H('sreq/sr'+i),{uid,name:pick(nurN,i),dept,lines:lines.map(([name,qty,item])=>({name,qty,item})),note:'',status,at:now-i*864e5,...(status==='issued'?{by:'Demo Store',decided:now-36e5}:{})}));
 [['ER',[['N95 masks',100]],'Running low before flu season','4,500 SAR','pending'],['ICU',[['Syringe pump',2]],'Replace old pumps','18,000 SAR','approved'],['Ward 3B',[['Ringer lactate 1L',300]],'Monthly order','2,100 SAR','ordered']].forEach(([dept,lines,reason,est,status],i)=>put(H('pr/prx'+i),{uid,name:'Demo Head Nurse',dept,lines:lines.map(([name,qty])=>({name,qty})),reason,est,status,no:'D'+(301+i),at:now-(i+1)*864e5}));
 // sterile trays
 [['Major laparotomy set','T-01','sterile'],['Minor procedure set','T-02','sterile'],['Suturing set','T-03','used'],['Orthopaedic set','T-04','washing'],['Caesarean set','T-05','sterile'],['Dressing set','T-06','used']].forEach(([name,code,status],i)=>put(H('trays/tyx'+i),{name,code,status,at:now,...(status==='sterile'?{cycle:'AC-'+(770+i),sterAt:now-i*864e5,expAt:day(30-i*7)}:{}),...(status==='used'?{lastOt:'OR '+(1+i%2),usedAt:now-36e5}:{})}));
 // more beds (Ward 3B, ICU), meals, housekeeping
 const BED_INI=['AK','MS','FH','NA','RT','LQ','SB','HZ','OM','YD'];const occ=[];
 ['B1','B2','B3','B4','B5','B6','B7','B8'].forEach((b,i)=>{const st=i<6?'occ':i===6?'clean':'free';const ini=st==='occ'?pick(BED_INI,i+3):'';put(H('beds/w3b'+i),{ward:'Ward 3B',name:b,cls:'General',st,ini,since:now-(i+2)*5*36e5,upd:now});if(st==='occ')occ.push(['w3b'+i,'Ward 3B',b,ini])});
 ['I1','I2','I3','I4','I5','I6'].forEach((b,i)=>{const st=i<5?'occ':'free';const ini=st==='occ'?pick(BED_INI,i+5):'';put(H('beds/icu'+i),{ward:'ICU',name:b,cls:'ICU',st,ini,since:now-(i+1)*20*36e5,upd:now});if(st==='occ')occ.push(['icu'+i,'ICU',b,ini])});
 for(let i=0;i<6;i++)occ.push(['bed'+i,'Ward 3A','B'+(i+1),'']);
 const DT=['normal','diab','salt','soft','renal','liquid','npo','normal','diab','child'];const served={};
 occ.forEach(([bed,ward,name,ini],i)=>{put(H('diet/'+bed),{bed,bedName:ward+' · '+name,ward,ini:ini||pick(BED_INI,i),type:pick(DT,i),note:i===2?'No nuts':'',by:uid,at:now});if(i%2===0)served[bed+'_b']=now-3*36e5});
 put(H('dietd/'+iso(td)),{served});
 [['ER',4,['Bays cleaned','Floors mopped','Sharps bins checked']],['Ward 3A toilets',2,['Toilets cleaned','Soap and paper refilled']],['ICU',6,['High-touch surfaces wiped','Bins emptied']],['OR corridor',8,['Floor mopped','Doors wiped']]].forEach(([name,every,list],i)=>put(H('hka/hk'+i),{name,every,list,by:uid,byName:'Demo Admin',at:now}));
 for(let i=0;i<10;i++)put(H('hkl/hl'+i),{kind:'round',area:'hk'+(i%4),items:[0],note:'',by:uid,byName:'Demo Housekeeping',at:now-i*2*36e5});
 // transport, waste, linen, files, visitors, codes
 [['wheel','routine','AK','Ward 3A','X-ray','new'],['stretch','urgent','DM2','ER','CT','acc'],['porter','routine','FH','Ward 3B','Discharge lounge','pick'],['stretch','emerg','MS','ER','ICU','done'],['wheel','routine','NA','Clinic 4','Lab','done'],['amb','routine','RT','Ward 3A','Other hospital','done']].forEach(([mode,urg,ini,from,to,status],i)=>put(H('tr/tp'+i),{mode,urg,ini,from,to,note:i===1?'Oxygen':'',status,by:uid,byName:pick(nurN,i),at:now-(i+1)*50*6e4,...(status!=='new'?{accAt:now-(i+1)*45*6e4,accBy:'demo-sup',accName:'Demo Porter'}:{}),...(['pick','done'].includes(status)?{pickAt:now-(i+1)*40*6e4}:{}),...(status==='done'?{doneAt:now-(i+1)*25*6e4}:{})}));
 for(let i=0;i<24;i++){const dd=new Date(now-i*864e5);if(iso(dd).slice(0,7)!==ym0)break;put(H('waste/wl'+i),{kind:'log',date:iso(dd),dept:pick(['ER','Ward 3A','ICU','OR','Lab'],i),type:pick(['inf','sharps','gen','pharm','inf'],i),bags:1+i%3,kg:Math.round((2+(i*7)%9+(i%3)*.5)*10)/10,by:uid,byName:'Demo Support',at:dd.getTime()})}
 [[3,'EcoMed Waste','MW-1042',182.5],[10,'EcoMed Waste','MW-1031',164]].forEach(([ago,contractor,manifest,kg],i)=>{const dd=new Date(now-ago*864e5);if(iso(dd).slice(0,7)===ym0)put(H('waste/wp'+i),{kind:'pickup',date:iso(dd),contractor,manifest,kg,by:uid,byName:'Demo Support',at:dd.getTime()})});
 const LN=['sheet','pillow','blanket','towel','gown','scrubs'];
 [['ward-3a','Ward 3A'],['ward-3b','Ward 3B'],['icu','ICU']].forEach(([id,ward],w)=>put(H('linen/'+id),{ward,items:Object.fromEntries(LN.map((k,i)=>[k,{clean:20+((i+w)*7)%25,out:5+i,lost:i===2&&w===0?3:0,par:40}])),upd:now}));
 for(let i=0;i<6;i++)put(H('linenl/ll'+i),{ward:pick(['Ward 3A','Ward 3B','ICU'],i),item:pick(LN,i),act:pick(['out','in','lost'],i),qty:4+i,by:uid,byName:'Demo Support',at:now-i*36e5});
 [['F-10231',true,'Dr Demo Alanazi','Clinic 2',-2],['F-10232',true,'Medical records review','Quality office',20],['F-10233',true,'Dr Demo Alharbi','Ward 3A',6],['F-10234',false],['F-10235',false],['F-10236',false],['F-10237',true,'Insurance office','Finance',30],['F-10238',false]].forEach(([fileNo,out,holder,loc,dueH],i)=>put(H('mrf/'+fileNo),{fileNo,out,holder:out?holder:'',loc:out?loc:'',outAt:out?now-5*36e5:null,due:out?now+dueH*36e5:null,hist:out?[{t:'out',to:holder,loc,at:now-5*36e5,by:'Demo Records'}]:[{t:'in',to:'',loc:'',at:now-3*864e5,by:'Demo Records'}],at:now-10*864e5,by:uid}));
 [['Khalid','4471','Ward 3A','B1','AK',false],['Mona','2290','Ward 3A','B3','FH',false],['Saad','8812','ICU','I2','MS',false],['Huda','1203','Ward 3B','B2','LQ',true],['Fahad','7781','Ward 3A','B5','RT',true],['Lama','5530','ICU','I4','NA',true]].forEach(([name,id4,ward,bed,ini,left],i)=>put(H('vis/vs'+i),{name,id4,phone:'',ward,bed,ini,inAt:now-(i+1)*40*6e4,date:iso(td),outAt:left?now-i*10*6e4:null,by:uid,byName:'Demo Reception',at:now-(i+1)*40*6e4}));
 [['blue','ER bay 1',3],['red','Kitchen',9]].forEach(([code,loc,ago],i)=>put(H('codes/cd'+i),{code,loc,status:'clear',resp:{['demo-u'+i]:{at:now-ago*864e5+120000,name:staff[i].name}},by:uid,byName:'Demo Nurse',at:now-ago*864e5,clearAt:now-ago*864e5+15*6e4,clearBy:'Demo Charge Nurse'}));
 // money: price list, salaries, claims
 [['CONS-GP','General consultation','cons',200,150],['CONS-SP','Specialist consultation','cons',300,250],['CONS-CN','Consultant consultation','cons',400,320],['LAB-CBC','Complete blood count','lab',60,45],['LAB-BMP','Basic metabolic panel','lab',90,70],['RAD-CXR','Chest X-ray','rad',150,120],['RAD-US','Abdominal ultrasound','rad',350,280],['RAD-CT','CT head','rad',900,750],['PROC-DRS','Wound dressing','proc',80,60],['PROC-SUT','Suturing (simple)','proc',250,200]].forEach(([code,name,cat,cash,ins],i)=>put(H('svc/sv'+i),{kind:'svc',code,name,cat,cash,ins,vat:true,active:true,by:uid,at:now,upd:now}));
 put(H('sal/_rates'),{oldEmp:9.75,oldEr:11.75,newEmp:10.75,newEr:12.75,nonEmp:0,nonEr:2,cap:45000});
 staff.forEach((s,i)=>{const nurse=s.id.startsWith('demon'),b=nurse?7000+i*150:[28000,26000,18000,17500,17000,12000,11500,10000][i%8];put(H('sal/'+s.id),{basic:b,housing:Math.round(b*.25),transport:Math.round(b*.1),other:0,gosi:i%4===0?'old':i%4===1?'new':'non',iban:'SA00000000000000000000'+String(1000+i).slice(-4),bank:pick(['Al Rajhi','SNB','Riyad Bank'],i),noOt:false})});
 const INS=[{id:'i1',n:'Bupa Arabia',lic:'7000'},{id:'i2',n:'Tawuniya',lic:'7001'},{id:'i3',n:'MedGulf',lic:'7002'},{id:'i4',n:'Al Rajhi Takaful',lic:'7003'}];
 put(H('claimcfg/cfg'),{ins:INS,license:'10000000',mode:'test',at:now,by:uid});
 const CST=['paid','paid','appr','part','rej','sub','sub','resub','draft','paid','rej','sub','appr','paid','sub'],WHY=['preauth','docs','code','elig'];
 CST.forEach((st,i)=>{const amt=[450,1200,300,2650,800,350,5400,900,220,760,1900,610,3100,480,1500][i],sub=st==='draft'?'':day(-((i*9)%80)-3),appr=['appr','paid'].includes(st)?amt:st==='part'?Math.round(amt*.7):st==='rej'?0:null;
  put(H('claim/clx'+i),{file:'F-'+(20400+i*7),visit:day(-((i*9)%80)-5),ins:INS[i%4].id,ty:pick(['op','op','er','ip','day'],i),doc:staff[i%8].id,pa:i%3===0?'PA-'+(55100+i):'',nphiesId:st==='draft'?'':'NPH-'+(880000+i),amt,st,sub,appr,paid:st==='paid'?amt:null,why:st==='rej'?pick(WHY,i):'',note:'',at:now-i*864e5,by:uid,hist:[{st,at:now-i*864e5,by:'Demo Finance'}]})});
 // quality: risks, audits, compliance, incidents are already in the base demo
 [['Network outage stops the roster and ER board','info',3,5,'Second internet line, offline viewing','Order backup line from a second provider','IT manager','treat'],['Wrong patient on a board (initials only)','safety',2,4,'Initials plus file number, two-person check','Add bed number on every board','Charge nurse','open'],['Expired sterile trays used in theatre','safety',2,5,'Expiry date on every tray','Daily expiry check in CSSD','CSSD supervisor','treat'],['Licence of a doctor expires unnoticed','comp',3,4,'Expiry alerts 60 days ahead','Monthly HR review','HR officer','open'],['Patient data shared on personal phones','priv',3,4,'Policy signed by staff','Awareness session and spot checks','Quality officer','open'],['Power cut in ICU','fac',1,5,'Generator tested monthly','UPS for ventilators','Facilities manager','acc']].forEach(([title,cat,lik,imp,ctrl,act,owner,st],i)=>put(H('risk/rk'+i),{title,cat,lik,imp,ctrl,act,owner,rev:day([30,-5,60,14,-2,90][i]),st,by:uid,byName:'Demo Quality',at:now,made:now-i*864e5}));
 [['ISO 9001 internal audit - ER','iso9001',day(-20),'Emergency department','done',[{t:'Two policies past their review date',sev:'minor',act:'Review and re-sign',owner:'ER head',due:day(-2),done:false},{t:'Training records complete',sev:'obs',act:'',owner:'',due:'',done:true}]],['Information security walk-round','iso27001',day(-5),'Front desk, records room','done',[{t:'Unlocked screen at front desk',sev:'minor',act:'Screen lock after 5 minutes',owner:'IT',due:day(10),done:false}]],['CBAHI mock survey','cbahi',day(25),'Whole hospital','plan',[]]].forEach(([title,fw,date,scope,st,find],i)=>put(H('aud/au'+i),{title,fw,date,scope,lead:'Demo Quality',st,find,by:uid,byName:'Demo Quality',at:now}));
 put(H('comp/pdpl'),{items:{p2:{st:'done',note:'Initials-only boards in use',by:uid,byName:'Demo Quality',at:now},p5:{st:'prog',note:'Breach procedure drafted',by:uid,byName:'Demo Quality',at:now}}});
 put(H('comp/iso9001'),{items:{q1:{st:'done',note:'',by:uid,byName:'Demo Quality',at:now},q3:{st:'done',note:'',by:uid,byName:'Demo Quality',at:now},q7:{st:'prog',note:'Audit plan for the year approved',by:uid,byName:'Demo Quality',at:now}}});
 // jobs and applicants
 [['jb0','Emergency physician (part-time)','d1','pt'],['jb1','Staff nurse - ICU','d4','ft']].forEach(([id,title,dept,type])=>put(H('jobs/'+id),{title,dept,type,status:'open',req:'Valid SCFHS licence, BLS and ACLS.',hosp:hid,hospName:'Demo Hospital',at:now-5*864e5,updated:now}));
 [['Dr Demo Applicant One','jb0','Emergency physician (part-time)','submitted'],['Dr Demo Applicant Two','jb0','Emergency physician (part-time)','interview'],['Nurse Demo Applicant','jb1','Staff nurse - ICU','review'],['Nurse Demo Applicant Two','jb1','Staff nurse - ICU','submitted']].forEach(([name,job,jobTitle,stage],i)=>put(H('apps/ap'+i),{job,jobTitle,uid:'demo-app'+i,name,contact:'applicant'+i+'@example.com',internal:false,staff:'',stage,msg:'I am interested in this position.',at:now-i*864e5,hist:[{stage,at:now-i*864e5,by:'Demo HR'}]}));
 // more appointments today and tomorrow
 for(let i=0;i<16;i++){const dd=i<10?iso(td):day(1),hh=String(8+(i%10)).padStart(2,'0'),mm=i%2?'30':'00',sid='demo'+(i%6+2),id=sid+'_'+dd+'_'+hh+mm;
  put(H('appt/'+id),{staff:sid,date:dd,time:hh+mm,uid:'demo-patient',status:i<10?(i<4?'done':i<6?'checked':'booked'):'booked',token:20+i,at:now});put(H('appt/'+id+'/p/info'),{uid:'demo-patient',name:'Demo Patient '+(30+i),phone:'0500000000',note:''})}
 // write in small batches, one collection at a time, so one problem never blocks everything else
 let ok=0,bad=[];for(let i=0;i<ops.length;i+=150){const part=ops.slice(i,i+150);try{const b=fb.writeBatch(fs);part.forEach(([p,d])=>b.set(fb.doc(fs,p),d));await b.commit();ok+=part.length}
  catch(e){for(const [p,d] of part){try{await fb.setDoc(fb.doc(fs,p),d);ok++}catch(e2){bad.push(p.split('/')[2])}}}}
 if(bad.length)console.warn('demo seed skipped',[...new Set(bad)]);return{ok,bad}}
// run it right after the base demo data, before the demo sign-in accounts are made
const _demoCreate52=demoCreate;demoCreate=async function(){const before=new Set(Object.keys(hosps||{}));
 const _dl=demoLogins;let hidSeen='';demoLogins=async function(hid){hidSeen=hid;try{const r=await fb.getDoc(fb.doc(fs,'hospitals/'+hid+'/app/config'));if(!r.exists())return [];toast(L('Adding sample data…'));const res=await demoSeedMore(hid);if(res.bad.length)toast(L('Some sample data could not be added.'))}catch(e){console.warn('demo seed',e)}return _dl.apply(this,arguments)};
 try{await _demoCreate52.apply(this,arguments)}finally{demoLogins=_dl}
 // the base demo failed half-way: remove the empty hospital so nobody gets stuck on it
 const hid=hidSeen||Object.keys(hosps||{}).find(h=>h.startsWith('demo-')&&!before.has(h));if(!hid)return;
 try{const r=await fb.getDoc(fb.doc(fs,'hospitals/'+hid+'/app/config'));if(!r.exists()){if(HID===hid)switchHosp('main');await fb.deleteDoc(fb.doc(fs,'hospitals',hid));toast(L('The demo hospital could not be created. Please try again.'))}}catch(e){}};
Object.assign(AR,{'Adding sample data…':'جارٍ إضافة البيانات التجريبية…','Some sample data could not be added.':'تعذر إضافة بعض البيانات التجريبية.','The demo hospital could not be created. Please try again.':'تعذر إنشاء المستشفى التجريبي. حاول مرة أخرى.'});

// v52.1: deleting a demo never stops half-way: skip what cannot be read, always remove the hospital itself
demoDelete=async function(h){if(!(isOwner||VA.owner)||(((hosps[h]||{}).plan||{}).status!=='demo'))return;if(!confirm(`Delete ${hospName(h)} and all its sample data?`))return;
 const L2=((hosps[h]||{}).demoLogins)||[];toast(L('Deleting the demo…'));if(HID===h)switchHosp('main');
 const cols=[...new Set([...BK_COLS,'swapb','att','inc','pol','equip','tix','pfb','errs','msg','sched','app','private','pub','leave','avail','req','hrrec','ann','ho','items','moves','sreq','pr','suppliers','trays','beds','adm','diet','dietd','hka','hkl','tr','waste','linen','linenl','mrf','vis','codes','badge','svc','dfee','sal','payrun','payslip','claim','claimcfg','risk','aud','comp','jobs','apps','appt','er','ot','queue','pay','kpi','fhirkey'])];let skipped=0;
 for(const c of cols){try{const q=await fb.getDocs(fb.collection(fs,HPx(h,c)));const refs=[];for(const d of q.docs){refs.push(d.ref);if(c==='appt')refs.push(fb.doc(fs,HPx(h,'appt'),d.id,'p','info'))}
   for(let i=0;i<refs.length;i+=300){const b=fb.writeBatch(fs);refs.slice(i,i+300).forEach(r=>b.delete(r));await b.commit()}}catch(e){skipped++}}
 for(const x of L2){try{const b=fb.writeBatch(fs);if(x.uid)b.delete(fb.doc(fs,'users',x.uid));b.delete(fb.doc(fs,'logins',x.id));await b.commit()}catch(e){}}
 try{await fb.deleteDoc(fb.doc(fs,'hospitals',h));logAct('account','Deleted a demo hospital');toast(L('Deleted.'))}catch(e){toast(fbErr(e))}};
Object.assign(AR,{'Deleting the demo…':'جارٍ حذف المستشفى التجريبي…','Deleted.':'تم الحذف.'});

// ---------- v53: search everywhere — side menu search, settings search, and settings in every search
const SRCH={idx:null,lang:'',q:'',focus:false};
// Build a list of every setting by drawing the two settings windows off-screen once (per language)
function setIndex(){if(!isAdmin())return [];if(SRCH.idx&&SRCH.lang===lang)return SRCH.idx;const out=[];
 const grab=fn=>{let html='';const m=modal;modal=h=>{html=h};try{fn()}catch(e){}finally{modal=m}return html};
 const keepPane=typeof setPane!=='undefined'?setPane:null;
 const txt=el=>{let t='';for(const n of el.childNodes)if(n.nodeType===3)t+=n.textContent;else if(n.nodeName==='SPAN'||n.nodeName==='B')t+=n.textContent;return t.replace(/\s+/g,' ').trim()};
 try{const d=new DOMParser().parseFromString(grab(()=>settingsModal()),'text/html');
  d.querySelectorAll('[data-sp]').forEach(p=>{const pane=p.dataset.sp,sec=(p.querySelector('h4')||{}).textContent||'';out.push({w:'set',pane,t:sec,sec:L('Settings')});
   p.querySelectorAll('label,h5,button,legend').forEach(el=>{const t=txt(el);if(t&&t.length>1&&t.length<80)out.push({w:'set',pane,t,sec})})})}catch(e){}
 if(keepPane!==null)try{setPane=keepPane}catch(e){}
 try{const d=new DOMParser().parseFromString(grab(()=>setupModal()),'text/html');
  d.querySelectorAll('fieldset').forEach((f,fi)=>{const sec=((f.querySelector('legend')||{}).textContent||'').trim();if(sec)out.push({w:'setup',fi,t:sec,sec:L('Hospital setup')});
   f.querySelectorAll('label,h5,button').forEach(el=>{const t=txt(el);if(t&&t.length>1&&t.length<80)out.push({w:'setup',fi,t,sec})})})}catch(e){}
 const seen=new Set();SRCH.idx=out.filter(x=>{const k=x.w+'|'+(x.pane||x.fi)+'|'+x.t.toLowerCase();if(seen.has(k))return false;seen.add(k);return true});SRCH.lang=lang;return SRCH.idx}
const _gResults53=gResults;gResults=function(q0){const out=_gResults53.apply(this,arguments).slice(0,14);const q=v47N(q0);if(!q)return out;
 const S2=setIndex().filter(x=>v47N(x.t).includes(q)||v47N(x.sec).includes(q)).slice(0,8).map(x=>({g:'Settings',t:x.t,i:'gear',sub:x.sec,set:x}));return out.concat(S2)};
const SR_GROUPS=['Pages','People','Settings','Stock items','Equipment','Policies'];
function srPaint(inp,box){const q=inp.value.trim();if(!q){box.hidden=true;box.innerHTML='';return}const R=gResults(q);box.hidden=false;
 box.innerHTML=R.length?SR_GROUPS.map(g=>{const r=R.filter(x=>x.g===g);return r.length?`<div class="tsg">${esc(L(g))}</div>`+r.map(x=>`<button type="button" class="tsx" data-gv="${esc(x.v||'')}" data-gb="${esc(x.btn||'')}" data-gs="${esc(x.sid||'')}" ${x.set?`data-gset="${esc(JSON.stringify({w:x.set.w,pane:x.set.pane||'',fi:x.set.fi??'',t:x.set.t}))}"`:''}>${ic(x.i)}<span>${esc(x.t)}${x.sub?` <small class="mut">${esc(x.sub)}</small>`:''}</span></button>`).join(''):''}).join(''):`<p class="hint" style="padding:10px">${esc(L('No results'))} “${esc(q)}”</p>`}
gShow=function(){const inp=$('#gSearch'),box=$('#gRes');if(!inp||!box)return;v47SearchLoad().then(()=>{if(inp.value.trim()&&document.activeElement===inp)srPaint(inp,box)});srPaint(inp,box)};
// open a setting and point at it
function setGo(x){const flash=el=>{if(!el)return;el.scrollIntoView({block:'center',behavior:'smooth'});el.classList.add('srflash');setTimeout(()=>el.classList.remove('srflash'),2600);const f=el.querySelector('input,select,textarea');if(f)try{f.focus({preventScroll:true})}catch(e){}};
 const find=(root,t)=>[...root.querySelectorAll('label,h4,h5,button,legend')].find(el=>el.textContent.replace(/\s+/g,' ').trim().startsWith(t));
 if(x.w==='set'){settingsModal(x.pane);setTimeout(()=>{const p=document.querySelector(`#ov [data-sp="${x.pane}"]`);if(p)flash(find(p,x.t)||p)},120)}
 else{const b=document.getElementById('setupBtn');if(b)b.click();else setupModal();setTimeout(()=>{const f=document.querySelectorAll('#ov fieldset')[+x.fi];if(f){const el=find(f,x.t);flash(el&&el.tagName!=='LEGEND'?el:f)}},160)}}
const _gGo53=gGo;gGo=function(b){const sb=$('#sbQ');if(sb){sb.value='';SRCH.q='';sbPaint()}const r=$('#gRes'),g=$('#gSearch');if(r)r.hidden=true;if(g)g.value='';
 if(b.dataset.gset){try{setGo(JSON.parse(b.dataset.gset))}catch(e){}return}
 if(!r||!g){const v=b.dataset.gv;if(v){const n=document.querySelector(`.side [data-view="${v}"]`);if(n)n.click();else{view=v;render()}return}const id=b.dataset.gb;if(id){const n=document.getElementById(id);if(n)n.click();return}}
 try{_gGo53(b)}catch(e){}};
// ---------- side menu search
const _sideHTML53=sideHTML;sideHTML=function(){const h=_sideHTML53.apply(this,arguments);if(!h)return h;
 const box=`<div class="sbs" role="search"><span class="tsi">${ic('search')}</span><input id="sbQ" type="search" autocomplete="off" value="${esc(SRCH.q)}" placeholder="${esc(L('Search anything'))}" aria-label="${esc(L('Search anything'))}"></div><div class="tsr sbres" id="sbRes" hidden></div>`;
 const i=h.indexOf('</div></div>',h.indexOf('class="sbrand"'));return i<0?h:h.slice(0,i+12)+box+h.slice(i+12)};
function sbPaint(){const inp=$('#sbQ'),box=$('#sbRes');if(!inp||!box)return;const q=v47N(inp.value);
 document.querySelectorAll('.side .ni').forEach(b=>{b.hidden=!!q&&!v47N(b.textContent).includes(q)});
 document.querySelectorAll('.side .ngrp,.side .nglab,.side h6').forEach(g=>{g.hidden=!!q});
 srPaint(inp,box)}
document.addEventListener('input',e=>{if(e.target.id==='sbQ'){SRCH.q=e.target.value;v47SearchLoad().then(sbPaint);sbPaint()}});
document.addEventListener('keydown',e=>{if(e.target.id!=='sbQ')return;if(e.key==='Enter'){const b=document.querySelector('#sbRes .tsx');if(b){e.preventDefault();gGo(b)}}if(e.key==='Escape'){e.target.value='';SRCH.q='';sbPaint()}});
document.addEventListener('focusin',e=>{if(e.target.id==='sbQ')SRCH.focus=true});document.addEventListener('focusout',e=>{if(e.target.id==='sbQ')setTimeout(()=>{SRCH.focus=document.activeElement&&document.activeElement.id==='sbQ'},0)});
// keep what you typed (and the cursor) when live data redraws the screen
const _render53=render;render=function(){const keep=SRCH.focus&&$('#sbQ');const pos=keep?keep.selectionStart:0;_render53.apply(this,arguments);const n=$('#sbQ');if(n&&SRCH.q){sbPaint();if(keep){n.focus();try{n.setSelectionRange(pos,pos)}catch(e){}}}};
// ---------- search inside Settings and Hospital setup
function inModalSearch(){const ov=$('#ov');if(!ov||ov.querySelector('#msQ'))return;const nav=ov.querySelector('.snavp'),isSetup=!nav&&/Hospital setup|إعداد المستشفى/.test((ov.querySelector('h3')||{}).textContent||'');if(!nav&&!isSetup)return;
 const box=`<div class="sbs msq" role="search"><span class="tsi">${ic('search')}</span><input id="msQ" type="search" autocomplete="off" placeholder="${esc(L(nav?'Search settings':'Search setup'))}" aria-label="${esc(L(nav?'Search settings':'Search setup'))}"></div>${nav?'<div id="msRes" class="msres"></div>':''}`;
 if(nav)nav.insertAdjacentHTML('afterbegin',box);else ov.querySelector('h3').insertAdjacentHTML('afterend',box)}
function msFilter(q0){const ov=$('#ov');if(!ov)return;const q=v47N(q0);const nav=ov.querySelector('.snavp');
 if(nav){const res=$('#msRes');nav.querySelectorAll('.snb').forEach(b=>b.hidden=false);if(!q){res.innerHTML='';return}
  const hits=[];ov.querySelectorAll('[data-sp]').forEach(p=>{const pane=p.dataset.sp,sec=(p.querySelector('h4')||{}).textContent||'';p.querySelectorAll('label,h4,h5,button').forEach(el=>{const t=el.textContent.replace(/\s+/g,' ').trim();if(t&&t.length<90&&v47N(t).includes(q)&&!el.closest('.snavp'))hits.push({pane,t:t.slice(0,60),sec})})});
  nav.querySelectorAll('.snb').forEach(b=>b.hidden=!hits.some(h=>h.pane===b.dataset.spane));
  res.innerHTML=hits.length?hits.slice(0,12).map(h=>`<button type="button" class="msx" data-mspane="${esc(h.pane)}" data-mst="${esc(h.t)}"><span>${esc(h.t)}</span><small class="mut">${esc(h.sec)}</small></button>`).join(''):`<p class="hint">${esc(L('No results'))}</p>`}
 else{let first=null;ov.querySelectorAll('fieldset').forEach(f=>{const ok=!q||v47N(f.textContent).includes(q);f.hidden=!ok;if(ok&&!first)first=f})}}
document.addEventListener('input',e=>{if(e.target.id==='msQ')msFilter(e.target.value)});
document.addEventListener('click',e=>{const b=e.target.closest('.msx');if(!b)return;const pane=b.dataset.mspane,t=b.dataset.mst;const sb=document.querySelector(`#ov [data-spane="${pane}"]`);if(sb)sb.click();
 setTimeout(()=>{const p=document.querySelector(`#ov [data-sp="${pane}"]`);if(!p)return;const el=[...p.querySelectorAll('label,h4,h5,button')].find(x=>x.textContent.replace(/\s+/g,' ').trim().startsWith(t))||p;el.scrollIntoView({block:'center',behavior:'smooth'});el.classList.add('srflash');setTimeout(()=>el.classList.remove('srflash'),2600)},80)});
const _modal53=modal;modal=function(){const r=_modal53.apply(this,arguments);try{inModalSearch()}catch(e){}return r};
// settings window redraws itself when you switch sections: keep the search box
new MutationObserver(()=>{try{const ov=$('#ov');if(ov&&ov.classList.contains('on'))inModalSearch()}catch(e){}}).observe(document.body,{childList:true,subtree:true});
{const st=document.createElement('style');st.textContent=`.sbs{position:relative;display:flex;align-items:center;gap:6px;margin:4px 0 10px;border:1px solid var(--line);border-radius:999px;background:var(--card);padding:0 12px;box-shadow:var(--sh)}
.sbs .tsi{color:var(--accd);display:flex}.sbs input{border:0!important;box-shadow:none!important;background:transparent!important;min-height:40px!important;padding:0!important;flex:1;width:100%}
.sbres{position:static!important;margin:-4px 0 10px;max-height:55vh;overflow:auto;background:var(--card)}
.msq{margin:0 0 8px}.msres{display:flex;flex-direction:column;gap:4px;margin-bottom:8px}.msx{display:flex!important;flex-direction:column;align-items:flex-start!important;text-align:start;border-radius:12px!important;padding:8px 10px!important;min-height:auto!important}
.msx small{font-size:11px}.srflash{outline:3px solid var(--acc)!important;outline-offset:3px;border-radius:10px;background:var(--accs)!important;transition:outline-color .3s}`;document.head.appendChild(st)}
Object.assign(AR,{'Search settings':'ابحث في الإعدادات','Search setup':'ابحث في الإعداد','Settings':'الإعدادات'});

// ---------- v54: speed and touch feel on phones
// 1) one screen redraw per frame when lots of live data arrives at once
{let q=false;const _mr=modRefresh;modRefresh=function(){if(q)return;q=true;requestAnimationFrame(()=>{q=false;_mr()})}}
// 2) the PDF library loads quietly after the app is ready, not at start-up
function loadPdfLib(){if(window.jspdf||loadPdfLib.p)return loadPdfLib.p||Promise.resolve();const add=src=>new Promise((ok,no)=>{const s=document.createElement('script');s.src=src;s.onload=ok;s.onerror=no;document.head.appendChild(s)});
 loadPdfLib.p=add('https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js').then(()=>add('https://cdnjs.cloudflare.com/ajax/libs/jspdf-autotable/3.8.2/jspdf.plugin.autotable.min.js')).catch(()=>{loadPdfLib.p=null});return loadPdfLib.p}
(window.requestIdleCallback||(f=>setTimeout(f,2500)))(()=>setTimeout(loadPdfLib,1500));
{const _mp=makePdf;makePdf=function(){if(!window.jspdf){loadPdfLib();}return _mp.apply(this,arguments)}}
// 3) Save / Send / Approve buttons show they are working and cannot be tapped twice
const BUSY=new Set();
document.addEventListener('click',e=>{const b=e.target.closest('button.pri,.mfoot button.pri,.bar button.pri');if(!b||b.disabled||b.id==='x'||b.classList.contains('busy'))return;
 b.classList.add('busy');b.setAttribute('aria-busy','true');BUSY.add(b);setTimeout(()=>unbusy(b),4000)},true);
function unbusy(b){b.classList.remove('busy');b.removeAttribute('aria-busy');BUSY.delete(b)}
{const _t=toast;toast=function(){BUSY.forEach(unbusy);return _t.apply(this,arguments)}}
{const _c=close;close=function(){BUSY.forEach(unbusy);return _c.apply(this,arguments)}}
{const _md=modal;modal=function(){BUSY.forEach(unbusy);return _md.apply(this,arguments)}}
{const _rn=render;render=function(){const r=_rn.apply(this,arguments);BUSY.forEach(b=>{if(!b.isConnected)BUSY.delete(b)});return r}}
// 4) touch: no double-tap zoom delay, no sticky hover colours, instant pressed feedback
{const st=document.createElement('style');st.id='v54touch';st.textContent=`
html{-webkit-tap-highlight-color:transparent;-webkit-text-size-adjust:100%}
button,a,input,select,textarea,label,[data-view],.ni,.tsx,.uc,.kpi,.hcard[data-go]{touch-action:manipulation}
button,.btn,.ni,.uc,.tsx,.msx{transition:transform .08s ease,background-color .12s ease,box-shadow .12s ease!important;-webkit-user-select:none;user-select:none}
button:active:not(:disabled),.btn:active,.ni:active,.tsx:active,.uc:active,.msx:active{transform:scale(.97);filter:brightness(.96)}
:is(#root,#ov) button.pri:active:not(:disabled){transform:scale(.97)}
button.busy{position:relative;pointer-events:none;opacity:.85}
button.busy::after{content:"";width:14px;height:14px;margin-inline-start:8px;border:2px solid currentColor;border-right-color:transparent;border-radius:50%;display:inline-block;vertical-align:-2px;animation:v54spin .7s linear infinite}
@keyframes v54spin{to{transform:rotate(360deg)}}
@media (hover:none){
 button:not(.pri):not(.danger):not(.uc):not(.ni):not(.link):hover:not(:disabled){background:var(--card)!important;border-color:var(--line2)!important}
 button.pri:hover:not(:disabled){transform:none}
 .side .ni:hover{background:transparent!important}
}
@media (prefers-reduced-motion:reduce){*,*::before,*::after{animation-duration:.01ms!important;transition-duration:.01ms!important}}
.tvwrap,.wrap,.sbres,.tsr,.upr{-webkit-overflow-scrolling:touch;overscroll-behavior:contain}
img{content-visibility:auto}`;document.head.appendChild(st)}
// 5) passive touch listeners so scrolling never waits for the app
document.addEventListener('touchstart',()=>{},{passive:true});

// ---------- v55: owner can delete any hospital except the main one (type its name to confirm)
async function hospWipe(h,keepDoc){const L2=((hosps[h]||{}).demoLogins)||[];if(HID===h)switchHosp('main');
 const cols=[...new Set([...BK_COLS,'swapb','att','inc','pol','equip','tix','pfb','errs','msg','sched','app','private','pub','leave','avail','req','hrrec','ann','ho','items','moves','sreq','pr','suppliers','trays','beds','adm','diet','dietd','hka','hkl','tr','waste','linen','linenl','mrf','vis','codes','badge','svc','dfee','sal','payrun','payslip','claim','claimcfg','risk','aud','comp','jobs','apps','appt','er','ot','queue','pay','kpi','fhirkey'])];let skipped=0;
 const tmo=(p,ms)=>Promise.race([p,new Promise((_,no)=>setTimeout(()=>no(new Error('timeout')),ms))]);let done=0;const prog=()=>{const b=$('#hdGo');if(b)b.textContent=`${L('Deleting…')} ${Math.round(done/cols.length*100)}%`};
 const one=async c=>{try{const q=await tmo(fb.getDocsFromServer?fb.getDocsFromServer(fb.collection(fs,HPx(h,c))):fb.getDocs(fb.collection(fs,HPx(h,c))),15000);const refs=[];for(const d of q.docs){refs.push(d.ref);if(c==='appt')refs.push(fb.doc(fs,HPx(h,'appt'),d.id,'p','info'))}
  for(let i=0;i<refs.length;i+=300){const b=fb.writeBatch(fs);refs.slice(i,i+300).forEach(r=>b.delete(r));try{await tmo(b.commit(),20000)}catch(e){skipped++}}}catch(e){skipped++}done++;prog()};
 const queue=cols.slice();await Promise.all(Array.from({length:8},async()=>{while(queue.length)await one(queue.shift())}));
 for(const x of L2){try{const b=fb.writeBatch(fs);if(x.uid)b.delete(fb.doc(fs,'users',x.uid));b.delete(fb.doc(fs,'logins',x.id));await b.commit()}catch(e){}}
 // people whose only hospital was this one lose access to it
 try{const q=await tmo(fb.getDocs(fb.query(fb.collection(fs,'users'),fb.where('hosp','==',h))),15000);await Promise.all(q.docs.map(d=>fb.updateDoc(d.ref,{disabled:true,hosp:'main',role:'viewer'}).catch(()=>{})))}catch(e){}
 await tmo(fb.deleteDoc(fb.doc(fs,'hospitals',h)),20000);return skipped}
function hospDelModal(h){if(!(isOwner||VA.owner)||h==='main')return;const name=hospName(h);
 modal(`<h3>${esc(L('Delete hospital'))}</h3><p>${esc(L('This deletes'))} <b>${esc(name)}</b> ${esc(L('and all its data: roster, staff records, patients boards, stock, money and settings. Its staff lose access. This cannot be undone.'))}</p>
 <p class="hint">${esc(L('Tip: download a backup first (Backup and restore, while the hospital is open).'))}</p>
 <label>${esc(L('Type the hospital name to confirm'))}<input id="hdName" autocomplete="off" placeholder="${esc(name)}"></label>
 <div class="bar"><button id="x">${esc(L('Cancel'))}</button><button class="danger" id="hdGo" data-h="${esc(h)}" disabled>${esc(L('Delete hospital'))}</button></div>`)}
document.addEventListener('input',e=>{if(e.target.id==='hdName'){const b=$('#hdGo');if(b)b.disabled=e.target.value.trim().toLowerCase()!==hospName(b.dataset.h).trim().toLowerCase()}});
document.addEventListener('click',async e=>{const t=e.target.closest('button');if(!t)return;
 if(t.dataset.hdel)hospDelModal(t.dataset.hdel);
 else if(t.id==='hdGo'&&!t.disabled){const h=t.dataset.h;t.disabled=true;t.textContent=L('Deleting…');try{const sk=await hospWipe(h);logAct('account','Deleted hospital '+hospName(h));close();toast(L('Hospital deleted.')+(sk?' '+L('Some old records could not be removed; they are hidden.'):''))}catch(err){t.disabled=false;t.textContent=L('Delete hospital');toast(fbErr(err))}}});
// show the button on the Clients page for every hospital except the main one and demos (demos keep "Delete demo")
{const _r=render;render=function(){const r=_r.apply(this,arguments);try{if(screen==='app'&&view==='clients'&&(isOwner||VA.owner))document.querySelectorAll('.tacts').forEach(td=>{const o=td.querySelector('[data-hopen2]');const h=o&&o.dataset.hopen2;if(!h||h==='main'||td.querySelector('[data-demodel],[data-hdel]'))return;o.insertAdjacentHTML('beforebegin',`<button class="danger" data-hdel="${esc(h)}">${esc(L('Delete'))}</button>`)});if(screen==='app'&&view==='clients'){const t=document.querySelector('[data-hopen2]');const tb=t&&t.closest('table');if(tb){tb.classList.add('v55stack');const hs=[...tb.querySelectorAll('thead th')].map(th=>th.textContent.trim());tb.querySelectorAll('tbody tr').forEach(tr=>[...tr.children].forEach((td,i)=>{if(hs[i]&&!td.dataset.lab)td.dataset.lab=hs[i]}))}}}catch(e){}return r}}
Object.assign(AR,{'Delete hospital':'حذف المستشفى','This deletes':'سيتم حذف','and all its data: roster, staff records, patients boards, stock, money and settings. Its staff lose access. This cannot be undone.':'وكل بياناته: الجدول وسجلات الموظفين ولوحات المرضى والمخزون والمالية والإعدادات. ويفقد موظفوه الوصول. لا يمكن التراجع.','Tip: download a backup first (Backup and restore, while the hospital is open).':'نصيحة: نزّل نسخة احتياطية أولاً (النسخ الاحتياطي والاستعادة، والمستشفى مفتوح).','Type the hospital name to confirm':'اكتب اسم المستشفى للتأكيد','Deleting…':'جارٍ الحذف…','Hospital deleted.':'تم حذف المستشفى.','Some old records could not be removed; they are hidden.':'تعذر حذف بعض السجلات القديمة، وهي مخفية.','Delete':'حذف'});
{const st=document.createElement('style');st.textContent=`:is(#root,#ov) button.danger{color:#B91C1C!important;border-color:#FCA5A5!important;background:#FEF2F2!important}
:is(#root,#ov) button.danger:not(:disabled):active{background:#FEE2E2!important}
#ov #hdGo:not(:disabled){background:#B91C1C!important;border-color:#B91C1C!important;color:#fff!important}
html.dark :is(#root,#ov) button.danger{color:#FCA5A5!important;border-color:#7F1D1D!important;background:#2A1215!important}`;document.head.appendChild(st)}
{const st=document.createElement('style');st.textContent=`@media(max-width:700px){table.v55stack{min-width:0!important;width:100%!important;table-layout:auto!important}table.v55stack,table.v55stack tbody,table.v55stack tr,table.v55stack td{display:block;width:100%}table.v55stack thead{display:none}
table.v55stack tr{border:1px solid var(--line);border-radius:16px;padding:10px 12px;margin-bottom:10px;background:var(--card)}table.v55stack td{border:0!important;padding:4px 0!important}
table.v55stack td[data-lab]:not(:first-child):not(:last-child)::before{content:attr(data-lab) ": ";color:var(--mut);font-size:12px}table.v55stack .tacts{display:flex!important;flex-wrap:wrap;gap:6px;margin-top:6px;justify-content:flex-start!important;width:auto!important}}`;document.head.appendChild(st)}
{const st=document.createElement('style');st.textContent=`#ov .box,#ov .modal,#ov>div{max-width:100vw}#ov p,#ov label{overflow-wrap:anywhere}#ov #hdName{width:100%;box-sizing:border-box}`;document.head.appendChild(st)}

// ---------- v56: Lass loading screen — the spade fills up with the real progress
function lassSpade(id){return `<svg class="lsp" viewBox="0 0 120 120" aria-hidden="true"><rect x=".5" y=".5" width="119" height="119" rx="26" fill="#05070B" stroke="#1E2635"/><path d="M10 30H110M10 60H110M10 90H110M30 10V110M60 10V110M90 10V110" stroke="#22D3EE" stroke-opacity=".1"/><path d="M50 40 V80 H70" fill="none" stroke="#1E2635" stroke-width="10" stroke-linecap="square"/><path class="lsl" d="M50 40 V80 H70" fill="none" stroke="#F4F6FA" stroke-width="10" stroke-linecap="square" pathLength="100" stroke-dasharray="100" stroke-dashoffset="100"/><circle class="lsd" cx="72" cy="80" r="8" fill="#22D3EE"/></svg>`}
const LL={n:0,t:null,pct:null,label:'',shown:false};
function llPaint(){let o=document.getElementById('lassLd');if(!LL.shown){if(o)o.remove();return}
 if(!o){document.body.insertAdjacentHTML('beforeend',`<div id="lassLd" role="progressbar" aria-live="polite"><div class="llc">${lassSpade('llclip')}<b class="llt"></b><small class="llp"></small><div class="llbar"><i></i></div></div></div>`);o=document.getElementById('lassLd')}
 const p=LL.pct,ind=p==null;o.classList.toggle('ind',ind);o.querySelector('.llt').textContent=LL.label||L('Please wait…');o.querySelector('.llp').textContent=ind?'':Math.round(p*100)+'%';
 if(ind)o.removeAttribute('aria-valuenow');else o.setAttribute('aria-valuenow',Math.round(p*100));
 const l=o.querySelector('.lsl'),d=o.querySelector('.lsd');if(!ind){const q=Math.max(.03,Math.min(1,p));l.style.strokeDashoffset=String(100-q*100);d.style.opacity=String(q>=.98?1:.2+q*.5);d.style.transform=`scale(${q>=.98?1:.6+q*.3})`}else{l.style.strokeDashoffset='';d.style.opacity='';d.style.transform=''}
 o.querySelector('.llbar i').style.width=ind?'':Math.round(p*100)+'%'}
const LassLoad={show(label,pct){LL.n++;LL.label=label||LL.label;LL.pct=pct==null?null:pct;if(LL.shown){llPaint();return}clearTimeout(LL.t);LL.t=setTimeout(()=>{if(LL.n>0){LL.shown=true;llPaint()}},350)},
 set(pct,label){LL.pct=pct==null?null:pct;if(label)LL.label=label;if(LL.shown)llPaint()},
 hide(){LL.n=Math.max(0,LL.n-1);if(LL.n)return;clearTimeout(LL.t);if(LL.shown){const o=document.getElementById('lassLd');if(o&&LL.pct!=null){LL.pct=1;llPaint()}setTimeout(()=>{if(!LL.n){LL.shown=false;LL.label='';LL.pct=null;llPaint()}},LL.pct!=null?250:0)}else{LL.label='';LL.pct=null}}};
const withLoad=(fn,label)=>async function(){LassLoad.show(L(label),null);try{return await fn.apply(this,arguments)}finally{LassLoad.hide()}};
// uploads, imports, backups, exports
for(const [n,l] of [['bkRestore','Restoring backup…'],['backupChosen','Reading backup…'],['bkExport','Preparing backup…'],['v46SbRestore','Restoring backup…'],['bulkCreate','Creating accounts…'],['hrUpload','Uploading file…'],['auditExport','Preparing export…'],['lxExport','Preparing export…']])
 try{const f=eval(n);if(typeof f==='function')eval(n+'=withLoad(f,l)')}catch(e){}
{const _u=uploadFile;uploadFile=function(){LassLoad.show(L('Uploading file…'),null);const r=_u.apply(this,arguments);Promise.resolve(r).finally(()=>LassLoad.hide());return r}}
// buttons that keep working for a while (Save, Send, Approve…) show the loader too
{let busyT=null;document.addEventListener('click',e=>{const b=e.target.closest('button.pri');if(!b)return;clearTimeout(busyT);busyT=setTimeout(()=>{if(b.classList.contains('busy')&&b.isConnected){LassLoad.show(b.textContent.trim().replace(/…$/,'')+'…',null);const st=setInterval(()=>{if(!b.isConnected||!b.classList.contains('busy')){clearInterval(st);LassLoad.hide()}},150)}},700)},true)}
// hospital delete: real progress
{const _w=hospWipe;hospWipe=async function(h){LassLoad.show(L('Deleting hospital…'),0);const t=setInterval(()=>{const b=document.getElementById('hdGo');const m=b&&/(\d+)%/.exec(b.textContent);if(m)LassLoad.set(+m[1]/100)},200);try{return await _w.apply(this,arguments)}finally{clearInterval(t);LassLoad.hide()}}}
// demo hospital: three steps
{const _dc=demoCreate;demoCreate=async function(){LassLoad.show(L('Creating demo hospital…'),.05);const t0=Date.now();const tick=setInterval(()=>{const tt=(Date.now()-t0)/1000;LassLoad.set(Math.min(.95,.05+tt/30),LL.pct<.4?L('Creating demo hospital…'):LL.pct<.75?L('Adding sample data…'):L('Making demo sign-in accounts…'))},400);
 try{return await _dc.apply(this,arguments)}finally{clearInterval(tick);LassLoad.hide()}}}
{const _dd=demoDelete;demoDelete=async function(){LassLoad.show(L('Deleting the demo…'),null);try{return await _dd.apply(this,arguments)}finally{LassLoad.hide()}}}
// first load and "Loading…" screens use the spade too
{const _g=gateCard;gateCard=function(inner,cls){if(screen==='loading'||/Loading|جارٍ التحميل/.test(inner||'')&&String(inner).length<120)inner=`<div class="llgate">${lassSpade('llg'+Math.random().toString(36).slice(2,6))}</div>`+inner;return _g.call(this,inner,cls)}}
{const st=document.createElement('style');st.textContent=`#lassLd{position:fixed;inset:0;z-index:200;display:grid;place-items:center;background:rgba(5,7,11,.45);backdrop-filter:blur(3px);-webkit-backdrop-filter:blur(3px);animation:llin .18s ease}
#lassLd .llc{background:var(--card);border-radius:24px;padding:26px 30px 22px;min-width:220px;max-width:min(320px,86vw);text-align:center;box-shadow:0 30px 80px -20px rgba(0,0,0,.5);display:flex;flex-direction:column;align-items:center;gap:6px}
.lsp{width:78px;height:78px;overflow:visible;filter:drop-shadow(0 10px 24px rgba(34,211,238,.25))}.lsl{transition:stroke-dashoffset .35s ease}.lsd{transform-box:fill-box;transform-origin:center;transition:opacity .3s,transform .3s;opacity:.25}
#lassLd .llt{font-size:15px;color:var(--ink)}#lassLd .llp{font-size:22px;font-weight:800;color:var(--accd);min-height:1em}
#lassLd .llbar{width:100%;height:6px;border-radius:99px;background:var(--soft);overflow:hidden;margin-top:6px}#lassLd .llbar i{display:block;height:100%;width:0;background:#22D3EE;border-radius:99px;transition:width .35s ease}
#lassLd.ind .lsl,.llgate .lsl{animation:lldraw 1.6s ease-in-out infinite}#lassLd.ind .lsd,.llgate .lsd{animation:lldot 1.6s ease-in-out infinite}#lassLd.ind .llbar i{width:35%;animation:llslide 1.2s ease-in-out infinite}
.llgate{display:flex;justify-content:center;margin:6px 0 4px}
@keyframes lldraw{0%{stroke-dashoffset:100}60%{stroke-dashoffset:0}100%{stroke-dashoffset:0}}@keyframes lldot{0%,55%{opacity:.2;transform:scale(.6)}70%{opacity:1;transform:scale(1.15)}100%{opacity:1;transform:scale(1)}}
@keyframes llslide{0%{transform:translateX(-110%)}100%{transform:translateX(300%)}}@keyframes llin{from{opacity:0}to{opacity:1}}
@media (prefers-reduced-motion:reduce){#lassLd.ind .lsl,.llgate .lsl,#lassLd.ind .lsd,.llgate .lsd,#lassLd.ind .llbar i{animation:none}}`;document.head.appendChild(st)}
Object.assign(AR,{'Please wait…':'يرجى الانتظار…','Restoring backup…':'جارٍ استعادة النسخة…','Reading backup…':'جارٍ قراءة النسخة…','Preparing backup…':'جارٍ تجهيز النسخة…','Creating accounts…':'جارٍ إنشاء الحسابات…','Uploading file…':'جارٍ رفع الملف…','Preparing export…':'جارٍ تجهيز التصدير…','Deleting hospital…':'جارٍ حذف المستشفى…','Creating demo hospital…':'جارٍ إنشاء المستشفى التجريبي…'});

// v56.2: minimal look — only the L and typed text, nothing behind it
{const _paint=llPaint;let typed='',tTimer=null;llPaint=function(){_paint();const o=document.getElementById('lassLd');if(!o)return;
 const want=(LL.label||L('Please wait…'))+(LL.pct!=null?'  '+Math.round(LL.pct*100)+'%':'');const t=o.querySelector('.llt');if(!t)return;
 if(want.startsWith(typed)&&typed.length&&tTimer)return; // still typing the same text
 if(want.split('  ')[0]===typed.split('  ')[0]&&typed){typed=want;t.textContent=want;return}
 clearInterval(tTimer);typed='';t.textContent='';let i=0;tTimer=setInterval(()=>{i++;typed=want.slice(0,i);t.textContent=typed;if(i>=want.length){clearInterval(tTimer);tTimer=null}},38)}}
{const st=document.createElement('style');st.textContent=`#lassLd{background:transparent!important;backdrop-filter:none!important;-webkit-backdrop-filter:none!important;pointer-events:auto}
#lassLd .llc{background:transparent!important;box-shadow:none!important;padding:0!important;gap:10px!important}
#lassLd .llp,#lassLd .llbar{display:none!important}
#lassLd .lsp{width:64px;height:64px;filter:drop-shadow(0 8px 22px rgba(5,7,11,.35))}
#lassLd .llt{font-weight:700;font-size:14px;letter-spacing:.01em;color:var(--ink);min-height:1.3em;white-space:pre;text-shadow:0 0 6px var(--card),0 0 12px var(--card),0 0 2px var(--card)}
#lassLd .llt::after{content:"";display:inline-block;width:2px;height:1em;margin-inline-start:2px;vertical-align:-2px;background:#22D3EE;animation:llcar 1s steps(1) infinite}
@keyframes llcar{50%{opacity:0}}`;document.head.appendChild(st)}

// v56.3: a small status line at the bottom (like a running-command line): little L + typed text, does not block taps
{const st=document.createElement('style');st.textContent=`#lassLd{inset:auto 0 calc(84px + env(safe-area-inset-bottom)) 0!important;display:flex!important;justify-content:center;pointer-events:none!important;animation:llup .2s ease}
@media(min-width:900px){#lassLd{bottom:22px!important}}
#lassLd .llc{flex-direction:row!important;align-items:center!important;gap:8px!important;min-width:0!important;max-width:92vw!important}
#lassLd .lsp{width:22px!important;height:22px!important;filter:none!important;flex:none}
#lassLd .llt{font-size:13px!important;font-weight:600!important;color:var(--mut)!important;font-family:ui-monospace,'SF Mono',Menlo,Consolas,monospace!important;text-shadow:0 0 4px var(--bg),0 0 8px var(--bg),0 0 14px var(--bg)!important}
@keyframes llup{from{opacity:0;transform:translateY(6px)}to{opacity:1;transform:none}}`;document.head.appendChild(st)}
{const st=document.createElement('style');st.textContent=`body:has(#vaBar) #lassLd{bottom:calc(140px + env(safe-area-inset-bottom))!important}@media(min-width:900px){body:has(#vaBar) #lassLd{bottom:74px!important}}`;document.head.appendChild(st)}

// ---------- start
{const d=new Date();S.cur=d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')}
applyDoc();
document.body.insertAdjacentHTML('beforeend','<div class="ov" id="ov"></div><div class="toast" id="toast" role="status"></div>');
$('#ov').addEventListener('click',e=>{if(e.target.id==='ov')close()});
render();
startFirebase();

}
