
{
const $=s=>document.querySelector(s);
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let S=JSON.parse($('#state').textContent);
const CATS={day:'Day',night:'Night',evening:'Evening',sf:'Six Flags',sabic:'SABIC',project:'Projects',admin:'Admin / orientation',leave:'Leave',off:'Off request'};
const DEF={
title:"Doctors' duty roster",
b_undo:'Undo',b_swap:'Swap shifts',b_assign:'Assign days',b_add:'Add doctor',b_codes:'Shift codes',b_pdf:'Download PDF',b_save:'Save',b_settings:'Settings',b_saving:'Saving…',
st_saved:'All changes saved',st_dirty:'Unsaved changes',st_local:'Changes kept on this device only',
cat_day:'Day',cat_night:'Night',cat_evening:'Evening',cat_sf:'Six Flags',cat_sabic:'SABIC',cat_project:'Projects',cat_admin:'Admin / orientation',cat_leave:'Leave',cat_off:'Off request',
p_swap:'Swap',p_swapchip:'Swap two days',p_clear:'Clear',p_erase:'Erase',
hint:'Pick a shift above, then tap or drag across days to fill them. Tap a filled day with the same shift to clear it. To exchange shifts, choose Swap two days, tap one doctor\'s day, then the other doctor\'s day. Tap a name to see the doctor details. Fri and Sat are shaded.',
h_num:'#',h_doctor:'Doctor',tot_day:'D',tot_night:'N',tot_evening:'E',tot_sf:'SF',tot_sabic:'SABIC',tot_project:'Proj',h_total:'Total',h_hrs:'Hrs',
wd:'Sun,Mon,Tue,Wed,Thu,Fri,Sat',empty:'No doctors yet. Use “Add doctor”.',
s_swaps:'Shift swaps this month',s_removeNote:'Remove note',w_day:'day',w_off:'off',
s_cov:'Daily coverage',s_covHint:'Doctors on each working code per day. Red means fewer than the minimum set in Shift codes.',s_code:'Code',s_min:'min',
s_legend:'Shift codes',sig_prepared:'Prepared by',sig_reviewed:'Reviewed by',sig_approved:'Approved by',sig_signature:'Signature',
m_editDoc:'Edit doctor',m_addDoc:'Add doctor',f_name:'Name',f_emp:'Employee ID',f_title:'Title',f_mob:'Mobile',b_delete:'Delete doctor',b_up:'Move up',b_down:'Move down',b_cancel:'Cancel',b_addGo:'Add',b_saveGo:'Save',
m_assign:'Assign days',f_doctor:'Doctor',f_shift:'Shift',f_clearOpt:'Clear (no shift)',f_from:'From day',f_to:'To day',f_keep:'Keep days that already have a shift',b_clearMonth:'Clear doctor\'s whole month',b_apply:'Apply',
m_codes:'Shift codes',c_code:'Code',c_desc:'Description',c_hours:'Hours shown',c_hrs:'Hrs',c_cat:'Counts as',c_min:'Min/day',b_addCode:'Add code',b_saveCodes:'Save codes',
m_swap:'Swap shifts',f_first:'First doctor',f_their:'Their day',f_second:'Second doctor',swapHint:'Use the same day for both to switch who works that day, or different days to trade days.',b_swapGo:'Swap',
b_users:'Users',m_users:'Users and access',st_saving:'Saving…',st_error:'Not saved',st_loading:'Loading…',role_admin:'Admin',role_employee:'Employee',role_viewer:'Viewer',
msg_emp:'Tap the days in your own row to choose your shifts.',msg_view:'You can view this roster. Ask the admin if you need to change it.',msg_locked:'This month is locked by the admin.',msg_count:'Your shifts this month',f_max:'Max shifts per month',
tab_roster:'Roster',tab_patients:'Patients',tab_reports:'Reports',
pdf_sn:'SN',pdf_id:'ID',pdf_name:'Name',pdf_title:'Title',pdf_mob:'Mobile',pdf_cov:'Coverage',pdf_swaps:'Shift swaps',pdf_was:'Was'};
const GROUPS=[['Page title and buttons',['title','b_undo','b_swap','b_assign','b_add','b_codes','b_pdf','b_users','b_settings','st_saved','st_saving','st_error','st_local','st_loading']],
['Pages',['tab_roster','tab_patients','tab_reports']],
['Roles and messages',['role_admin','role_employee','role_viewer','msg_emp','msg_count','msg_locked','msg_view','f_max']],
['Shift bar',['cat_day','cat_night','cat_evening','cat_sf','cat_sabic','cat_project','cat_admin','cat_leave','cat_off','p_swap','p_swapchip','p_clear','p_erase','hint']],
['Roster table',['h_num','h_doctor','tot_day','tot_night','tot_evening','tot_sf','tot_sabic','tot_project','h_total','h_hrs','wd','empty']],
['Sections below the table',['s_swaps','s_removeNote','w_day','w_off','s_cov','s_covHint','s_code','s_min','s_legend','sig_prepared','sig_reviewed','sig_approved','sig_signature']],
['Doctor window',['m_editDoc','m_addDoc','f_name','f_emp','f_title','f_mob','b_delete','b_up','b_down','b_cancel','b_addGo','b_saveGo']],
['Assign days window',['m_assign','f_doctor','f_shift','f_clearOpt','f_from','f_to','f_keep','b_clearMonth','b_apply']],
['Shift codes window',['m_codes','c_code','c_desc','c_hours','c_hrs','c_cat','c_min','b_addCode','b_saveCodes']],
['Swap window',['m_swap','f_first','f_their','f_second','swapHint','b_swapGo']],
['PDF only',['pdf_sn','pdf_id','pdf_name','pdf_title','pdf_mob','pdf_cov','pdf_swaps','pdf_was']]];
const t=k=>{const v=S.text&&S.text[k];return v!=null&&String(v).trim()!==''?String(v):DEF[k]};
const T=k=>esc(t(k));
let signKind='job';
document.addEventListener('change',e=>{const t=e.target;if(t.id==='brushSel'&&t.value){brush=t.value;pushRecent(brush);swapSel=null;document.querySelectorAll('td.sel').forEach(x=>x.classList.remove('sel'));render()}});
document.addEventListener('click',e=>{const t=e.target.closest('[data-rmrec]');if(!t)return;e.stopPropagation();recentB=recentB.filter(c=>c!==t.dataset.rmrec);try{localStorage.setItem('hmg_recent',JSON.stringify(recentB))}catch(er){}t.closest('.rchip').remove()},true);
document.addEventListener('input',e=>{const t=e.target;if(t.id==='uSearch'){const q=t.value.trim().toLowerCase();document.querySelectorAll('.upi').forEach(x=>x.hidden=!!q&&!x.dataset.q.includes(q))}});
function pushRecent(c){if(!c||c==='__swap'||!codeOf(c))return;recentB=[c,...recentB.filter(x=>x!==c)].slice(0,6);try{localStorage.setItem('hmg_recent',JSON.stringify(recentB))}catch(e){}}

// =================== v14 platform modules ===================
// Language (English / Arabic with right-to-left)
let lang=(()=>{try{return localStorage.getItem('hmg_lang')||'en'}catch(e){return 'en'}})();
const AR={
'Today':'اليوم','Availability':'التوفر','Leave':'الإجازات','Jobs':'الوظائف','Booking':'الحجوزات','Roster':'الجدول','Patients':'المرضى','Reports':'التقارير',
'Hospital setup':'إعدادات المستشفى','Notifications':'الإشعارات','No notifications yet.':'لا توجد إشعارات بعد.','Mark all as read':'تعليم الكل كمقروء','Close':'إغلاق','Cancel':'إلغاء','Save':'حفظ','Apply':'تطبيق','Delete':'حذف','Edit':'تعديل','Add':'إضافة','Back':'رجوع','Loading…':'جارٍ التحميل…','Details':'التفاصيل','Download':'تنزيل','Remove':'إزالة','Send':'إرسال','Yes':'نعم','No':'لا',
'Who is on duty':'من في الدوام','Tomorrow':'غداً','doctors on duty':'أطباء في الدوام','Backup doctors available':'أطباء احتياط متاحون','No backup doctors have marked themselves available.':'لم يحدد أي طبيب احتياط توفره.','Call in':'استدعاء','Part-time':'دوام جزئي','On leave':'في إجازة','Nobody is scheduled.':'لا يوجد أحد في الجدول.','Off':'راحة',
'My availability':'توفري','Doctor':'الطبيب','Choose a doctor':'اختر طبيباً','Weekly hours':'الساعات الأسبوعية','Not available':'غير متاح','Add time':'إضافة وقت','Special dates':'تواريخ خاصة','Blocked time':'وقت محجوب','Reason':'السبب','From':'من','To':'إلى','Date':'التاريخ','Day off':'يوم إجازة','Custom hours':'ساعات مخصصة','Booking slot length (minutes)':'مدة موعد الحجز (دقائق)','Patients can book me online':'يمكن للمرضى الحجز عندي','Next 14 days':'الأيام الـ14 القادمة','Edit availability':'تعديل التوفر','Availability saved.':'تم حفظ التوفر.','No availability set yet.':'لم يتم تحديد التوفر بعد.',
'Leave requests':'طلبات الإجازة','New leave request':'طلب إجازة جديد','Type':'النوع','Days':'الأيام','Status':'الحالة','Pending':'قيد الانتظار','Approved':'موافق عليه','Rejected':'مرفوض','Changes requested':'مطلوب تعديل','Approve':'موافقة','Reject':'رفض','Request changes':'طلب تعديل','Comment':'تعليق','My balance':'رصيدي','Allowed':'المسموح','Used':'المستخدم','Left':'المتبقي','Supporting document (optional)':'مستند داعم (اختياري)','Send request':'إرسال الطلب','Edit and resend':'تعديل وإعادة الإرسال','Withdraw':'سحب','These patient appointments fall in your leave:':'مواعيد المرضى هذه تقع ضمن إجازتك:','Add to roster':'إضافة إلى الجدول','No leave requests.':'لا توجد طلبات إجازة.','Show':'عرض','All':'الكل',
'Open positions':'الوظائف المتاحة','New job posting':'إعلان وظيفة جديد','Title':'المسمى','Department':'القسم','Requirements':'المتطلبات','Open':'مفتوح','Closed':'مغلق','Applications':'الطلبات','Submitted':'مقدّم','Under review':'قيد المراجعة','Interview':'مقابلة','Accepted':'مقبول','Apply':'تقديم','Apply now':'قدّم الآن','My applications':'طلباتي','Schedule interview':'جدولة مقابلة','Location or video link':'المكان أو رابط الفيديو','Interviewer':'المقابِل','Notes':'ملاحظات','Move to':'نقل إلى','Accept':'قبول','Internal':'داخلي','External':'خارجي','Public jobs link':'رابط الوظائف العام','Copy link':'نسخ الرابط','No open positions right now.':'لا توجد وظائف متاحة حالياً.','No applications yet.':'لا توجد طلبات بعد.','Full-time':'دوام كامل',
'Appointments':'المواعيد','Book a visit':'احجز موعداً','My appointments':'مواعيدي','My details':'بياناتي','Hospital':'المستشفى','Choose':'اختر','Available times':'الأوقات المتاحة','No free times on this day.':'لا توجد أوقات متاحة في هذا اليوم.','Confirm booking':'تأكيد الحجز','Reschedule':'تغيير الموعد','Mark done':'تم','No-show':'لم يحضر','Booked':'محجوز','Done':'تم','Cancelled':'ملغي','No appointments.':'لا توجد مواعيد.','Patient':'المريض','Phone':'الجوال','Name':'الاسم',
'Departments':'الأقسام','Leave types':'أنواع الإجازات','Days per year':'أيام في السنة','Roster code':'رمز الجدول','Patient booking':'حجز المرضى','Turn on patient booking for this hospital':'تفعيل حجز المرضى لهذا المستشفى','Patients can cancel up to (hours before)':'يمكن للمرضى الإلغاء قبل (ساعات)','Public jobs page':'صفحة الوظائف العامة','Permissions':'الصلاحيات','Head of department':'رئيس القسم','Doctors':'الأطباء','Doctor departments':'أقسام الأطباء','Setup saved.':'تم حفظ الإعدادات.',
'Sign out':'تسجيل الخروج','Sign in':'تسجيل الدخول','Apply for part-time work':'التقديم على عمل بدوام جزئي','Book a doctor visit':'حجز موعد مع طبيب','Create account':'إنشاء حساب','Password':'كلمة المرور','Undo':'تراجع','Discard':'تجاهل','Erase':'مسح','Edit words':'تعديل الكلمات','Import Excel':'استيراد إكسل','Applicants':'المتقدمون','Hospitals':'المستشفيات','Activity log':'سجل النشاط','Users':'المستخدمون','Requests':'الطلبات','Download PDF':'تنزيل PDF','Shift codes':'رموز المناوبات','Add doctor':'إضافة طبيب','Swap shifts':'تبديل المناوبات','Assign days':'تعيين الأيام','Admin':'المسؤول','Settings':'الإعدادات','Request a change':'طلب تغيير','Employee ID, email or mobile':'الرقم الوظيفي أو البريد أو الجوال','Part-time application':'طلب عمل بدوام جزئي','Submit application':'إرسال الطلب','Save draft':'حفظ كمسودة','Unsaved changes, press Save':'تغييرات غير محفوظة، اضغط حفظ','Saved':'تم الحفظ'
};
const L=(s,v)=>{let o=lang==='ar'&&AR[s]?AR[s]:s;if(v)for(const k in v)o=o.split('{'+k+'}').join(v[k]);return o};
function applyLang(){document.documentElement.lang=lang;document.documentElement.dir=lang==='ar'?'rtl':'ltr'}
const trSkip=new Set(['SCRIPT','STYLE','TEXTAREA','INPUT','SELECT']);
function trNode(root){if(lang!=='ar'||!root)return;const w=document.createTreeWalker(root,NodeFilter.SHOW_TEXT|NodeFilter.SHOW_ELEMENT);let n;
 while((n=w.nextNode())){if(n.nodeType===3){const p=n.parentNode;if(!p||trSkip.has(p.nodeName))continue;const k=n.nodeValue.trim();if(k&&AR[k])n.nodeValue=n.nodeValue.replace(k,AR[k]);else if(k&&/[A-Za-z]/.test(k))arRx(n,k)}
  else{for(const a of ['placeholder','title','aria-label'])if(n.hasAttribute&&n.hasAttribute(a)){const k=n.getAttribute(a).trim();if(AR[k])n.setAttribute(a,AR[k])}
   if(n.nodeName==='OPTION'){const k=n.textContent.trim();if(AR[k])n.textContent=AR[k]}}}}
const trObs=new MutationObserver(ms=>{if(lang!=='ar')return;trObs.disconnect();for(const m of ms)m.addedNodes.forEach(x=>{if(x.nodeType===1)trNode(x);else if(x.nodeType===3&&x.parentNode)trNode(x.parentNode)});trWatch()});
function trWatch(){['#root','#ov'].forEach(s=>{const e=document.querySelector(s);if(e)trObs.observe(e,{childList:true,subtree:true})})}
function setLang(l){lang=l;try{localStorage.setItem('hmg_lang',l)}catch(e){}applyLang();render();if(l==='ar'){trNode($('#root'));trNode($('#ov'))}}
applyLang();setTimeout(()=>{trWatch();trNode($('#root'))},0);
const langBtn=()=>`<button id="langBtn" class="icon" title="${lang==='ar'?'English':'العربية'}" aria-label="${lang==='ar'?'Switch to English':'التبديل إلى العربية'}">${lang==='ar'?'EN':'ع'}</button>`;

// ---------- shared helpers
const MOD={unsubs:[],key:'',avail:{},leave:{},jobs:{},apps:{},appt:{},apptP:{},myAvail:null};
function modStop(){MOD.unsubs.forEach(u=>{try{u()}catch(e){}});MOD.unsubs=[];MOD.key=''}
const HPx=(h,p)=>h==='main'?p:'hospitals/'+h+'/'+p;
const today0=()=>{const d=new Date();d.setHours(0,0,0,0);return d};
const parseD=s=>{const[y,m,d]=String(s).split('-').map(Number);return new Date(y,(m||1)-1,d||1)};
const addDays=(d,n)=>{const x=new Date(d);x.setDate(x.getDate()+n);return x};
const fmtDate=s=>parseD(s).toLocaleDateString(lang==='ar'?'ar-SA-u-ca-gregory':'en-GB',{weekday:'short',day:'numeric',month:'short',year:'numeric'});
const fmtDT=ms=>new Date(ms).toLocaleString(lang==='ar'?'ar-SA-u-ca-gregory':'en-GB',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'});
const hm=t=>{const[a,b]=String(t||'0:0').split(':').map(Number);return a*60+(b||0)};
const hhmm=m=>`${String(Math.floor(m/60)).padStart(2,'0')}:${String(m%60).padStart(2,'0')}`;
const daysBetween=(a,b)=>Math.round((parseD(b)-parseD(a))/864e5)+1;
const isHead=()=>role==='head';
const myDept=()=>(meDoc&&meDoc.dept)||'';
const deptName=id=>((S.depts||[]).find(d=>d.id===id)||{}).name||'';
const LEAVE_DEF=[{id:'annual',name:'Annual',days:30,code:'AL'},{id:'sick',name:'Sick',days:15,code:''},{id:'emergency',name:'Emergency',days:5,code:''},{id:'study',name:'Study',days:5,code:''}];
const leaveTypes=()=>S.leaveTypes&&S.leaveTypes.length?S.leaveTypes:LEAVE_DEF;
const leaveName=id=>(leaveTypes().find(x=>x.id===id)||{name:id}).name;
const PERMS=[['today','See who is on duty today and tomorrow'],['avail','See and edit availability'],['leave','Approve leave requests'],['jobs','Manage job postings and applications'],['booking','See patient appointments'],['er','Use the ER board'],['beds','Use the bed map'],['ot','Use the operating theatre schedule'],['hr','See staff records of their department']];
const PERM_DEF={head:{today:true,avail:true,leave:true,jobs:true,booking:false,er:true,beds:true,ot:true,hr:true},employee:{today:true,avail:true,leave:false,jobs:false,booking:true,er:true,beds:true,ot:true},nurse:{today:true,er:true,beds:true,ot:true},reception:{today:true,avail:false,leave:false,jobs:false,booking:true,er:true},hr:{today:false,avail:false,leave:false,jobs:true,booking:false},store:{today:false},maint:{today:true,beds:true},quality:{},pharm:{},fin:{},viewer:{}};
const BASE_ROLES=[['head','Head of department'],['employee','Doctor'],['reception','Receptionist'],['hr','HR / recruitment'],['store','Store officer'],['maint','Maintenance / biomedical'],['nurse','Nurse'],['quality','Quality officer'],['pharm','Pharmacist'],['fin','Finance / payroll'],['viewer','Viewer']];
const cRoles=()=>S.roles||[];const cRole=id=>cRoles().find(r=>r.id===id);
const perm=(r,k)=>{const p=(S.perms&&S.perms[r])||{};if(p[k]!=null)return !!p[k];if(r.startsWith('c_')){const c=cRole(r.slice(2));return c?perm(c.base,k):false}return !!(PERM_DEF[r]||{})[k]};
const roleKey=()=>meDoc&&meDoc.crole&&cRole(meDoc.crole)?'c_'+meDoc.crole:role;
const can=k=>role==='admin'||(role!=='viewer'||!!(meDoc&&meDoc.crole))&&perm(roleKey(),k);
const uidOfStaff=sid=>Object.keys(usersList||{}).find(u=>usersList[u].staff===sid)||'';
const waLink=(ph,msg)=>{let d=String(ph||'').replace(/\D/g,'');if(d.startsWith('05'))d='966'+d.slice(1);return d?`https://wa.me/${d}?text=${encodeURIComponent(msg)}`:''};
const ST_L={pending:'Pending',approved:'Approved',rejected:'Rejected',changes:'Changes requested'};
const pill=(cls,txt)=>`<span class="lga ${cls}">${esc(L(txt))}</span>`;

// ---------- notifications (in-app)
let notifs={},notifUnsub=null;
function watchNotif(){if(notifUnsub||!authUser||!fb)return;notifUnsub=fb.onSnapshot(fb.query(fb.collection(fs,'notif'),fb.where('to','==',authUser.uid)),q=>{const n={};q.forEach(d=>n[d.id]={...d.data(),_id:d.id});notifs=n;const b=$('#bellBtn');if(b)b.outerHTML=bellBtn();if($('#nfList'))renderNotifs()},e=>console.warn('notif',e))}
function stopNotif(){if(notifUnsub){notifUnsub();notifUnsub=null}notifs={}}
const unread=()=>Object.values(notifs).filter(n=>!n.read).length;
const bellBtn=()=>authUser?`<button id="bellBtn" class="icon" title="${L('Notifications')}" aria-label="${L('Notifications')}">${ic('bell')}${unread()?`<span class="badge">${unread()}</span>`:''}</button>`:'';
async function sendNotif(to,msg,extra){if(!to||!authUser||!fb)return;try{await fb.addDoc(fb.collection(fs,'notif'),{to,from:authUser.uid,msg:String(msg).slice(0,500),at:Date.now(),read:false,hosp:HID,...(extra||{})})}catch(e){console.warn('notif send',e)}}
function notifModal(){modal(`<h3>${L('Notifications')}</h3><div id="nfList" class="lglist"></div><div class="bar"><button id="nfAll">${L('Mark all as read')}</button><button id="x">${L('Close')}</button></div>`,true);renderNotifs()}
function renderNotifs(){const L2=$('#nfList');if(!L2)return;const R=Object.values(notifs).sort((a,b)=>b.at-a.at).slice(0,100);
 L2.innerHTML=R.length?R.map(n=>`<div class="lgr ${n.read?'':'unread'}"><div class="lgh"><span>${esc(n.msg)}</span><time>${esc(fmtDT(n.at))}</time></div>${n.wa?`<a class="btnl" href="${esc(n.wa)}" target="_blank" rel="noopener">WhatsApp</a>`:''}</div>`).join(''):`<p class="hint">${L('No notifications yet.')}</p>`;
 const ids=R.filter(n=>!n.read).map(n=>n._id);if(ids.length)setTimeout(()=>markRead(ids),2500)}
async function markRead(ids){try{const b=fb.writeBatch(fs);ids.forEach(id=>b.update(fb.doc(fs,'notif',id),{read:true}));await b.commit()}catch(e){}}

// ---------- tabs & view dispatch
function tabList(){const t=[['roster','cal','Roster']];
 if(!authUser||!meDoc)return t;
 if(can('today')||isRec())t.push(['today','users','Today']);
 if(role==='admin'||role==='employee'||(role==='head'&&perm('head','avail')))t.push(['avail','clock','Availability']);
 if(role==='admin'||role==='employee'||role==='head')t.push(['leave','sun','Leave']);
 if(!isRec())t.push(['jobs','brief','Jobs']);
 if((S.booking&&(role==='admin'||can('booking')))||isRec())t.push(['booking','heart',isRec()||role==='admin'?'Front desk':'Booking']);
 if(role==='admin')t.push(['stats','chart','Analytics']);
 if(role==='admin'||role==='hr'||(role==='head'&&can('hr'))||((role==='employee'||role==='head')&&myStaff))t.push(['hr','user',role==='admin'||role==='hr'||(role==='head'&&can('hr'))?'Staff records':'My file']);
 if((role==='employee'||role==='head')&&myStaff)t.push(['mypt','user','My patients']);if(role==='admin'||role==='reception')t.push(['msgs','mail','Messages']);if(isOwner)t.push(['group','chart','Group dashboard']);if(role==='employee'||role==='admin'||isOwner)t.push(['swaps','swap','Shift swap board']);t.push(['att','clock',attAll()?'Attendance':'My attendance']);t.push(['pol','list','Policies and SOPs']);t.push(['ann','bell','Announcements']);if(isClin())t.push(['ho','list','Shift handover']);if(role==='admin'||role==='hr'||isOwner||myStaff)t.push(['train','tag','Training and CME']);if(role==='admin'||role==='reception'||isOwner)t.push(['deskq','users','Check-in QR']);if(role==='admin'||role==='head'||isOwner)t.push(['fair','chart','Roster fairness']);if(['admin','hr','quality','head'].includes(role)||isOwner)t.push(['expiry','clock','Expiring items']);t.push(['inc','bell','Incidents and complaints']);if(role!=='viewer')t.push(['equip','gear','Equipment']);if(isMgr()){t.push(['kpi','chart','KPI targets']);t.push(['pfbv','heart','Patient feedback'])}if(isFin())t.push(['fin','tag','Payments and VAT'],['otpay','tag','Overtime pay']);if(isOwner||role==='admin'){t.push(['fin','tag','Payments and VAT']);t.push(['otpay','tag','Overtime pay']);t.push(['clockq','clock','Clock-in screen']);t.push(['mreport','chart','Monthly report']);t.push(['backup','dl','Backup and restore']);t.push(['errs','bell','Errors'])}if(isOwner)t.push(['clients','users','Clients']);if(role==='admin'||isStore()||can('ot'))t.push(['cssd','box','Sterile trays']);if(can('er'))t.push(['er','pulse','ER board']);if(can('beds'))t.push(['beds','bed','Beds']);if(can('ot'))t.push(['ot','knife','Operating theatre']);
 if(erpBuyer()){t.push(['stock','box','Inventory']);t.push(['buy','brief','Purchasing'])}else if(role==='nurse')t.push(['stock','box','Supplies'])
 if(role==='employee'||role==='admin'){t.push(['patients','user','Patients']);t.push(['reports','tag','Reports'])}
 return t}
function modHTML(){switch(view){case'home':return homeHTML();case'patients':return patientsHTML();case'reports':return reportsHTML();case'today':return todayHTML();case'avail':return availHTML();case'leave':return leaveHTML();case'jobs':return jobsHTML();case'booking':return deskHTML();case'stats':return statsHTML();case'hr':return hrHTML();case'stock':return stockHTML();case'buy':return buyHTML();case'ann':return annHTML();case'ho':return hoHTML();case'train':return trainHTML();case'deskq':return deskqHTML();case'fair':return fairHTML();case'expiry':return expiryHTML();case'clients':return clientsHTML();case'errs':return errsHTML();case'fin':return finHTML();case'pol':return polHTML();case'inc':return incHTML();case'equip':return equipHTML();case'kpi':return kpiHTML();case'pfbv':return pfbHTML();case'swaps':return swbHTML();case'att':return attHTML();case'otpay':return otpayHTML();case'clockq':return clockqHTML();case'mreport':return mreportHTML();case'backup':return backupHTML();case'group':return groupHTML();case'cssd':return cssdHTML();case'msgs':return msgsHTML();case'mypt':return myPtHTML();case'er':return erHTML();case'beds':return bedsHTML();case'ot':return otHTML()}return ''}
function modAfter(){const k=view+'|'+HID+'|'+role;if(MOD.key===k)return;modStop();MOD.key=k;
 const sub=(q,fn)=>MOD.unsubs.push(fb.onSnapshot(q,s=>{fn(s);modRefresh()},e=>{console.warn(view,e);MOD.err=fbErr(e);modRefresh()}));
 const col=p=>fb.collection(fs,HP(p));MOD.err='';
 if(!fb||!authUser)return;
 if(v45After(sub,col)||v44After(sub,col)||v42After(sub,col)||v40After(sub,col)||v39After(sub,col)||trayAfter(sub,col)||msgAfter(sub,col)||admAfter(sub,col)||erpAfter(sub,col)||clinAfter(sub,col)||payAfter(sub,col))return;
 if(view==='home'){sub(col('avail'),q=>{MOD.avail={};q.forEach(d=>MOD.avail[d.id]=d.data());MOD.availOk=1});
  if(role==='admin'||role==='head')sub(fb.query(col('leave'),fb.where('status','in',['pending','approved'])),q=>{MOD.leave={};q.forEach(d=>MOD.leave[d.id]={...d.data(),_id:d.id});MOD.lvPend=Object.values(MOD.leave).filter(l=>l.status==='pending').length});
  else sub(fb.query(col('leave'),fb.where('uid','==',authUser.uid)),q=>{MOD.leave={};q.forEach(d=>MOD.leave[d.id]={...d.data(),_id:d.id})});
  if((S.booking||role==='reception')&&(role==='admin'||role==='reception'||(role==='head'&&perm('head','booking'))))sub(fb.query(col('appt'),fb.where('date','==',isoD(new Date()))),q=>{MOD.appt={};q.forEach(d=>MOD.appt[d.id]={...d.data(),_id:d.id})});
  if(role==='hr'){sub(col('jobs'),q=>{MOD.jobs={};q.forEach(d=>MOD.jobs[d.id]={...d.data(),_id:d.id})});sub(col('apps'),q=>{MOD.apps={};q.forEach(d=>MOD.apps[d.id]={...d.data(),_id:d.id})})}}
 if(view==='today'||view==='avail'){if(role==='employee'&&view==='avail'){if(myStaff)sub(fb.doc(fs,HP('avail'),myStaff),d=>{MOD.avail={};if(d.exists())MOD.avail[myStaff]=d.data();MOD.availOk=1})}else sub(col('avail'),q=>{MOD.avail={};q.forEach(d=>MOD.avail[d.id]=d.data());MOD.availOk=1})}
 if(view==='today'&&(role==='admin'||role==='head'))sub(fb.query(col('leave'),fb.where('status','==','approved')),q=>{MOD.leave={};q.forEach(d=>MOD.leave[d.id]={...d.data(),_id:d.id})});
 if(view==='leave'){const q=role==='admin'||role==='head'?col('leave'):fb.query(col('leave'),fb.where('uid','==',authUser.uid));sub(q,s=>{MOD.leave={};s.forEach(d=>MOD.leave[d.id]={...d.data(),_id:d.id});MOD.leaveOk=1})}
 if(view==='jobs'){sub(col('jobs'),q=>{MOD.jobs={};q.forEach(d=>MOD.jobs[d.id]={...d.data(),_id:d.id});MOD.jobsOk=1});
  const q=role==='admin'||role==='hr'||(role==='head'&&perm('head','jobs'))?col('apps'):fb.query(col('apps'),fb.where('uid','==',authUser.uid));sub(q,s=>{MOD.apps={};s.forEach(d=>MOD.apps[d.id]={...d.data(),_id:d.id})})}
 if(view==='booking'){const q=role==='admin'||role==='head'||role==='reception'?fb.query(col('appt'),fb.where('date','==',MOD.bDate||isoD(new Date()))):fb.query(col('appt'),fb.where('staff','==',myStaff||'-'),fb.where('date','==',MOD.bDate||isoD(new Date())));
  sub(q,s=>{MOD.appt={};s.forEach(d=>MOD.appt[d.id]={...d.data(),_id:d.id});loadApptP()})}}
function modRefresh(){if(screen==='app'&&view!=='roster'&&!$('#ov.on'))render()}
const pageWrap=(title,actions,body)=>`<section class="band modp"><div class="modh"><h2>${esc(L(title))}</h2><div class="modacts">${actions||''}</div></div>${MOD.err?`<p class="amsg bad">${esc(MOD.err)}</p>`:''}${body}</section>`;

// ---------- hospital setup (admin)
function setupModal(){if(!isAdmin())return;const dp=S.depts||[],lt=leaveTypes(),P=r=>PERMS.map(([k,l])=>`<tr><td>${esc(L(l))}</td>${['head','employee'].map(rr=>`<td style="text-align:center"><input type="checkbox" data-perm="${rr}.${k}" ${perm(rr,k)?'checked':''} aria-label="${esc(rr+' '+l)}"></td>`).join('')}</tr>`).join('');
 modal(`<h3>${L('Hospital setup')}</h3>
 <fieldset class="sg"><legend>${L('Brand colour')}</legend><div class="hrow"><input type="color" id="brandC" value="${esc(/^#[0-9a-f]{6}$/i.test(S.brand||'')?S.brand:'#0284C7')}" aria-label="${L('Brand colour')}" style="width:64px;min-height:44px;padding:2px">${['#0E7490','#1D4ED8','#047857','#7C3AED','#B42318','#C2410C'].map(c=>`<button type="button" class="icon" data-bc="${c}" aria-label="${c}" style="background:${c};border-color:${c}"></button>`).join('')}</div><p class="hint">Buttons, menu and highlights use this colour for this hospital. Change the logo in ${T('b_settings')}.</p></fieldset>
 <fieldset class="sg"><legend>${L('Departments')}</legend><div id="dpList">${dp.map(d=>`<div class="hrow" data-dp="${esc(d.id)}"><input value="${esc(d.name)}" aria-label="Department name" maxlength="60"><button type="button" class="danger" data-dpdel>${L('Remove')}</button></div>`).join('')}</div><div class="hrow"><input id="dpNew" placeholder="e.g. Emergency, Pediatrics" maxlength="60"><button type="button" id="dpAdd">${L('Add')}</button></div></fieldset>
 <p class="hint" style="margin:-6px 0 14px">Set each person's department and role in <b>Users</b>: search the person, then open their profile.</p>
 <fieldset class="sg"><legend>${L('Leave types')}</legend><div id="ltList">${lt.map(x=>`<div class="ltr" data-lt="${esc(x.id)}"><label>${L('Name')}<input data-k="name" value="${esc(x.name)}"></label><label>${L('Days per year')}<input data-k="days" type="number" min="0" value="${esc(x.days)}"></label><label>${L('Roster code')}<select data-k="code"><option value="">—</option>${S.codes.map(c=>`<option ${x.code===c.c?'selected':''}>${esc(c.c)}</option>`).join('')}</select></label></div>`).join('')}</div><p class="hint">When a leave is approved, the roster code is written on those days.</p></fieldset>
 <fieldset class="sg"><legend>${L('Patient booking')}</legend><div class="days" style="margin:0 0 8px"><label><input type="checkbox" id="bkOn" ${S.booking?'checked':''}>${L('Turn on patient booking for this hospital')}</label></div><div class="f"><label>${L('Patients can cancel up to (hours before)')}<input id="bkH" type="number" min="0" value="${esc(S.cancelH!=null?S.cancelH:24)}"></label><label>${L('Booking slot length (minutes)')}<input id="bkM" type="number" min="5" step="5" value="${esc(S.slotMin||20)}"></label></div><p class="hint">Patients sign up on the website, choose a department, doctor and free time. Doctors set their own times under Availability.</p></fieldset>
 <fieldset class="sg"><legend>${L('Public jobs page')}</legend><div class="hrow"><input readonly id="jobLink" value="${esc(location.origin+location.pathname+'?jobs='+HID)}"><button type="button" id="jobCopy">${L('Copy link')}</button></div><p class="hint">Share this link. Anyone can see your open positions and apply.</p></fieldset>
 <fieldset class="sg"><legend>${L('Roles & permissions')}</legend><p class="hint" style="margin:0 0 10px">Choose a role, then switch features on or off. Admins can always do everything. "Based on" decides what the database allows; the ticks can only narrow it.</p>
 ${permUI()}
 <div class="hrow" style="margin-top:10px"><input id="rNew" placeholder="${esc(L('New role name'))}, e.g. Charge nurse" maxlength="40"><select id="rBase" aria-label="${esc(L('Based on'))}">${BASE_ROLES.map(([k,l])=>`<option value="${k}">${esc(L('Based on'))}: ${esc(L(l))}</option>`).join('')}</select><button type="button" id="rAdd">${esc(L('Add role'))}</button></div></fieldset>
 <div class="bar"><button id="x">${L('Cancel')}</button><button class="pri" id="setupOk">${L('Save')}</button></div>`,true)}
function rolesCols(){return [...BASE_ROLES.map(([k,l])=>[k,l,null]),...cRoles().map(c=>['c_'+c.id,c.name,c])]}
async function setupSave(){const dp=[...document.querySelectorAll('#dpList [data-dp]')].map(r=>({id:r.dataset.dp,name:r.querySelector('input').value.trim()})).filter(d=>d.name);
 snap();S.depts=dp;S.staff.forEach(st=>{if(st.dept&&!dp.some(d=>d.id===st.dept))delete st.dept});
 S.leaveTypes=[...document.querySelectorAll('#ltList [data-lt]')].map(r=>({id:r.dataset.lt,name:r.querySelector('[data-k=name]').value.trim()||r.dataset.lt,days:+r.querySelector('[data-k=days]').value||0,code:r.querySelector('[data-k=code]').value}));
 S.brand=$('#brandC').value;S.booking=$('#bkOn').checked;S.cancelH=Math.max(0,+$('#bkH').value||0);S.slotMin=Math.max(5,+$('#bkM').value||20);
 const p={};document.querySelectorAll('[data-perm]').forEach(c=>{const[r,k]=c.dataset.perm.split('.');(p[r]=p[r]||{})[k]=c.checked});S.perms=p;
 close();markDirty();const ok=await saveNow(true);render();if(ok){toast(L('Setup saved.'));logAct('save','Hospital setup changed')}}
function pubInfo(){return{name:hospName(HID),booking:!!S.booking,cancelH:S.cancelH!=null?+S.cancelH:24,slotMin:+S.slotMin||20,depts:S.depts||[],doctors:S.staff.filter(s=>!s.hide).map(s=>({id:s.id,name:s.name,title:s.title||'',dept:s.dept||''}))}}
let lastPubHosp='';
async function writePubHosp(){if(role!=='admin'||!fb)return;let jobs=false;try{const q=await fb.getDocs(fb.query(fb.collection(fs,HP('jobs')),fb.where('status','==','open'),fb.limit(1)));jobs=!q.empty}catch(e){}const d={name:hospName(HID),booking:!!S.booking,jobs,at:Date.now()},k=stable({...d,at:0});if(k===lastPubHosp)return;lastPubHosp=k;try{await fb.setDoc(fb.doc(fs,'pubHosp',HID),d,{merge:true})}catch(e){console.warn('pubHosp',e)}}

// ---------- TODAY: who is on duty + backups
function dutyFor(ds){const d=parseD(ds),k=isoD(d).slice(0,7),day=String(d.getDate()),m=(S.months||{})[k]||{},by={};
 for(const st of S.staff){const c=(m[st.id]||{})[day];if(!c)continue;const code=S.codes.find(x=>x.c===c);if(!code)continue;(by[c]=by[c]||{code,list:[]}).list.push(st)}return by}
const WORK_CATS=c=>!/off|leave|al|sl/i.test(c.cat||'')&&(c.hrs==null||+c.hrs>0);
function onLeave(sid,ds){return Object.values(MOD.leave||{}).some(l=>l.staff===sid&&l.status==='approved'&&l.from<=ds&&l.to>=ds)}
function rangesOn(av,ds){if(!av)return [];const o=(av.over||{})[ds];if(o)return o.off?[]:(o.r||[]);return ((av.week||{})[parseD(ds).getDay()]||[])}
function todayHTML(){const days=[isoD(new Date()),isoD(addDays(new Date(),1))];
 const col=ds=>{const by=dutyFor(ds),work=Object.values(by).filter(g=>WORK_CATS(g.code)),onDuty=new Set(work.flatMap(g=>g.list.map(s=>s.id)));const n=onDuty.size;
  const backups=S.staff.filter(s=>!onDuty.has(s.id)&&!onLeave(s.id,ds)&&rangesOn(liveAvail(MOD.avail[s.id]),ds).length).sort((a,b)=>(b.pt?1:0)-(a.pt?1:0));
  return `<div class="dcol"><h3>${ds===days[0]?L('Today'):L('Tomorrow')} <small>${esc(fmtDate(ds))}</small></h3><div class="big">${n} <span>${L('doctors on duty')}</span></div>
  ${work.length?work.map(g=>`<div class="dgrp"><b class="k-${esc(g.code.cat)}">${esc(g.code.c)}</b> <span>${esc(g.code.d)}${g.code.h?' · '+esc(g.code.h):''}</span><ul>${g.list.map(s=>`<li>${esc(s.name)}${s.pt?` ${pill('ap-draft','Part-time')}`:''}${onLeave(s.id,ds)?` ${pill('ap-suspended','On leave')}`:''}</li>`).join('')}</ul></div>`).join(''):`<p class="hint">${L('Nobody is scheduled.')}</p>`}
  <h4 style="margin:14px 0 6px">${L('Backup doctors available')}</h4>${backups.length?`<ul class="bkl">${backups.map(s=>`<li><span>${esc(s.name)}${s.pt?` ${pill('ap-draft','Part-time')}`:''}<small>${esc(rangesOn(liveAvail(MOD.avail[s.id]),ds).map(r=>r.s+'–'+r.e).join(', '))}</small></span>${role==='admin'&&uidOfStaff(s.id)?`<button data-callin="${esc(s.id)}" data-date="${ds}">${L('Call in')}</button>`:''}${role==='admin'&&s.mob?`<a class="btnl" target="_blank" rel="noopener" href="${esc(waLink(s.mob,`Hello ${s.name}, can you cover a shift on ${fmtDate(ds)}?`))}">WhatsApp</a>`:''}</li>`).join('')}</ul>`:`<p class="hint">${L('No backup doctors have marked themselves available.')}</p>`}</div>`};
 return pageWrap('Who is on duty','',MOD.availOk?`<div class="dcols">${days.map(col).join('')}</div>`:`<p class="hint">${L('Loading…')}</p>`)}
async function callIn(sid,ds){const u=uidOfStaff(sid);if(!u)return;await sendNotif(u,`You are needed on ${fmtDate(ds)}. Please confirm with the admin.`);logAct('account',`Called in ${staffName(sid)} for ${ds}`);toast('Notification sent to '+staffName(sid))}

// ---------- AVAILABILITY
function availHTML(){const mine=role==='employee';const sid=mine?myStaff:(MOD.aSel||'');const ed=mine||role==='admin';
 const pick=mine?'':`<label class="inl">${L('Doctor')}<select id="aSel"><option value="">${L('Choose a doctor')}</option>${S.staff.map(s=>`<option value="${esc(s.id)}" ${s.id===sid?'selected':''}>${esc(s.name)}${s.pt?' · PT':''}</option>`).join('')}</select></label>`;
 let body='';if(!MOD.availOk)body=`<p class="hint">${L('Loading…')}</p>`;
 else if(!sid){body=`<div class="wrap" style="max-height:none"><table class="grid avt"><thead><tr><th class="nm">${L('Doctor')}</th>${Array.from({length:14},(_,i)=>{const d=addDays(new Date(),i);return `<th>${d.getDate()}<small>${esc(wdn(d.getDay()))}</small></th>`}).join('')}</tr></thead><tbody>${S.staff.map(s=>`<tr><td class="nm"><button class="who" data-asel="${esc(s.id)}">${esc(s.name)}${s.pt?'<small>Part-time</small>':''}</button></td>${Array.from({length:14},(_,i)=>{const r=rangesOn(liveAvail(MOD.avail[s.id]),isoD(addDays(new Date(),i)));return `<td class="${r.length?'avy':''}" title="${esc(r.map(x=>x.s+'–'+x.e).join(', '))}">${r.length?`<span class="avc"><b>✓</b><small>${esc(String(r[0].s).slice(0,5))}</small><small>${esc(String(r[0].e).slice(0,5))}</small>${r.length>1?`<small>+${r.length-1}</small>`:''}</span>`:''}</td>`}).join('')}</tr>`).join('')}</tbody></table></div><p class="hint">✓ = available. Choose a doctor to see details.</p>`}
 else{const av=MOD.avail[sid]||{};body=`${av.status==='pending'?`<p class="apban">⏳ ${esc(L('Waiting for approval'))}${role==='admin'?` <button data-avok="${esc(sid)}">${esc(L('Approve'))}</button> <button class="danger" data-avno="${esc(sid)}">${esc(L('Reject'))}</button>`:''}</p>`:''}<h3 style="margin:6px 0">${esc(staffName(sid))}</h3>${ed?`<button class="pri" id="aEdit" data-sid="${esc(sid)}">${ic('clock')}${L('Edit availability')}</button>`:''}
  <h4>${L('Next 14 days')}</h4><div class="avdays">${Array.from({length:14},(_,i)=>{const ds=isoD(addDays(new Date(),i)),r=rangesOn(av,ds),bl=(av.blocks||[]).filter(b=>b.d===ds);return `<div class="avd ${r.length?'on':''}"><b>${esc(fmtDate(ds))}</b><span>${r.length?esc(r.map(x=>x.s+'–'+x.e).join(', ')):L('Not available')}</span>${bl.map(b=>`<small class="blk">${esc(L('Blocked time'))} ${esc(b.s+'–'+b.e)} ${esc(b.why||'')}</small>`).join('')}</div>`}).join('')}</div>
  ${av.book?`<p class="hint">${L('Patients can book me online')} · ${esc(av.slot||S.slotMin||20)} min</p>`:''}`}
 return pageWrap(mine?'My availability':'Availability',pick,body)}
function availModal(sid){const av=JSON.parse(JSON.stringify(MOD.avail[sid]||{})),wk=av.week||{},ov=av.over||{},bl=av.blocks||[];
 const rr=(r,i)=>`<span class="rr"><input type="time" value="${esc(r.s)}" data-s aria-label="${L('From')}"> – <input type="time" value="${esc(r.e)}" data-e aria-label="${L('To')}"><button type="button" class="icon" data-rrdel aria-label="${L('Remove')}">${ic('xx')}</button></span>`;
 modal(`<h3>${L('Edit availability')} · ${esc(staffName(sid))}</h3>
 <fieldset class="sg"><legend>${L('Weekly hours')}</legend>${[0,1,2,3,4,5,6].map(d=>`<div class="wkr" data-wd="${d}"><b>${esc(wdn(d))}</b><div class="rrs">${(wk[d]||[]).map(rr).join('')}</div><button type="button" data-rradd>${L('Add time')}</button></div>`).join('')}</fieldset>
 <fieldset class="sg"><legend>${L('Special dates')}</legend><div id="ovList">${Object.entries(ov).sort().map(([ds,o])=>ovRow(ds,o)).join('')}</div><button type="button" id="ovAdd">${L('Add')}</button></fieldset>
 <fieldset class="sg"><legend>${L('Blocked time')}</legend><p class="hint" style="margin:0 0 8px">e.g. surgery or personal time. Patients cannot book these times.</p><div id="blList">${bl.map(blRow).join('')}</div><button type="button" id="blAdd">${L('Add')}</button></fieldset>
 <fieldset class="sg"><legend>${L('Patient booking')}</legend><div class="days" style="margin:0 0 8px"><label><input type="checkbox" id="avBook" ${av.book?'checked':''}>${L('Patients can book me online')}</label></div><label>${L('Booking slot length (minutes)')}<input id="avSlot" type="number" min="5" step="5" value="${esc(av.slot||S.slotMin||20)}"></label></fieldset>
 <div class="bar"><button id="x">${L('Cancel')}</button><button class="pri" id="avOk" data-sid="${esc(sid)}">${L('Save')}</button></div>`,true)}
const ovRow=(ds,o)=>`<div class="ovr"><input type="date" data-od value="${esc(ds||'')}"><select data-ot><option value="off" ${o&&o.off?'selected':''}>${L('Day off')}</option><option value="r" ${o&&!o.off?'selected':''}>${L('Custom hours')}</option></select><input type="time" data-os value="${esc(o&&o.r&&o.r[0]?o.r[0].s:'08:00')}"> – <input type="time" data-oe value="${esc(o&&o.r&&o.r[0]?o.r[0].e:'16:00')}"><button type="button" class="icon" data-ovdel>${ic('xx')}</button></div>`;
const blRow=b=>`<div class="ovr"><input type="date" data-bd value="${esc(b&&b.d||'')}"><input type="time" data-bs value="${esc(b&&b.s||'09:00')}"> – <input type="time" data-be value="${esc(b&&b.e||'10:00')}"><input data-bw placeholder="${L('Reason')}" value="${esc(b&&b.why||'')}" maxlength="60"><button type="button" class="icon" data-ovdel>${ic('xx')}</button></div>`;
async function availSave(sid){const week={};let bad='';document.querySelectorAll('.wkr').forEach(r=>{const L2=[...r.querySelectorAll('.rr')].map(x=>({s:x.querySelector('[data-s]').value,e:x.querySelector('[data-e]').value})).filter(x=>x.s&&x.e);if(L2.some(x=>hm(x.e)<=hm(x.s)))bad='Each end time must be after its start time.';if(L2.length)week[r.dataset.wd]=L2.sort((a,b)=>hm(a.s)-hm(b.s))});
 const over={};document.querySelectorAll('#ovList .ovr').forEach(r=>{const d=r.querySelector('[data-od]').value;if(!d)return;over[d]=r.querySelector('[data-ot]').value==='off'?{off:true}:{r:[{s:r.querySelector('[data-os]').value,e:r.querySelector('[data-oe]').value}]}});
 const blocks=[...document.querySelectorAll('#blList .ovr')].map(r=>({d:r.querySelector('[data-bd]').value,s:r.querySelector('[data-bs]').value,e:r.querySelector('[data-be]').value,why:r.querySelector('[data-bw]').value.trim()})).filter(b=>b.d&&b.s&&b.e);
 if(bad){toast(bad);return}
 const doc={staff:sid,week,over,blocks,book:$('#avBook').checked,slot:Math.max(5,+$('#avSlot').value||20),updated:Date.now(),by:authUser.uid};const prev=MOD.avail[sid]||{};
 if(role==='admin'){doc.status='approved';doc.pub=avPick(doc)}else{doc.status='pending';if(prev.pub)doc.pub=prev.pub}
 try{await fb.setDoc(fb.doc(fs,HP('avail'),sid),doc);close();toast(role==='admin'?L('Availability saved.'):'Sent to the manager for approval.');logAct('save',`Availability changed for ${staffName(sid)}`)}catch(e){toast(fbErr(e))}}

// ---------- LEAVE
function usedDays(sid,type,year){return Object.values(MOD.leave||{}).filter(l=>l.staff===sid&&l.type===type&&l.status==='approved'&&String(l.from).startsWith(String(year))).reduce((a,l)=>a+daysBetween(l.from,l.to),0)}
function leaveHTML(){const mgr=role==='admin'||(role==='head'&&perm('head','leave'));const yr=new Date().getFullYear();
 if(!MOD.leaveOk)return pageWrap('Leave requests','',`<p class="hint">${L('Loading…')}</p>`);
 const all=Object.values(MOD.leave).sort((a,b)=>(b.at||0)-(a.at||0));
 const mineL=all.filter(l=>l.uid===authUser.uid);
 const myBox=myStaff?`<h3>${L('My balance')} · ${yr}</h3><div class="wrap" style="max-height:none"><table class="apt"><tr><th>${L('Type')}</th><th>${L('Allowed')}</th><th>${L('Used')}</th><th>${L('Left')}</th></tr>${leaveTypes().map(t=>{const u=usedDays(myStaff,t.id,yr);return `<tr><td>${esc(t.name)}</td><td>${t.days}</td><td>${u}</td><td><b>${Math.max(0,t.days-u)}</b></td></tr>`}).join('')}</table></div>
  <h3>${L('Leave requests')}</h3>${mineL.length?mineL.map(l=>leaveCard(l,false)).join(''):`<p class="hint">${L('No leave requests.')}</p>`}`:'';
 let inbox='';if(mgr){const f=MOD.lvF||'pending',R=all.filter(l=>l.uid!==authUser.uid||role==='admin').filter(l=>f==='all'||l.status===f).filter(l=>role==='admin'||!myDept()||l.dept===myDept());
  inbox=`<h3>${role==='head'?L('Head of department'):L('Admin')}: ${L('Leave requests')}</h3><label class="inl">${L('Show')}<select id="lvF">${[['pending','Pending'],['changes','Changes requested'],['approved','Approved'],['rejected','Rejected'],['all','All']].map(([k,l])=>`<option value="${k}" ${f===k?'selected':''}>${L(l)}</option>`).join('')}</select></label>${R.length?R.map(l=>leaveCard(l,true)).join(''):`<p class="hint">${L('No leave requests.')}</p>`}`}
 return pageWrap('Leave',myStaff?`<button class="pri" id="lvNew">${ic('sun')}${L('New leave request')}</button>`:'',inbox+myBox)}
function leaveCard(l,mgr){const t=leaveTypes().find(x=>x.id===l.type),cls={pending:'ap-pending',approved:'ap-active',rejected:'ap-suspended',changes:'ap-draft'}[l.status]||'';
 return `<div class="lgr" data-lv="${esc(l._id)}"><div class="lgh"><b>${esc(mgr?l.name||staffName(l.staff):leaveName(l.type))}</b>${pill(cls,ST_L[l.status]||l.status)}<time>${esc(fmtDT(l.at))}</time></div>
 <div class="lgs">${mgr?esc(leaveName(l.type))+' · ':''}${esc(fmtDate(l.from))} → ${esc(fmtDate(l.to))} · <b>${daysBetween(l.from,l.to)}</b> ${L('Days')}${l.dept?' · '+esc(deptName(l.dept)):''}</div>
 ${l.reason?`<div class="lgs">${esc(l.reason)}</div>`:''}${l.note?`<div class="lgs"><i>${L('Comment')}: ${esc(l.note)}</i></div>`:''}${l.conf?`<div class="lgs warnt">⚠ ${l.conf} patient appointment(s) in these days</div>`:''}
 ${mgr&&l.status==='approved'&&role==='admin'&&!l.inRoster&&t&&t.code?`<div class="lgs warnt">Not in the roster yet</div>`:''}
 <div class="row2">${l.file?`<button data-lvfile>${L('Download')}</button>`:''}
 ${mgr&&(l.status==='pending'||l.status==='changes')?`<button class="pri" data-lvok>${L('Approve')}</button><button data-lvch>${L('Request changes')}</button><button class="danger" data-lvno>${L('Reject')}</button>`:''}
 ${mgr&&l.status==='approved'&&role==='admin'&&!l.inRoster&&t&&t.code?`<button data-lvroster>${L('Add to roster')} (${esc(t.code)})</button>`:''}
 ${!mgr&&l.status==='changes'?`<button class="pri" data-lvedit>${L('Edit and resend')}</button>`:''}${!mgr&&(l.status==='pending'||l.status==='changes')?`<button class="danger" data-lvdel>${L('Withdraw')}</button>`:''}</div></div>`}
function leaveModal(l){l=l||{};const t0=isoD(addDays(new Date(),1));
 modal(`<h3>${l._id?L('Edit and resend'):L('New leave request')}</h3><div class="f"><label>${L('Type')}<select id="lvT">${leaveTypes().map(t=>`<option value="${esc(t.id)}" ${l.type===t.id?'selected':''}>${esc(t.name)}</option>`).join('')}</select></label>
 <label>${L('From')}<input type="date" id="lvA" value="${esc(l.from||t0)}"></label><label>${L('To')}<input type="date" id="lvB" value="${esc(l.to||t0)}"></label><label>${L('Supporting document (optional)')}<input type="file" id="lvFile" accept=".pdf,image/*"></label></div>
 <label class="pl">${L('Reason')}<textarea id="lvR" rows="3" maxlength="1000">${esc(l.reason||'')}</textarea></label><div id="lvConf" class="lgs"></div><p class="hint" id="lvBal"></p>
 <div class="bar"><button id="x">${L('Cancel')}</button><button class="pri" id="lvSend" data-id="${esc(l._id||'')}">${L('Send request')}</button></div>`);leaveCheck()}
async function leaveCheck(){const a=$('#lvA'),b=$('#lvB');if(!a)return;if(b.value<a.value)b.value=a.value;const t=leaveTypes().find(x=>x.id===$('#lvT').value),n=daysBetween(a.value,b.value),u=usedDays(myStaff,t&&t.id,a.value.slice(0,4));
 $('#lvBal').textContent=t?`${n} day(s). ${t.name} left this year: ${Math.max(0,t.days-u)} of ${t.days}.`+(n>t.days-u?' This is more than your balance.':''):'';
 const box=$('#lvConf');box.textContent='';try{const q=await fb.getDocs(fb.query(fb.collection(fs,HP('appt')),fb.where('staff','==',myStaff)));const L2=[];q.forEach(d=>{const x=d.data();if(x.date>=a.value&&x.date<=b.value&&x.status!=='cancelled')L2.push(x)});
  box.dataset.n=L2.length;box.innerHTML=L2.length?`<p class="warnt">⚠ ${L('These patient appointments fall in your leave:')}</p><ul>${L2.sort((x,y)=>(x.date+x.time).localeCompare(y.date+y.time)).map(x=>`<li>${esc(fmtDate(x.date))} ${esc(x.time.slice(0,2)+':'+x.time.slice(2))}</li>`).join('')}</ul><p class="hint">The admin will help reschedule them.</p>`:''}catch(e){}}
async function fileToB64(f,max){if(!f)return null;const p=await prepFile(f);if(p.blob.size>max)throw new Error(`${f.name} is too large (max ${Math.round(max/1024)} KB).`);return{name:p.name,type:p.type,d:b64(new Uint8Array(await p.blob.arrayBuffer()))}}
async function leaveSend(id){const a=$('#lvA').value,b=$('#lvB').value,type=$('#lvT').value;if(!a||!b){toast('Choose the dates.');return}if(b<a){toast('The end date is before the start date.');return}
 const st=S.staff.find(x=>x.id===myStaff);const btn=$('#lvSend');btn.disabled=true;
 try{const file=await fileToB64($('#lvFile').files[0],700*1024);const d={uid:authUser.uid,staff:myStaff,name:st?st.name:(meDoc.name||''),dept:(st&&st.dept)||'',type,from:a,to:b,reason:$('#lvR').value.trim(),status:'pending',at:Date.now(),conf:+($('#lvConf').dataset.n||0)};if(file)d.file=file;else if(id&&MOD.leave[id]&&MOD.leave[id].file)d.file=MOD.leave[id].file;
  if(id)await fb.setDoc(fb.doc(fs,HP('leave'),id),d);else await fb.addDoc(fb.collection(fs,HP('leave')),d);
  close();toast('Leave request sent.');logAct('request',`Leave request: ${leaveName(type)} ${a} to ${b}`)}catch(e){btn.disabled=false;toast(e&&e.message&&!e.code?e.message:fbErr(e))}}
function leaveDecide(id,status){const l=MOD.leave[id];if(!l)return;const t=leaveTypes().find(x=>x.id===l.type);
 modal(`<h3>${L({approved:'Approve',rejected:'Reject',changes:'Request changes'}[status])}: ${esc(l.name)}</h3><p>${esc(leaveName(l.type))} · ${esc(fmtDate(l.from))} → ${esc(fmtDate(l.to))} (${daysBetween(l.from,l.to)} ${L('Days')})</p>
 <label class="pl">${L('Comment')}<textarea id="lvNote" rows="3" maxlength="500"></textarea></label>${status==='approved'&&role==='admin'&&t&&t.code?`<div class="days"><label><input type="checkbox" id="lvPaint" checked>Write "${esc(t.code)}" in the roster on these days</label></div>`:''}
 <div class="bar"><button id="x">${L('Cancel')}</button><button class="pri" id="lvDo" data-id="${esc(id)}" data-st="${status}">${L('Send')}</button></div>`)}
async function leaveDo(id,status){const l=MOD.leave[id];if(!l)return;const note=$('#lvNote').value.trim(),paint=$('#lvPaint')&&$('#lvPaint').checked;
 try{await fb.updateDoc(fb.doc(fs,HP('leave'),id),{status,note,by:authUser.uid,byName:meDoc.name||'',decided:Date.now(),...(paint?{inRoster:true}:{})});if(status==='approved')await leaveBlock({...l,_id:id});
  if(paint)paintLeave(l);close();
  const msg=`Your ${leaveName(l.type)} leave (${fmtDate(l.from)} to ${fmtDate(l.to)}) was ${L(ST_L[status]).toLowerCase()}${note?': '+note:''}.`;await sendNotif(l.uid,msg);
  logAct(status==='approved'?'approve':'reject',`Leave ${status}: ${l.name} ${l.from} to ${l.to}${note?' · '+note:''}`);toast('Done. '+l.name+' has been notified.')}catch(e){toast(fbErr(e))}}
async function paintLeave(l){const t=leaveTypes().find(x=>x.id===l.type);if(!t||!t.code||role!=='admin')return;snap();
 for(let d=parseD(l.from);d<=parseD(l.to);d=addDays(d,1)){const k=isoD(d).slice(0,7);S.months[k]=S.months[k]||{};S.months[k][l.staff]=S.months[k][l.staff]||{};S.months[k][l.staff][String(d.getDate())]=t.code}
 markDirty();await saveNow(true);try{await fb.updateDoc(fb.doc(fs,HP('leave'),l._id),{inRoster:true})}catch(e){}}
function leaveFile(id){const l=MOD.leave[id];if(!l||!l.file)return;const bin=atob(l.file.d),u=new Uint8Array(bin.length);for(let i=0;i<bin.length;i++)u[i]=bin.charCodeAt(i);saveFile(l.file.name,new Blob([u],{type:l.file.type}))}

// ---------- JOBS & APPLICATIONS
const STAGES=[['submitted','Submitted'],['review','Under review'],['interview','Interview'],['accepted','Accepted'],['rejected','Rejected']];
const stageL=s=>(STAGES.find(x=>x[0]===s)||[0,s])[1];
const stageCls={submitted:'ap-pending',review:'ap-draft',interview:'lg-save',accepted:'ap-active',rejected:'ap-suspended'};
function jobsHTML(){const mgr=role==='admin'||role==='hr'||(role==='head'&&perm('head','jobs'));if(!MOD.jobsOk)return pageWrap('Jobs','',`<p class="hint">${L('Loading…')}</p>`);
 const jobs=Object.values(MOD.jobs).sort((a,b)=>(b.at||0)-(a.at||0)),open=jobs.filter(j=>j.status==='open');
 if(!mgr){const mine=Object.values(MOD.apps).filter(a=>a.uid===authUser.uid);return pageWrap('Jobs','',`<h3>${L('Open positions')}</h3>${open.length?open.map(j=>jobCard(j,false,mine.some(a=>a.job===j._id))).join(''):`<p class="hint">${L('No open positions right now.')}</p>`}
  <h3>${L('My applications')}</h3>${mine.length?mine.map(a=>`<div class="lgr"><div class="lgh"><b>${esc(a.jobTitle)}</b>${pill(stageCls[a.stage],stageL(a.stage))}</div>${a.interview&&a.stage==='interview'?`<div class="lgs">${L('Interview')}: ${esc(fmtDT(a.interview.at))} · ${esc(a.interview.where||'')}</div>`:''}</div>`).join(''):`<p class="hint">${L('No applications yet.')}</p>`}`)}
 const apps=Object.values(MOD.apps);const fJob=MOD.jF||'';const A=apps.filter(a=>!fJob||a.job===fJob);
 const board=`<div class="kan">${STAGES.map(([k,l])=>{const C=A.filter(a=>a.stage===k).sort((a,b)=>(b.updated||b.at||0)-(a.updated||a.at||0));return `<div class="kcol"><h4>${L(l)} <span class="cnt">${C.length}</span></h4>${C.map(a=>`<button class="kcard" data-app="${esc(a._id)}"><b>${esc(a.name||a.contact)}</b><small>${esc(a.jobTitle)}</small>${a.internal?pill('ap-draft','Internal'):''}${a.interview&&k==='interview'?`<small>${esc(fmtDT(a.interview.at))}</small>`:''}</button>`).join('')}</div>`}).join('')}</div>`;
 return pageWrap('Jobs',`<button class="pri" id="jobNew">${ic('brief')}${L('New job posting')}</button><button id="jobLinkBtn">${L('Public jobs link')}</button>`,
  `<h3>${L('Open positions')} / ${L('Closed')}</h3>${jobs.length?jobs.map(j=>jobCard(j,true)).join(''):`<p class="hint">${L('No open positions right now.')}</p>`}
  <h3>${L('Applications')}</h3><label class="inl">${L('Show')}<select id="jF"><option value="">${L('All')}</option>${jobs.map(j=>`<option value="${esc(j._id)}" ${fJob===j._id?'selected':''}>${esc(j.title)}</option>`).join('')}</select></label>${apps.length?board:`<p class="hint">${L('No applications yet.')}</p>`}`)}
function jobCard(j,mgr,applied){const n=Object.values(MOD.apps).filter(a=>a.job===j._id).length;return `<div class="lgr" data-job="${esc(j._id)}"><div class="lgh"><b>${esc(j.title)}</b>${pill(j.status==='open'?'ap-active':'ap-draft',j.status==='open'?'Open':'Closed')}${pill('ap-draft',j.type==='full'?'Full-time':'Part-time')}<time>${esc(deptName(j.dept))}</time></div>${j.req?`<div class="lgs" style="white-space:pre-wrap">${esc(j.req)}</div>`:''}
 <div class="row2">${mgr?`<button data-jedit>${L('Edit')}</button><small class="mut">${n} ${L('Applications').toLowerCase()}</small>`:applied?`<span class="hint">✓ ${L('Submitted')}</span>`:`<button class="pri" data-japply>${L('Apply')}</button>`}</div></div>`}
function jobModal(id){const j=id?MOD.jobs[id]:{status:'open',type:'part'};modal(`<h3>${id?L('Edit'):L('New job posting')}</h3><div class="f"><label>${L('Title')}<input id="jT" value="${esc(j.title||'')}" maxlength="100" placeholder="e.g. Part-time ER physician"></label>
 <label>${L('Department')}<select id="jD"><option value="">—</option>${(S.depts||[]).map(d=>`<option value="${esc(d.id)}" ${j.dept===d.id?'selected':''}>${esc(d.name)}</option>`).join('')}</select></label>
 <label>${L('Type')}<select id="jY"><option value="part" ${j.type!=='full'?'selected':''}>${L('Part-time')}</option><option value="full" ${j.type==='full'?'selected':''}>${L('Full-time')}</option></select></label>
 <label>${L('Status')}<select id="jS"><option value="open" ${j.status==='open'?'selected':''}>${L('Open')}</option><option value="closed" ${j.status!=='open'?'selected':''}>${L('Closed')}</option></select></label></div>
 <label class="pl">${L('Requirements')}<textarea id="jR" rows="5" maxlength="3000" placeholder="e.g. SCFHS license (GP or above), BLS/ACLS, 2 years ER experience">${esc(j.req||'')}</textarea></label>
 <div class="bar">${id?`<button class="danger" id="jDel" data-id="${esc(id)}">${L('Delete')}</button>`:''}<button id="x">${L('Cancel')}</button><button class="pri" id="jOk" data-id="${esc(id||'')}">${L('Save')}</button></div>`)}
async function jobSave(id){const d={title:$('#jT').value.trim(),dept:$('#jD').value,type:$('#jY').value,status:$('#jS').value,req:$('#jR').value.trim(),hosp:HID,hospName:hospName(HID),at:id?MOD.jobs[id].at:Date.now(),updated:Date.now()};if(!d.title){toast('Enter a job title.');return}
 try{if(id)await fb.setDoc(fb.doc(fs,HP('jobs'),id),d);else await fb.addDoc(fb.collection(fs,HP('jobs')),d);close();toast('Job saved.');logAct('save',`Job posting ${id?'updated':'created'}: ${d.title}`);setTimeout(writePubHosp,800)}catch(e){toast(fbErr(e))}}
function appModal(id){const a=MOD.apps[id];if(!a)return;const iv=a.interview||{};
 modal(`<h3>${esc(a.name||a.contact)} ${pill(stageCls[a.stage],stageL(a.stage))}</h3><p class="hint" style="margin-top:-6px">${esc(a.jobTitle)} · ${a.internal?L('Internal'):L('External')} · ${esc(a.contact||'')} · ${esc(fmtDT(a.at))}</p>
 ${a.msg?`<p style="white-space:pre-wrap">${esc(a.msg)}</p>`:''}<div id="appProf" class="apd"><p class="hint">${L('Loading…')}</p></div>
 <fieldset class="sg"><legend>${L('Schedule interview')}</legend><div class="f"><label>${L('Date')}<input type="datetime-local" id="ivAt" value="${iv.at?new Date(iv.at-new Date().getTimezoneOffset()*6e4).toISOString().slice(0,16):''}"></label><label>${L('Location or video link')}<input id="ivW" value="${esc(iv.where||'')}" maxlength="300"></label><label>${L('Interviewer')}<input id="ivBy" value="${esc(iv.by||meDoc.name||'')}" maxlength="80"></label></div><button id="ivOk" data-id="${esc(id)}">${L('Schedule interview')}</button></fieldset>
 <label class="pl">${L('Notes')}<textarea id="apNotes" rows="3" maxlength="3000">${esc(a.notes||'')}</textarea></label>
 <div class="bar" style="flex-wrap:wrap">${a.stage==='submitted'?`<button data-stage="review">${L('Move to')}: ${L('Under review')}</button>`:''}<button class="danger" data-stage="rejected">${L('Reject')}</button><button class="pri" data-stage="accepted">${L('Accept')}</button><button id="apNoteSave">${L('Save')}</button><button id="x">${L('Close')}</button></div>
 ${a.contact?`<p class="hint">${/@/.test(a.contact)?`<a href="mailto:${esc(a.contact)}">Email</a>`:`<a target="_blank" rel="noopener" href="${esc(waLink(a.contact,'Hello '+(a.name||'')+', about your application for '+a.jobTitle))}">WhatsApp</a>`}</p>`:''}`,true);
 const box=$('#ov .box');if(box)box.dataset.app=id;loadAppProfile(a)}
async function loadAppProfile(a){const el=$('#appProf');if(!el)return;try{if(a.internal){const st=S.staff.find(x=>x.id===a.staff);el.innerHTML=`<p>${esc(st?[st.name,st.title,deptName(st.dept)].filter(Boolean).join(' · '):a.name)}</p>`;return}
 const d=await fb.getDoc(fb.doc(fs,'applicants',a.uid));if(!d.exists()){el.innerHTML='<p class="hint">No profile.</p>';return}const p={...d.data(),_id:a.uid};appls[a.uid]=p;
 el.innerHTML=`<div class="lgr" data-ap="${esc(a.uid)}"><button data-apview>${L('Details')} (CV)</button><div class="apd" hidden></div></div>`;el.querySelector('[data-apview]').click()}catch(e){el.innerHTML=`<p class="amsg bad">${esc(fbErr(e))}</p>`}}
async function appStage(id,stage,extra){const a=MOD.apps[id];if(!a)return;const notes=$('#apNotes')?$('#apNotes').value.trim():a.notes||'';
 try{await fb.updateDoc(fb.doc(fs,HP('apps'),id),{stage,notes,updated:Date.now(),by:authUser.uid,hist:[...(a.hist||[]),{stage,at:Date.now(),by:meDoc.name||''}],...(extra||{})});
  const msg={review:`Your application for ${a.jobTitle} at ${hospName(HID)} is under review.`,interview:`Interview for ${a.jobTitle}: ${extra&&extra.interview?fmtDT(extra.interview.at)+' · '+extra.interview.where:''}`,accepted:`Good news: you were accepted for ${a.jobTitle} at ${hospName(HID)}. The admin will contact you.`,rejected:`Thank you for applying for ${a.jobTitle}. We will not continue with your application this time.`}[stage];
  if(msg)await sendNotif(a.uid,msg,a.contact&&!/@/.test(a.contact)?{wa:waLink(a.contact,msg)}:{});
  logAct(stage==='accepted'?'approve':stage==='rejected'?'reject':'save',`Application ${stageL(stage)}: ${a.name} for ${a.jobTitle}`);
  if(stage==='accepted'&&!a.internal&&role==='admin'&&appls[a.uid]&&appls[a.uid].status!=='active'){close();if(confirmBox('Create a part-time doctor account for '+(a.name||'')+' in '+hospName(HID)+'?'))await applApprove(a.uid)}else{close();toast('Saved. The applicant has been notified.')}}catch(e){toast(fbErr(e))}}
function confirmBox(q){return window.confirm(q)}
function applyJobModal(jid,hid,title){modal(`<h3>${L('Apply')}: ${esc(title)}</h3><label class="pl">Message (optional)<textarea id="ajM" rows="4" maxlength="1500" placeholder="Why you are a good fit, when you can start…"></textarea></label><div class="bar"><button id="x">${L('Cancel')}</button><button class="pri" id="ajOk" data-job="${esc(jid)}" data-hid="${esc(hid)}" data-title="${esc(title)}">${L('Send')}</button></div>`)}
async function applyJob(jid,hid,title){const internal=!!meDoc;const st=internal?S.staff.find(x=>x.id===myStaff):null;
 const a={job:jid,jobTitle:title,uid:authUser.uid,name:internal?(meDoc.name||''):((myAppl&&myAppl.f&&myAppl.f.name)||''),contact:internal?(meDoc.empId||''):(myAppl&&myAppl.contact)||'',internal,staff:internal?(myStaff||''):'',stage:'submitted',msg:$('#ajM').value.trim(),at:Date.now(),hist:[{stage:'submitted',at:Date.now()}]};
 try{const ref=fb.doc(fb.collection(fs,HPx(hid,'apps')));const b=fb.writeBatch(fs);b.set(ref,a);if(!internal)b.set(fb.doc(fs,'applicants',authUser.uid,'myapps',ref.id),{hid,id:ref.id,title,at:Date.now()});await b.commit();close();toast('Application sent ✓');if(!internal)loadApplicantJobs()}catch(e){toast(fbErr(e))}}

// ---------- BOOKING (staff side)
async function loadApptP(){const ids=Object.keys(MOD.appt).filter(id=>!MOD.apptP[id]);for(const id of ids){try{const d=await fb.getDoc(fb.doc(fs,HP('appt'),id,'p','info'));MOD.apptP[id]=d.exists()?d.data():{}}catch(e){MOD.apptP[id]={}}}if(ids.length)modRefresh()}
function bookingHTML(){const ds=MOD.bDate||isoD(new Date());const R=Object.values(MOD.appt).filter(a=>role==='admin'||role==='head'||a.staff===myStaff).filter(a=>!MOD.bDoc||a.staff===MOD.bDoc).sort((a,b)=>(a.time+a.staff).localeCompare(b.time+b.staff));
 const sc={booked:'ap-pending',done:'ap-active',noshow:'ap-suspended'};
 return pageWrap('Appointments',`<label class="inl">${L('Date')}<input type="date" id="bDate" value="${esc(ds)}"></label>${role!=='employee'?`<label class="inl">${L('Doctor')}<select id="bDoc"><option value="">${L('All')}</option>${S.staff.map(s=>`<option value="${esc(s.id)}" ${MOD.bDoc===s.id?'selected':''}>${esc(s.name)}</option>`).join('')}</select></label>`:''}`,
 (S.booking?'':`<p class="amsg">Patient booking is off. Turn it on in ${L('Hospital setup')}.</p>`)+(R.length?`<div class="wrap" style="max-height:none"><table class="apt bkt"><tr><th>Time</th><th>${L('Doctor')}</th><th>${L('Patient')}</th><th>${L('Status')}</th><th></th></tr>${R.map(a=>{const p=MOD.apptP[a._id]||{};return `<tr data-appt="${esc(a._id)}"><td><b>${esc(a.time.slice(0,2)+':'+a.time.slice(2))}</b></td><td>${esc(staffName(a.staff))}</td><td>${esc(p.name||'…')}<small style="display:block">${esc(p.phone||'')}${p.note?' · '+esc(p.note):''}</small></td><td>${pill(sc[a.status]||'',{booked:'Booked',done:'Done',noshow:'No-show'}[a.status]||a.status)}</td><td class="nowrap">${a.status==='booked'?`<button data-ast="done">${L('Mark done')}</button><button data-ast="noshow">${L('No-show')}</button><button class="danger" data-acancel>${L('Cancel')}</button>`:''}</td></tr>`}).join('')}</table></div>`:`<p class="hint">${L('No appointments.')}</p>`))}
async function apptStatus(id,st){try{await fb.updateDoc(fb.doc(fs,HP('appt'),id),{status:st,upd:Date.now()})}catch(e){toast(fbErr(e))}}
async function apptCancelStaff(id){const a=MOD.appt[id];if(!a)return;if(!confirmBox('Cancel this appointment? The patient will be notified.'))return;
 try{const b=fb.writeBatch(fs);b.delete(fb.doc(fs,HP('appt'),id,'p','info'));b.delete(fb.doc(fs,HP('appt'),id));b.delete(fb.doc(fs,'patients',a.uid,'my',HID+'__'+id));await b.commit();statInc(HID,a.date.slice(0,7),'cancel');
  await sendNotif(a.uid,`Your appointment with ${staffName(a.staff)} on ${fmtDate(a.date)} at ${a.time.slice(0,2)}:${a.time.slice(2)} was cancelled by the hospital. Please book another time.`);logAct('save',`Cancelled appointment ${a.date} ${a.time} with ${staffName(a.staff)}`);toast('Cancelled. The patient was notified.')}catch(e){toast(fbErr(e))}}

// ---------- events for modules
document.addEventListener('click',async e=>{const t=e.target.closest('button');if(!t)return;
 if(t.id==='langBtn'){setLang(lang==='ar'?'en':'ar');return}
 if(t.id==='bellBtn'){notifModal();return}if(t.id==='nfAll'){markRead(Object.values(notifs).filter(n=>!n.read).map(n=>n._id));return}
 if(t.dataset.bc){$('#brandC').value=t.dataset.bc;S.brand=t.dataset.bc;applyBrand();return}
 if(t.id==='setupBtn'){setupModal();return}if(t.id==='setupOk'){setupSave();return}
 if(t.id==='rAdd'){const n=$('#rNew').value.trim();if(!n){toast('Type the role name.');return}const base=$('#rBase').value;await setupSave();snap();S.roles=[...cRoles(),{id:'r'+Date.now().toString(36),name:n,base}];markDirty();await saveNow(true);setupModal();toast('Role added. Tick its permissions, then Save.');return}
 if(t.dataset.rdel){const r=cRole(t.dataset.rdel);if(!r||!confirmBox('Remove the role "'+r.name+'"? People with it go back to "'+((BASE_ROLES.find(b=>b[0]===r.base)||[0,r.base])[1])+'".'))return;await setupSave();snap();S.roles=cRoles().filter(x=>x.id!==r.id);if(S.perms)delete S.perms['c_'+r.id];markDirty();await saveNow(true);setupModal();return}
 if(t.id==='dpAdd'){const v=$('#dpNew').value.trim();if(!v)return;const id='d'+Date.now().toString(36);$('#dpList').insertAdjacentHTML('beforeend',`<div class="hrow" data-dp="${id}"><input value="${esc(v)}" maxlength="60"><button type="button" class="danger" data-dpdel>${L('Remove')}</button></div>`);$('#dpNew').value='';document.querySelectorAll('[data-sdept]').forEach(s=>s.insertAdjacentHTML('beforeend',`<option value="${id}">${esc(v)}</option>`));return}
 if(t.dataset.dpdel!==undefined){t.closest('[data-dp]').remove();return}
 if(t.id==='jobCopy'||t.id==='jobLinkBtn'){const u=location.origin+location.pathname+'?jobs='+HID;try{await navigator.clipboard.writeText(u);toast('Link copied: '+u)}catch(er){prompt('Copy this link',u)}return}
 if(t.dataset.callin){callIn(t.dataset.callin,t.dataset.date);return}
 if(t.dataset.asel){MOD.aSel=t.dataset.asel;render();return}
 if(t.id==='aEdit'){availModal(t.dataset.sid);return}if(t.id==='avOk'){availSave(t.dataset.sid);return}
 if(t.dataset.rradd!==undefined){t.parentNode.querySelector('.rrs').insertAdjacentHTML('beforeend',`<span class="rr"><input type="time" value="08:00" data-s> – <input type="time" value="16:00" data-e><button type="button" class="icon" data-rrdel>${ic('xx')}</button></span>`);return}
 if(t.dataset.rrdel!==undefined){t.closest('.rr').remove();return}
 if(t.id==='ovAdd'){$('#ovList').insertAdjacentHTML('beforeend',ovRow('',{off:true}));return}if(t.id==='blAdd'){$('#blList').insertAdjacentHTML('beforeend',blRow(null));return}
 if(t.dataset.ovdel!==undefined){t.closest('.ovr').remove();return}
 if(t.id==='lvNew'){leaveModal();return}if(t.id==='lvSend'){leaveSend(t.dataset.id);return}if(t.id==='lvDo'){t.disabled=true;leaveDo(t.dataset.id,t.dataset.st);return}
 const lv=t.closest('[data-lv]');if(lv){const id=lv.dataset.lv;if(t.dataset.lvok!==undefined)leaveDecide(id,'approved');else if(t.dataset.lvno!==undefined)leaveDecide(id,'rejected');else if(t.dataset.lvch!==undefined)leaveDecide(id,'changes');else if(t.dataset.lvfile!==undefined)leaveFile(id);else if(t.dataset.lvedit!==undefined)leaveModal(MOD.leave[id]);else if(t.dataset.lvroster!==undefined){paintLeave(MOD.leave[id]);toast('Added to the roster.')}else if(t.dataset.lvdel!==undefined){if(confirmBox('Withdraw this leave request?'))try{await fb.deleteDoc(fb.doc(fs,HP('leave'),id))}catch(er){toast(fbErr(er))}}return}
 if(t.id==='jobNew'){jobModal();return}if(t.id==='jOk'){jobSave(t.dataset.id);return}if(t.id==='jDel'){if(confirmBox('Delete this job posting?'))try{await fb.deleteDoc(fb.doc(fs,HP('jobs'),t.dataset.id));close()}catch(er){toast(fbErr(er))}return}
 const jb=t.closest('[data-job]');if(jb&&screen==='app'){const j=MOD.jobs[jb.dataset.job];if(t.dataset.jedit!==undefined)jobModal(jb.dataset.job);else if(t.dataset.japply!==undefined&&j)applyJobModal(j._id,HID,j.title);return}
 if(t.id==='ajOk'){t.disabled=true;applyJob(t.dataset.job,t.dataset.hid,t.dataset.title);return}
 if(t.dataset.app){appModal(t.dataset.app);return}
 const ab=t.closest('[data-app]');if(ab&&t.closest('#ov')){const id=ab.dataset.app;if(t.dataset.stage){t.disabled=true;appStage(id,t.dataset.stage);return}
  if(t.id==='ivOk'){const at=$('#ivAt').value;if(!at){toast('Choose the interview date and time.');return}appStage(id,'interview',{interview:{at:new Date(at).getTime(),where:$('#ivW').value.trim(),by:$('#ivBy').value.trim()}});return}
  if(t.id==='apNoteSave'){try{await fb.updateDoc(fb.doc(fs,HP('apps'),id),{notes:$('#apNotes').value.trim(),updated:Date.now()});toast(L('Saved'))}catch(er){toast(fbErr(er))}return}}
 const ap=t.closest('[data-appt]');if(ap&&screen==='app'){if(t.dataset.ast)apptStatus(ap.dataset.appt,t.dataset.ast);else if(t.dataset.acancel!==undefined)apptCancelStaff(ap.dataset.appt);return}
});
document.addEventListener('change',e=>{const t=e.target;
 if(t.id==='aSel'){MOD.aSel=t.value;render()}else if(t.id==='lvF'){MOD.lvF=t.value;render()}else if(t.id==='jF'){MOD.jF=t.value;render()}
 else if(t.id==='bDate'){MOD.bDate=t.value;MOD.key='';MOD.apptP={};render()}else if(t.id==='bDoc'){MOD.bDoc=t.value;render()}
 else if(t.id==='lvA'||t.id==='lvB'||t.id==='lvT')leaveCheck()});

// ---------- PUBLIC JOBS PAGE (?jobs=<hospital>)
const PUBJOBS=(()=>{try{return new URLSearchParams(location.search).get('jobs')||''}catch(e){return ''}})();
let pubJobsSeen=false,pubJobs=null;
async function loadPubJobs(){try{const h=await fb.getDoc(fb.doc(fs,'pubHosp',PUBJOBS));const q=await fb.getDocs(fb.query(fb.collection(fs,HPx(PUBJOBS,'jobs')),fb.where('status','==','open')));const J=[];q.forEach(d=>J.push({...d.data(),_id:d.id}));pubJobs={name:h.exists()?h.data().name:'',jobs:J}}catch(e){pubJobs={name:'',jobs:[],err:fbErr(e)}}if(screen==='login'||screen==='loading')renderGate()}
function pubJobsPage(){if(!pubJobs){if(fb)loadPubJobs();return gateCard(`<p class="hint">${L('Loading…')}</p>`,'wide')}
 return gateCard(`<h2 style="margin:0 0 4px">${L('Open positions')}</h2><p class="hint">${esc(pubJobs.name)}</p>${pubJobs.err?`<p class="amsg bad">${esc(pubJobs.err)}</p>`:''}
 ${pubJobs.jobs.length?pubJobs.jobs.map(j=>`<div class="lgr"><div class="lgh"><b>${esc(j.title)}</b>${pill('ap-draft',j.type==='full'?'Full-time':'Part-time')}</div>${j.req?`<div class="lgs" style="white-space:pre-wrap">${esc(j.req)}</div>`:''}<div class="row2"><button class="pri" data-pjapply="${esc(j._id)}">${L('Apply now')}</button></div></div>`).join(''):`<p class="hint">${L('No open positions right now.')}</p>`}
 <button class="link" id="pjLogin">${L('Sign in')}</button>${langBtn()}`,'wide')}

// ---------- APPLICANT: open positions + my applications (inside the application page)
async function loadApplicantJobs(){const box=$('#apJobs');if(!box||!authUser)return;box.innerHTML=`<p class="hint">${L('Loading…')}</p>`;
 try{const hs=await fb.getDocs(fb.query(fb.collection(fs,'pubHosp'),fb.where('jobs','==',true)));const out=[];
  for(const h of hs.docs){const q=await fb.getDocs(fb.query(fb.collection(fs,HPx(h.id,'jobs')),fb.where('status','==','open')));q.forEach(d=>out.push({...d.data(),_id:d.id,hid:h.id,hname:h.data().name}))}
  const my=await fb.getDocs(fb.collection(fs,'applicants',authUser.uid,'myapps'));const mine=[];for(const p of my.docs){const x=p.data();try{const a=await fb.getDoc(fb.doc(fs,HPx(x.hid,'apps'),x.id));if(a.exists())mine.push({...a.data(),hname:hospName(x.hid)!==x.hid?hospName(x.hid):''})}catch(e){}}
  let want='';try{want=sessionStorage.getItem('hmg_wantjob')||''}catch(e){}
  box.innerHTML=`<fieldset class="sg"><legend>${L('Open positions')}</legend>${out.length?out.map(j=>{const done=mine.some(a=>a.job===j._id);return `<div class="lgr ${want===j._id?'unread':''}"><div class="lgh"><b>${esc(j.title)}</b>${pill('ap-draft',j.type==='full'?'Full-time':'Part-time')}<time>${esc(j.hname||'')}</time></div>${j.req?`<div class="lgs" style="white-space:pre-wrap">${esc(j.req)}</div>`:''}<div class="row2">${done?`<span class="hint">✓ ${L('Submitted')}</span>`:`<button type="button" class="pri" data-ajob="${esc(j._id)}" data-hid="${esc(j.hid)}" data-title="${esc(j.title)}">${L('Apply')}</button>`}</div></div>`}).join(''):`<p class="hint">${L('No open positions right now.')}</p>`}</fieldset>
  <fieldset class="sg"><legend>${L('My applications')}</legend>${mine.length?mine.map(a=>`<div class="lgr"><div class="lgh"><b>${esc(a.jobTitle)}</b>${pill(stageCls[a.stage],stageL(a.stage))}</div>${a.stage==='interview'&&a.interview?`<div class="lgs">${L('Interview')}: <b>${esc(fmtDT(a.interview.at))}</b> · ${esc(a.interview.where||'')}</div>`:''}</div>`).join(''):`<p class="hint">${L('No applications yet.')}</p>`}</fieldset>`}
 catch(e){box.innerHTML=`<p class="amsg bad">${esc(fbErr(e))}</p>`}}

// ---------- PATIENT PORTAL
let myPatient=null,myPatientUnsub=null,PT={v:'book',h:'',info:null,dept:'',doc:'',date:'',slots:null,mine:null,re:null,hosps:null};
function stopPatient(){if(myPatientUnsub){myPatientUnsub();myPatientUnsub=null}myPatient=null;PT={v:'book',h:'',info:null,dept:'',doc:'',date:'',slots:null,mine:null,re:null,hosps:null}}
function patientPage(){const p=myPatient||{};const tab=(k,l)=>`<button type="button" data-ptv="${k}" aria-current="${PT.v===k?'page':'false'}">${L(l)}</button>`;
 let body='';
 if(PT.v==='book'){if(!PT.hosps){loadPtHosps();body=`<p class="hint">${L('Loading…')}</p>`}else{const info=PT.info,docs=info?info.doctors.filter(d=>!PT.dept||d.dept===PT.dept):[];
  body=`${PT.re?`<p class="apban">${L('Reschedule')}: ${esc(PT.re.doctor)} · ${esc(fmtDate(PT.re.date))} ${esc(PT.re.time.slice(0,2)+':'+PT.re.time.slice(2))} <button type="button" class="link" id="ptReX">${L('Cancel')}</button></p>`:''}
  <div class="f"><label>${L('Hospital')}<select id="ptH"><option value="">${L('Choose')}</option>${PT.hosps.map(h=>`<option value="${esc(h.id)}" ${PT.h===h.id?'selected':''}>${esc(h.name)}</option>`).join('')}</select></label>
  ${info?`<label>${L('Department')}<select id="ptD"><option value="">${L('All')}</option>${info.depts.map(d=>`<option value="${esc(d.id)}" ${PT.dept===d.id?'selected':''}>${esc(d.name)}</option>`).join('')}</select></label>`:''}</div>
  ${info?`<div class="ptdocs">${docs.map(d=>`<button type="button" class="kcard ${PT.doc===d.id?'sel':''}" data-ptdoc="${esc(d.id)}"><b>${esc(d.name)}</b><small>${esc([d.title,(info.depts.find(x=>x.id===d.dept)||{}).name].filter(Boolean).join(' · '))}</small></button>`).join('')||`<p class="hint">No doctors.</p>`}</div>`:''}
  ${PT.doc?`<div class="f"><label>${L('Date')}<input type="date" id="ptDate" min="${isoD(new Date())}" max="${isoD(addDays(new Date(),60))}" value="${esc(PT.date)}"></label></div>`:''}
  ${PT.doc&&PT.date?`<h4>${L('Available times')}</h4>${PT.slots==null?`<p class="hint">${L('Loading…')}</p>`:PT.slots.length?`<div class="slots">${PT.slots.map(s=>`<button type="button" data-slot="${s}">${s}</button>`).join('')}</div>`:`<p class="hint">${L('No free times on this day.')}</p>`}`:''}`}}
 else if(PT.v==='mine'){if(PT.mine==null){loadPtMine();body=`<p class="hint">${L('Loading…')}</p>`}else body=PT.mine.length?PT.mine.map(a=>{const late=a.startMs-Date.now()<(a.cancelH||0)*36e5,past=a.startMs<Date.now();return `<div class="lgr"><div class="lgh"><b>${esc(a.doctor)}</b><time>${esc(a.hname||'')}</time></div><div class="lgs">${esc(fmtDate(a.date))} · <b>${esc(a.time.slice(0,2)+':'+a.time.slice(2))}</b></div>${past?'':`<div class="row2">${late?`<span class="hint">Too close to the visit to change online (${a.cancelH} h). Please call the hospital.</span>`:`<button type="button" data-ptre="${esc(a._k)}">${L('Reschedule')}</button><button type="button" class="danger" data-ptcan="${esc(a._k)}">${L('Cancel')}</button>`}</div>`}</div>`}).join(''):`<p class="hint">${L('No appointments.')}</p>`}
 else body=`<div class="f"><label>${L('Name')}<input id="ppN" value="${esc(p.name||'')}" maxlength="80"></label><label>${L('Phone')}<input id="ppP" type="tel" value="${esc(p.phone||(p.kind==='phone'?p.contact:''))}" maxlength="20"></label><label>Date of birth<input id="ppB" type="date" value="${esc(p.dob||'')}"></label></div><div class="bar"><button type="button" class="pri" id="ppSave">${L('Save')}</button></div>`;
 return gateCard(`<div class="modh"><h2 style="margin:0">${L('Book a doctor visit')}</h2><div class="modacts">${bellBtn()}${langBtn()}</div></div><p class="hint" style="margin:0 0 10px">${esc(p.name||p.contact||'')}</p>
 <nav class="tabs" style="margin:0 0 12px">${tab('book','Book a visit')}${tab('mine','My appointments')}${tab('me','My details')}</nav>${body}<button class="link" id="signOut">${L('Sign out')}</button>`,'wide')}
function ptRender(){if(screen==='patient'&&!$('#ov.on'))renderGate()}
async function loadPtHosps(){try{const q=await fb.getDocs(fb.query(fb.collection(fs,'pubHosp'),fb.where('booking','==',true)));PT.hosps=q.docs.map(d=>({id:d.id,name:d.data().name||d.id}));if(PT.hosps.length===1&&!PT.h){PT.h=PT.hosps[0].id;await loadPtInfo()}}catch(e){PT.hosps=[];toast(fbErr(e))}ptRender()}
async function loadPtInfo(){PT.info=null;PT.doc='';PT.slots=null;if(!PT.h)return;try{const d=await fb.getDoc(fb.doc(fs,HPx(PT.h,'pub/info')));PT.info=d.exists()?d.data():{depts:[],doctors:[]};PT.info.depts=PT.info.depts||[];PT.info.doctors=PT.info.doctors||[]}catch(e){toast(fbErr(e))}}
async function loadSlots(){PT.slots=null;ptRender();const{h,doc,date}=PT;try{const av=await fb.getDoc(fb.doc(fs,HPx(h,'avail'),doc));const a=liveAvail(av.exists()?av.data():null);if(!a||!a.book){PT.slots=[];ptRender();return}
 const step=+a.slot||+PT.info.slotMin||20,R=rangesOn(a,date),bl=(a.blocks||[]).filter(b=>b.d===date),now=new Date();
 const q=await fb.getDocs(fb.query(fb.collection(fs,HPx(h,'appt')),fb.where('staff','==',doc),fb.where('date','==',date)));const taken=new Set(q.docs.map(d=>d.data().time));
 const out=[];for(const r of R)for(let m=hm(r.s);m+step<=hm(r.e);m+=step){const t=hhmm(m),k=t.replace(':','');if(taken.has(k))continue;if(bl.some(b=>m<hm(b.e)&&m+step>hm(b.s)))continue;const dt=parseD(date);dt.setHours(Math.floor(m/60),m%60);if(dt<=now)continue;out.push(t)}
 PT.slots=out}catch(e){PT.slots=[];toast(fbErr(e))}ptRender()}
function bookConfirm(t){const p=myPatient||{},d=PT.info.doctors.find(x=>x.id===PT.doc)||{};modal(`<h3>${L('Confirm booking')}</h3><p><b>${esc(d.name)}</b><br>${esc(fmtDate(PT.date))} · <b>${esc(t)}</b><br>${esc((PT.hosps.find(h=>h.id===PT.h)||{}).name||'')}</p>
 <div class="f"><label>${L('Name')}<input id="bkN" value="${esc(p.name||'')}" maxlength="80"></label><label>${L('Phone')}<input id="bkP" type="tel" value="${esc(p.phone||(p.kind==='phone'?p.contact:''))}" maxlength="20"></label></div><label class="pl">${L('Notes')}<textarea id="bkNote" rows="2" maxlength="300" placeholder="Reason for the visit (optional)"></textarea></label>
 <p class="hint">You can cancel or change online up to ${esc(PT.info.cancelH!=null?PT.info.cancelH:24)} hours before the visit.</p><div class="bar"><button id="x">${L('Cancel')}</button><button class="pri" id="bkOk" data-t="${esc(t)}">${L('Confirm booking')}</button></div>`)}
async function bookDo(t){const name=$('#bkN').value.trim(),phone=$('#bkP').value.trim();if(!name||!phone){toast('Enter your name and phone.');return}
 const{h,doc,date}=PT,k=t.replace(':',''),id=`${doc}_${date}_${k}`,start=parseD(date);start.setHours(+t.slice(0,2),+t.slice(3,5));const d=PT.info.doctors.find(x=>x.id===doc)||{};
 try{await fb.runTransaction(fs,async tx=>{const ref=fb.doc(fs,HPx(h,'appt'),id);const ex=await tx.get(ref);if(ex.exists())throw{code:'x-taken'};
  tx.set(ref,{staff:doc,date,time:k,uid:authUser.uid,status:'booked',startTs:fb.Timestamp.fromDate(start),at:Date.now()});
  tx.set(fb.doc(fs,HPx(h,'appt'),id,'p','info'),{uid:authUser.uid,name,phone,note:$('#bkNote').value.trim()});
  tx.set(fb.doc(fs,'patients',authUser.uid,'my',h+'__'+id),{hid:h,id,date,time:k,doctor:d.name||'',hname:(PT.hosps.find(x=>x.id===h)||{}).name||'',cancelH:+(PT.info.cancelH!=null?PT.info.cancelH:24),startMs:start.getTime()});
  if(PT.re){const o=PT.re;tx.delete(fb.doc(fs,HPx(o.hid,'appt'),o.id,'p','info'));tx.delete(fb.doc(fs,HPx(o.hid,'appt'),o.id));tx.delete(fb.doc(fs,'patients',authUser.uid,'my',o._k))}});
  if(!myPatient.name||!myPatient.phone)try{await fb.updateDoc(fb.doc(fs,'patients',authUser.uid),{name,phone})}catch(e){}
  close();await sendNotif(authUser.uid,`Booked: ${d.name} on ${fmtDate(date)} at ${t}.`);toast('Booked ✓');PT.re=null;PT.mine=null;PT.v='mine';ptRender()}
 catch(e){toast(e&&e.code==='x-taken'?'Sorry, someone just took this time. Choose another.':fbErr(e));close();loadSlots()}}
async function loadPtMine(){try{const q=await fb.getDocs(fb.collection(fs,'patients',authUser.uid,'my'));PT.mine=q.docs.map(d=>({...d.data(),_k:d.id})).sort((a,b)=>a.startMs-b.startMs)}catch(e){PT.mine=[];toast(fbErr(e))}ptRender()}
async function ptCancel(k){const a=(PT.mine||[]).find(x=>x._k===k);if(!a||!confirmBox('Cancel this appointment?'))return;try{const b=fb.writeBatch(fs);b.delete(fb.doc(fs,HPx(a.hid,'appt'),a.id,'p','info'));b.delete(fb.doc(fs,HPx(a.hid,'appt'),a.id));b.delete(fb.doc(fs,'patients',authUser.uid,'my',k));await b.commit();statInc(a.hid,a.date.slice(0,7),'cancel');toast('Appointment cancelled.');PT.mine=null;ptRender()}catch(e){toast(fbErr(e))}}
function watchPatient(u){if(myPatientUnsub)return;myPatientUnsub=fb.onSnapshot(fb.doc(fs,'patients',u.uid),sn=>{myPatient=sn.exists()?sn.data():null;gateSeen.p=true;gateDecide()},()=>{myPatient=null;gateSeen.p=true;gateDecide()})}
let gateSeen={a:false,p:false};
function gateDecide(){if(meDoc)return;if(myPatient){if(screen!=='patient'){screen='patient';renderGate()}return}
 if(myAppl){if(myAppl.status==='suspended'){screen='noaccess';gateMsg='Your account is paused by the admin. Contact them if you need help.';render();return}if(screen!=='apply'){screen='apply';render();renderMyFiles();loadApplicantJobs()}return}
 if(gateSeen.a&&gateSeen.p){screen='noaccess';gateMsg='';render()}}

document.addEventListener('click',async e=>{const t=e.target.closest('button');if(!t)return;
 if(t.dataset.pjapply){try{sessionStorage.setItem('hmg_wantjob',t.dataset.pjapply)}catch(er){}pubJobsSeen=true;screen='signup';signKind='job';render();return}
 if(t.id==='pjLogin'){pubJobsSeen=true;screen='login';render();return}
 if(t.dataset.ajob){applyJobModal(t.dataset.ajob,t.dataset.hid,t.dataset.title);return}
 if(t.id==='toBook'){screen='signup';signKind='patient';gateMsg='';render();return}
 if(t.dataset.sk){signKind=t.dataset.sk;render();return}
 if(t.dataset.ptv){PT.v=t.dataset.ptv;if(PT.v==='mine')PT.mine=null;ptRender();return}
 if(t.dataset.ptdoc){PT.doc=t.dataset.ptdoc;PT.date=PT.date||isoD(new Date());PT.slots=null;ptRender();loadSlots();return}
 if(t.dataset.slot){bookConfirm(t.dataset.slot);return}if(t.id==='bkOk'){t.disabled=true;bookDo(t.dataset.t);return}
 if(t.dataset.ptcan){ptCancel(t.dataset.ptcan);return}
 if(t.dataset.ptre){const a=PT.mine.find(x=>x._k===t.dataset.ptre);if(!a)return;PT.re=a;PT.v='book';PT.h=a.hid;await loadPtInfo();PT.doc=a.id.split('_')[0];PT.date=a.date;ptRender();loadSlots();return}
 if(t.id==='ptReX'){PT.re=null;ptRender();return}
 if(t.id==='ppSave'){try{await fb.updateDoc(fb.doc(fs,'patients',authUser.uid),{name:$('#ppN').value.trim(),phone:$('#ppP').value.trim(),dob:$('#ppB').value});toast(L('Saved'))}catch(er){toast(fbErr(er))}return}
});
document.addEventListener('change',async e=>{const t=e.target;if(t.id==='ptH'){PT.h=t.value;PT.dept='';await loadPtInfo();ptRender()}else if(t.id==='ptD'){PT.dept=t.value;PT.doc='';ptRender()}else if(t.id==='ptDate'){PT.date=t.value;loadSlots()}});

// =================== v15 professional layout ===================
function applyBrand(){const b=/^#[0-9a-f]{6}$/i.test(S.brand||'')?S.brand:'#0284C7',r=document.documentElement.style;
 if(dark()){r.setProperty('--red',`color-mix(in srgb, ${b} 55%, white)`);r.setProperty('--redh',`color-mix(in srgb, ${b} 40%, white)`);r.setProperty('--redsoft',`color-mix(in srgb, ${b} 28%, #1c1c20)`)}
 else{r.setProperty('--red',b);r.setProperty('--redh',`color-mix(in srgb, ${b} 80%, black)`);r.setProperty('--redsoft',`color-mix(in srgb, ${b} 12%, white)`)}}
const PAGE_T={ann:'Announcements',ho:'Shift handover',train:'Training and CME',deskq:'Check-in QR',fair:'Roster fairness',expiry:'Expiring items',clients:'Clients',errs:'Errors',fin:'Payments and VAT',pol:'Policies and SOPs',inc:'Incidents and complaints',equip:'Equipment',kpi:'KPI targets',pfbv:'Patient feedback',swaps:'Shift swap board',att:'Attendance',otpay:'Overtime pay',clockq:'Clock-in screen',mreport:'Monthly report',backup:'Backup and restore',group:'Group dashboard',cssd:'Sterile trays',msgs:'Patient messages',mypt:'My patients',er:'ER board',beds:'Beds',ot:'Operating theatre',hr:'Staff records',stock:'Inventory',buy:'Purchasing',home:'Dashboard',stats:'Analytics',roster:'Roster',today:'Today',avail:'Availability',leave:'Leave',jobs:'Jobs',booking:'Booking',patients:'Patients',reports:'Reports'};
function navList(){if(!authUser||!meDoc||role==='viewer')return [];return [['home','grid','Dashboard'],...tabList()]}
const navLabel=(k,l)=>k==='roster'?T('tab_roster'):k==='patients'?T('tab_patients'):k==='reports'?T('tab_reports'):esc(L(l));
function sideHTML(){const N=navList();if(!N.length)return '';const badge=n=>n?`<span class="badge">${n}</span>`:'';
 const adm=role==='hr'?[['applBtn','user',esc(L('Applicants'))+badge(applPending())]]:isAdmin()?[['usersBtn','users',T('b_users')],['setupBtn','gear',esc(L('Hospital setup'))],['setBtn','gear',T('b_settings')],...(live&&authUser?[['reqInbox','swap',esc(L('Requests'))+badge(pendingCount())]]:[]),['applBtn','user',esc(L('Applicants'))+badge(applPending())],['logBtn','list',esc(L('Activity log'))],...(isOwner?[['hospBtn','home2',esc(L('Hospitals'))]]:[])]:[];
 return `<aside class="side" aria-label="Menu"><div class="sbrand"><img src="${logo()}" alt=""><div><b>${esc(hospName(HID)!=='Main hospital'?hospName(HID):(S.dept||hospName(HID)))}</b><small>${esc(S.org||'')}</small></div></div>
 ${navGroups(N,([k,i,l])=>`<button class="ni" data-view="${k}" aria-current="${view===k?'page':'false'}">${ic(i)}<span>${navLabel(k,l)}</span>${k==='leave'&&isAdmin()&&MOD.lvPend?badge(MOD.lvPend):''}${k==='jobs'&&isAdmin()?badge(applPending()):''}</button>`)}
 ${adm.length?`<div class="sgrp">${esc(L('Administration'))}</div><nav class="snav">${adm.map(([id,i,l])=>`<button class="ni" id="${id}">${ic(i)}<span>${l}</span></button>`).join('')}</nav>`:''}<div class="sfoot mobonly">${langBtn()}<button id="themeBtn" class="icon" aria-label="${dark()?'Switch to light mode':'Switch to dark mode'}">${ic(dark()?'sun':'moon')}</button></div></aside><div class="scrim" id="scrim"></div>`}
function topHTML(){const edit=role==='admin'||(role==='employee'&&canRow(myStaff));const onRoster=view==='roster';
 return `<header class="topbar">${navList().length?`<button id="menuBtn" class="icon mobonly" aria-label="Menu">${ic('menu')}</button>`:''}<h2 class="ptitle">${esc(L(view==='booking'&&frontDesk()?'Front desk':PAGE_T[view]||'Roster'))}</h2>
 ${isOwner||myHosps().length>1?`<select id="hospSel" aria-label="Hospital" class="hsel">${hospChoices().map(id=>`<option value="${esc(id)}" ${id===HID?'selected':''}>${esc(hospName(id))}</option>`).join('')}</select>`:''}${onRoster||(view==='stats'&&stP==='month')?`<input type="month" id="mon" value="${esc(S.cur)}" aria-label="Month">`:''}<span class="rtag hidem" id="roleTag"></span><span id="status" class="status"></span><span class="grow"></span>
 ${edit&&onRoster?`<button id="undo" class="icon" ${undo.length?'':'disabled'} title="${T('b_undo')}" aria-label="${T('b_undo')}">${ic('undo')}</button><button id="discardBtn" class="icon hidem" aria-label="Discard" ${dirty?'':'disabled'} title="Remove all changes since the last save">${ic('xx')}</button><button id="saveBtn" class="pri save" ${dirty?'':'disabled'} title="Save changes (Ctrl+S)">${ic('save')}Save</button>`:''}
 ${role==='employee'&&onRoster?`<button id="reqNew" class="pri hidem">${ic('swap')}Request a change</button>`:''}${bellBtn()}<span class="hidem" style="display:contents">${langBtn()}<button id="themeBtn" class="icon" aria-label="${dark()?'Switch to light mode':'Switch to dark mode'}" title="${dark()?'Light mode':'Dark mode'}">${ic(dark()?'sun':'moon')}</button></span>${acctBtn()}</header>`}
function mnavHTML(){const N=navList();if(!N.length)return '';const pick=['home','roster',N.some(x=>x[0]==='today')?'today':'avail','leave'].filter(k=>N.some(x=>x[0]===k));const ico={home:'grid',roster:'cal',today:'users',avail:'clock',leave:'sun'};
 return `<nav class="mnav" aria-label="Quick menu">${pick.map(k=>`<button data-view="${k}" aria-current="${view===k?'page':'false'}">${ic(ico[k])}<span>${navLabel(k,(N.find(x=>x[0]===k)||[])[2]||PAGE_T[k])}</span></button>`).join('')}<button id="menuBtn2">${ic('menu')}<span>${esc(L('More'))}</span></button></nav>`}
function shell(content){return `<div class="shell${navList().length?'':' noside'}">${sideHTML()}<div class="mainc">${topHTML()}<div id="meBar"></div>${content}</div></div>${mnavHTML()}`}
function rosterHead(){const edit=role==='admin'||(role==='employee'&&canRow(myStaff));
 return `<section class="band phead"><img class="logo" src="${logo()}" alt=""><div class="pht"><div class="org">${esc(S.org)}</div><h1>${T('title')} · ${esc(mName())}</h1><input class="dept" id="dept" value="${esc(S.dept)}" aria-label="Unit or department" ${isAdmin()?'':'readonly'}></div></section>
 <div class="band rtools">${isAdmin()?`<button id="addDoc">${ic('user')}${T('b_add')}</button><button id="swapBtn">${ic('swap')}${T('b_swap')}</button>`:''}${role==='admin'?`<button id="arOpen">${ic('grid')}${esc(L('Auto-fill month'))}</button>`:''}${edit?`<button id="assign">${ic('cal')}${T('b_assign')}</button>`:''}${isAdmin()?`<button id="impTop">${ic('dl')}${esc(L('Import Excel'))}</button><input type="file" id="impX2" hidden accept=".xlsx,.xls,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"><button id="eraseBtn" class="danger">${ic('trash')}${esc(L('Erase'))}</button>`:''}<button id="pdf">${ic('dl')}${T('b_pdf')}</button>${role==='employee'?`<button id="reqNew2" class="pri">${ic('swap')}Request a change</button>`:''}</div>`}

// ---------- Dashboard
function homeHTML(){const td=isoD(new Date()),by=dutyFor(td),work=Object.values(by).filter(g=>WORK_CATS(g.code)),onDuty=new Set(work.flatMap(g=>g.list.map(s=>s.id)));
 const h=new Date().getHours(),greet=h<12?'Good morning':h<17?'Good afternoon':'Good evening',nm=(()=>{const w=((meDoc&&meDoc.name)||'').trim().split(/\s+/);return /^dr\.?$/i.test(w[0]||'')?w.slice(0,2).join(' '):w[0]||''})();
 const head=`<section class="band"><h1 class="hh">${esc(L(greet))}${nm?', '+esc(nm):''}</h1><p class="hint" style="margin:2px 0 0">${esc(fmtDate(td))} · ${esc(hospName(HID)!=='Main hospital'?hospName(HID):S.dept||'')}</p></section>`;
 const card=(lab,val,sub,act)=>`<button class="kcardx" ${act||''}><small>${esc(L(lab))}</small><b>${val}</b><span>${esc(sub||'')}</span></button>`;
 if(role==='nurse'){const sec=(t,b)=>`<section class="band"><h3 class="hh3">${esc(L(t))}</h3>${b}</section>`;return head+sec('Today',`<div class="kgrid">${card('On duty today',onDuty.size,'','data-view="today"')}${can('er')?card('ER board','→','active patients','data-view="er"'):''}${can('beds')?card('Beds','→','ward status','data-view="beds"'):''}${can('ot')?card('Operating theatre','→','today\'s list','data-view="ot"'):''}${card('Supplies','→','request from the store','data-view="stock"')}</div>`)}
 if(isRec()){const A=Object.values(MOD.appt||{}),ch=A.filter(a=>a.status==='checked').length,F=Object.keys(flagged).length;
  return head+`<section class="band"><div class="kgrid">${card('Appointments today',A.length,'','data-view="booking"')}${card('Checked in',ch,'waiting to be called','data-view="booking"')}${card('Needs rescheduling',F,'','data-view="booking"')}${card('On duty today',onDuty.size,work.map(g=>g.list.length+' '+g.code.c).join(' · '),'data-view="today"')}</div></section><section class="band">${flaggedHTML()}</section>`}
 if(isStore()||isMaint())return head+`<section class="band"><div class="kgrid">${isStore()?erpHomeCards(card):''}${card('Inventory','→','','data-view="stock"')}${card('Purchasing','→','','data-view="buy"')}</div></section>`;
 if(isHR()){const J=Object.values(MOD.jobs||{}),P=Object.values(MOD.apps||{});return head+`<section class="band"><div class="kgrid">${erpHomeCards(card)}${card('Open positions',J.filter(j=>j.status==='open').length,'','data-view="jobs"')}${card('New applications',P.filter(a=>a.stage==='submitted').length,'','data-view="jobs"')}${card('Interview',P.filter(a=>a.stage==='interview').length,'','data-view="jobs"')}${card('New applicants',applPending(),'','id="applBtn2"')}</div></section>`}
 if(role==='employee'||(role==='head'&&myStaff&&!isAdmin())){const st=myStaff,m=S.months||{};const days=Array.from({length:7},(_,i)=>addDays(new Date(),i));
  const codeOn=d=>((m[isoD(d).slice(0,7)]||{})[st]||{})[String(d.getDate())]||'';const c0=S.codes.find(c=>c.c===codeOn(days[0]));
  const yr=new Date().getFullYear(),an=leaveTypes()[0],left=an?Math.max(0,an.days-usedDays(st,an.id,yr)):0;
  return head+`<section class="band"><div class="hgrid"><div class="hcard hero"><small>${esc(L('Today'))}</small>${c0?`<div class="hshift"><b class="k-${esc(c0.cat)}">${esc(c0.c)}</b><div><b>${esc(c0.d)}</b><span>${esc(c0.h||'')}</span></div></div>`:`<p style="margin:8px 0 0">${esc(L('Off'))}</p>`}<span class="hint">${onDuty.size} ${esc(L('doctors on duty'))}</span></div>
  <div class="hcard"><h3>${esc(L('Next 7 days'))}</h3><div class="wk7">${days.map(d=>{const c=S.codes.find(x=>x.c===codeOn(d));return `<div><small>${esc(wdn(d.getDay()))} ${d.getDate()}</small><b class="${c?'k-'+esc(c.cat):''}">${c?esc(c.c):'–'}</b></div>`}).join('')}</div><button data-view="roster" class="link">${T('tab_roster')} →</button></div>
  ${an?`<div class="hcard"><h3>${esc(L('My balance'))} ${yr}</h3><p style="margin:6px 0"><b>${left}</b> / ${an.days} · ${esc(an.name)}</p><div class="pbar"><i style="width:${an.days?Math.round(left/an.days*100):0}%"></i></div><div class="row2"><button class="pri" data-view="leave">${esc(L('New leave request'))}</button><button data-view="avail">${esc(L('My availability'))}</button></div></div>`:''}</div></section>`}
 const lvP=Object.values(MOD.leave||{}).filter(l=>l.status==='pending'&&(role==='admin'||!myDept()||l.dept===myDept()));const ap=Object.values(MOD.appt||{}).filter(a=>a.status==='booked').sort((a,b)=>a.time.localeCompare(b.time));
 const nowT=hhmm(new Date().getHours()*60+new Date().getMinutes()).replace(':',''),nx=ap.find(a=>a.time>=nowT);
 const k=[card('On duty today',onDuty.size,work.map(g=>g.list.length+' '+g.code.c).join(' · '),'data-view="today"'),card('Leave waiting',lvP.length,lvP[0]?lvP[0].name:'','data-view="leave"')];
 if(isAdmin()){k.push(card('Schedule changes',propsCount()+Object.values(MOD.avail||{}).filter(a=>a.status==='pending').length,'','data-view="home"'));k.push(card('Change requests',pendingCount(),'','id="reqInbox3"'));k.push(card('New applicants',applPending(),'','id="applBtn2"'))}
 if(isAdmin())k.push(erpHomeCards(card));
 if(S.booking&&(isAdmin()||can('booking')))k.push(card('Appointments today',ap.length,nx?'Next '+nx.time.slice(0,2)+':'+nx.time.slice(2):'','data-view="booking"'));
 const backups=S.staff.filter(s=>!onDuty.has(s.id)&&!onLeave(s.id,td)&&rangesOn(liveAvail(MOD.avail[s.id]),td).length).slice(0,4);
 const att=[...(isAdmin()?Object.values(props).map(p=>`<li><i class="dot w"></i><div><b>${esc(L('Schedule changes'))} · ${esc(p.name)}</b><small>${p.ch.length} day(s)</small></div><button class="link" data-prop="${esc(p.staff)}">Review</button></li>`):[]),...(isAdmin()?Object.entries(MOD.avail||{}).filter(([k,a])=>a.status==='pending').map(([k])=>`<li><i class="dot w"></i><div><b>${esc(L('Availability'))} · ${esc(staffName(k))}</b><small>${esc(L('Waiting for approval'))}</small></div><button class="link" data-avok="${esc(k)}">${esc(L('Approve'))}</button></li>`):[]),...lvP.slice(0,4).map(l=>`<li><i class="dot w"></i><div><b>${esc(leaveName(l.type))} · ${esc(l.name)}</b><small>${esc(fmtDate(l.from))} → ${esc(fmtDate(l.to))}${l.conf?' · ⚠ '+l.conf+' appointments':''}</small></div><button class="link" data-view="leave">Review</button></li>`),
  ...(isAdmin()&&pendingCount()?[`<li><i class="dot w"></i><div><b>${pendingCount()} ${esc(L('Requests')).toLowerCase()}</b><small>Days off, swaps and cover</small></div><button class="link" id="reqInbox4">Review</button></li>`]:[]),
  ...(isAdmin()&&applPending()?[`<li><i class="dot"></i><div><b>${applPending()} ${esc(L('Applicants')).toLowerCase()}</b><small>Waiting for approval</small></div><button class="link" id="applBtn3">Open</button></li>`]:[])];
 return head+`<section class="band"><div class="kgrid">${k.join('')}</div></section>${Object.keys(flagged).length?`<section class="band">${flaggedHTML()}</section>`:''}<section class="band"><div class="hgrid two">
 <div class="hcard"><div class="modh"><h3>${esc(L('Who is on duty'))}</h3><button class="link" data-view="today">${esc(L('Today'))} →</button></div>${work.length?work.map(g=>`<div class="dgrp"><b class="k-${esc(g.code.cat)}">${esc(g.code.c)}</b> <span>${esc(g.code.d)}${g.code.h?' · '+esc(g.code.h):''} · ${g.list.length}</span><p class="hint" style="margin:4px 0 0">${g.list.map(s=>esc(s.name)).join(' · ')}</p></div>`).join(''):`<p class="hint">${esc(L('Nobody is scheduled.'))}</p>`}
 ${backups.length?`<h4 style="margin:14px 0 6px">${esc(L('Backup doctors available'))}</h4><ul class="bkl">${backups.map(s=>`<li><span>${esc(s.name)}<small>${esc(rangesOn(liveAvail(MOD.avail[s.id]),td).map(r=>r.s+'–'+r.e).join(', '))}</small></span>${role==='admin'&&uidOfStaff(s.id)?`<button data-callin="${esc(s.id)}" data-date="${td}">${esc(L('Call in'))}</button>`:''}</li>`).join('')}</ul>`:''}</div>
 <div class="hcard"><h3>${esc(L('Needs your attention'))}</h3>${att.length?`<ul class="att">${att.join('')}</ul>`:`<p class="hint">${esc(L('All caught up.'))}</p>`}</div></div></section>`}
Object.assign(AR,{'Dashboard':'لوحة التحكم','Good morning':'صباح الخير','Good afternoon':'مساء الخير','Good evening':'مساء الخير','On duty today':'في الدوام اليوم','Leave waiting':'إجازات بانتظار الموافقة','Change requests':'طلبات التغيير','New applicants':'متقدمون جدد','Appointments today':'مواعيد اليوم','Needs your attention':'يحتاج انتباهك','All caught up.':'لا يوجد ما يحتاج انتباهك.','Next 7 days':'الأيام السبعة القادمة','More':'المزيد','Brand colour':'لون الهوية','Review':'مراجعة'});
document.addEventListener('click',e=>{const t=e.target.closest('button,#scrim');if(!t)return;
 if(t.id==='menuBtn'||t.id==='menuBtn2'){document.body.classList.toggle('navopen');return}
 if(t.id==='scrim'){document.body.classList.remove('navopen');return}
 if(t.closest&&t.closest('.side'))document.body.classList.remove('navopen');
 if(t.id==='reqNew2'){const b=$('#reqNew');if(b)b.click();else{const x=document.createElement('button');x.id='reqNew';x.hidden=true;document.body.appendChild(x);x.click();x.remove()}return}
 if(t.id==='reqInbox3'||t.id==='reqInbox4'){const x=document.createElement('button');x.id='reqInbox';x.hidden=true;document.body.appendChild(x);x.click();x.remove();return}
 if(t.id==='applBtn2'||t.id==='applBtn3'){applModal();return}},true);

// =================== v16: approvals, front desk, HR, queue, analytics ===================
Object.assign(AR,{'Front desk':'الاستقبال','Schedule changes':'تغييرات الجدول','Waiting for approval':'بانتظار الموافقة','Needs rescheduling':'يحتاج إعادة جدولة','Walk-in':'مراجع بدون موعد','Check in':'تسجيل الحضور','Call':'نداء','Queue screen':'شاشة الانتظار','Now serving':'الرقم الحالي','Analytics':'التحليلات','Receptionist':'موظف استقبال','HR':'الموارد البشرية','Move to':'نقل إلى','Licence verified':'تم التحقق من الرخصة','Verify licence':'التحقق من الرخصة','Utilisation':'نسبة الاستخدام','No-show rate':'نسبة عدم الحضور','Cancellations':'الإلغاءات'});
Object.assign(AR,{'Roles & permissions':'الأدوار والصلاحيات','Based on':'مبني على','Add role':'إضافة دور','New role name':'اسم الدور الجديد','Doctor':'الطبيب','Viewer':'مشاهد','Shift':'المناوبة','Selected month':'الشهر المحدد','Last month':'الشهر الماضي','Last 7 days':'آخر 7 أيام','Last 30 days':'آخر 30 يوماً','This year':'هذه السنة','Choose dates':'اختر التواريخ','Hours scheduled':'الساعات المجدولة'});
const liveAvail=av=>!av?null:av.status==='pending'?(av.pub||null):av;
const isRec=()=>role==='reception',isHR=()=>role==='hr';
const frontDesk=()=>role==='admin'||role==='reception';
const AV_KEYS=['week','over','blocks','book','slot'];
const avPick=a=>{const o={};AV_KEYS.forEach(k=>{if(a&&a[k]!=null)o[k]=a[k]});return o};
async function statInc(h,ym,k){try{await fb.setDoc(fb.doc(fs,HPx(h,'stats'),ym),{[k]:fb.increment(1)},{merge:true})}catch(e){}}

// ----- doctor roster edits go to the manager as a proposal
let myProp=null,myPropUnsub=null,props={},propsUnsub=null;
function watchProps(){if(propsUnsub){propsUnsub();propsUnsub=null}if(myPropUnsub){myPropUnsub();myPropUnsub=null}myProp=null;props={};if(!fb||!authUser)return;
 if(role==='admin')propsUnsub=fb.onSnapshot(fb.query(fb.collection(fs,HP('props')),fb.where('status','==','pending')),q=>{props={};q.forEach(d=>props[d.id]={...d.data(),_id:d.id});if(screen==='app'&&!$('#ov.on'))render()},e=>console.warn('props',e));
 else if(role==='employee'&&myStaff)myPropUnsub=fb.onSnapshot(fb.doc(fs,HP('props'),myStaff),d=>{myProp=d.exists()?d.data():null;meBar()},e=>console.warn('myprop',e))}
async function proposeEdits(){const p='sched/'+myStaff,doc=buildDocs()[p]||{m:{}},o=last[p]?JSON.parse(last[p]):{m:{}};const ch={};
 if(myProp&&myProp.status==='pending')(myProp.ch||[]).forEach(c=>ch[c.k+'|'+c.d]=c);
 for(const k of new Set([...Object.keys(o.m||{}),...Object.keys(doc.m||{})])){const a=(o.m||{})[k]||{},b=(doc.m||{})[k]||{};for(const d of new Set([...Object.keys(a),...Object.keys(b)]))if((a[d]||'')!==(b[d]||''))ch[k+'|'+d]={k,d,o:a[d]||'',n:b[d]||''}}
 const L2=Object.values(ch).filter(c=>c.o!==c.n).sort((x,y)=>(x.k+String(x.d).padStart(2,'0')).localeCompare(y.k+String(y.d).padStart(2,'0')));
 if(!L2.length){fromRemote();return 0}
 await fb.setDoc(fb.doc(fs,HP('props'),myStaff),{staff:myStaff,uid:authUser.uid,name:(S.staff.find(x=>x.id===myStaff)||{}).name||meDoc.name||'',ch:L2,status:'pending',at:Date.now()});
 logAct('request',`Schedule change sent for approval: ${L2.length} day(s)`,L2.map(c=>`${dayLabel(c.k,c.d)}: ${c.o||'empty'} → ${c.n||'empty'}`));fromRemote();return L2.length}
function propsCount(){return Object.keys(props).length}
async function propModal(sid){const pr=props[sid];if(!pr)return;const cur=(k,d)=>(((S.months||{})[k]||{})[sid]||{})[d]||'';
 modal(`<h3>${esc(L('Schedule changes'))} · ${esc(pr.name)}</h3><p class="hint" style="margin-top:-6px">${esc(fmtDT(pr.at))}</p><div class="wrap" style="max-height:none"><table class="apt"><tr><th>${esc(L('Date'))}</th><th>Now</th><th>Proposed</th><th>Patients</th></tr>${pr.ch.map(c=>{const now=cur(c.k,c.d),stale=now!==c.o;return `<tr><td>${esc(dayLabel(c.k,c.d))}</td><td><b>${esc(now||'–')}</b>${stale?' <small class="warnt">changed since</small>':''}</td><td><b>${esc(c.n||'–')}</b></td><td data-pc="${esc(c.k+'-'+String(c.d).padStart(2,'0'))}">…</td></tr>`}).join('')}</table></div>
 <label class="pl">Reason (for rejecting)<textarea id="prNote" rows="2" maxlength="300"></textarea></label><div class="bar"><button id="x">${esc(L('Close'))}</button><button class="danger" id="prNo" data-sid="${esc(sid)}">${esc(L('Reject'))}</button><button class="pri" id="prOk" data-sid="${esc(sid)}">${esc(L('Approve'))}</button></div>`,true);
 try{const q=await fb.getDocs(fb.query(fb.collection(fs,HP('appt')),fb.where('staff','==',sid)));const by={};q.forEach(d=>{const a=d.data();if(a.status==='booked')by[a.date]=(by[a.date]||0)+1});document.querySelectorAll('[data-pc]').forEach(td=>{const n=by[td.dataset.pc]||0;td.innerHTML=n?`<span class="warnt">⚠ ${n}</span>`:'–'})}catch(e){}}
async function propDecide(sid,ok){const pr=props[sid];if(!pr)return;const note=($('#prNote')&&$('#prNote').value.trim())||'';
 try{if(ok){snap();for(const c of pr.ch){S.months[c.k]=S.months[c.k]||{};S.months[c.k][sid]=S.months[c.k][sid]||{};if(c.n)S.months[c.k][sid][c.d]=c.n;else delete S.months[c.k][sid][c.d]}markDirty();if(!(await saveNow(true)))throw new Error('save')}
  await fb.updateDoc(fb.doc(fs,HP('props'),sid),{status:ok?'approved':'rejected',note,by:authUser.uid,decided:Date.now()});
  await sendNotif(pr.uid,ok?`Your schedule changes (${pr.ch.length} day(s)) were approved.`:`Your schedule changes were rejected${note?': '+note:'.'}`);
  logAct(ok?'approve':'reject',`Schedule changes ${ok?'approved':'rejected'}: ${pr.name}`,pr.ch.map(c=>`${dayLabel(c.k,c.d)}: ${c.o||'empty'} → ${c.n||'empty'}`));close();render();toast(ok?'Approved and added to the roster.':'Rejected. The doctor was notified.')}catch(e){toast(e&&e.message==='save'?'Could not save the roster.':fbErr(e))}}

// ----- availability approval
async function availDecide(sid,ok){const av=MOD.avail[sid];if(!av)return;try{if(ok)await fb.setDoc(fb.doc(fs,HP('avail'),sid),{...avPick(av),staff:sid,status:'approved',pub:avPick(av),updated:Date.now(),by:authUser.uid});else await fb.setDoc(fb.doc(fs,HP('avail'),sid),{...(av.pub||{}),staff:sid,status:'approved',pub:av.pub||{},updated:Date.now(),by:authUser.uid});
 const u=uidOfStaff(sid);if(u)await sendNotif(u,ok?'Your availability was approved and is now published.':'Your availability change was not approved.');logAct(ok?'approve':'reject',`Availability ${ok?'approved':'rejected'}: ${staffName(sid)}`);toast('Done.')}catch(e){toast(fbErr(e))}}

// ----- approved leave: block booking + flag appointments
async function leaveBlock(l){try{const ref=fb.doc(fs,HP('avail'),l.staff),d=await fb.getDoc(ref),av=d.exists()?d.data():{staff:l.staff,status:'approved'};const over={...(av.over||{})},pov={...((av.pub||{}).over||{})};
  for(let x=parseD(l.from);x<=parseD(l.to);x=addDays(x,1)){const k=isoD(x);over[k]={off:true,leave:l._id};pov[k]={off:true,leave:l._id}}
  const upd={...av,over};if(av.pub)upd.pub={...av.pub,over:pov};await fb.setDoc(ref,upd)}catch(e){console.warn('leave block',e)}
 let n=0;try{const q=await fb.getDocs(fb.query(fb.collection(fs,HP('appt')),fb.where('staff','==',l.staff)));for(const d of q.docs){const a=d.data();if(a.status==='booked'&&a.date>=l.from&&a.date<=l.to){await fb.updateDoc(d.ref,{flag:'reassign',leave:l._id});n++}}}catch(e){console.warn('flag',e)}
 if(n)toast(`${n} patient appointment(s) were sent to the front desk to reschedule.`);return n}

// ----- FRONT DESK (reception + admin): walk-ins, check-in, queue, reschedule, reassign
let flagged={},flagUnsub=null,queueDoc=null,queueUnsub=null;
function watchDesk(){if(flagUnsub){flagUnsub();flagUnsub=null}if(queueUnsub){queueUnsub();queueUnsub=null}if(!fb||!authUser||!(frontDesk()||(role==='head'&&perm('head','booking'))))return;
 flagUnsub=fb.onSnapshot(fb.query(fb.collection(fs,HP('appt')),fb.where('flag','==','reassign')),q=>{flagged={};q.forEach(d=>flagged[d.id]={...d.data(),_id:d.id});if(screen==='app'&&(view==='booking'||view==='home')&&!$('#ov.on'))render()},e=>console.warn('flag',e));
 queueUnsub=fb.onSnapshot(fb.doc(fs,HP('queue'),isoD(new Date())),d=>{queueDoc=d.exists()?d.data():null;const b=$('#qNow');if(b)b.textContent=queueDoc&&queueDoc.now?'#'+queueDoc.now.token:'–'},e=>{})}
function flaggedHTML(){const F=Object.values(flagged).sort((a,b)=>(a.date+a.time).localeCompare(b.date+b.time));if(!F.length)return '';
 return `<div class="hcard warnbox"><h3>⚠ ${esc(L('Needs rescheduling'))} (${F.length})</h3><p class="hint" style="margin:0 0 8px">The doctor is on approved leave. Move each patient to another doctor or time, or cancel and tell them.</p>${F.map(a=>`<div class="lgr" data-fl="${esc(a._id)}"><div class="lgh"><b>${esc(fmtDate(a.date))} · ${esc(a.time.slice(0,2)+':'+a.time.slice(2))}</b><span>${esc(staffName(a.staff))}</span></div><div class="lgs" data-pinfo="${esc(a._id)}">…</div><div class="row2"><button data-flmove>${esc(L('Move to'))}…</button><button class="danger" data-flcancel>${esc(L('Cancel'))}</button></div></div>`).join('')}</div>`}
async function fillPinfo(){for(const el of document.querySelectorAll('[data-pinfo]')){const id=el.dataset.pinfo;if(!MOD.apptP[id])try{const d=await fb.getDoc(fb.doc(fs,HP('appt'),id,'p','info'));MOD.apptP[id]=d.exists()?d.data():{}}catch(e){MOD.apptP[id]={}}const p=MOD.apptP[id]||{};el.textContent=[p.name,p.phone].filter(Boolean).join(' · ')||'—'}}
function freeDoctorsAt(date,time,except){const m=hm(time.slice(0,2)+':'+time.slice(2));return S.staff.filter(s=>s.id!==except&&!onLeave(s.id,date)).filter(s=>{const av=liveAvail(MOD.avail[s.id]);return rangesOn(av,date).some(r=>hm(r.s)<=m&&m<hm(r.e))})}
async function moveModal(id,src){const a=(src||flagged)[id]||MOD.appt[id];if(!a)return;if(!MOD.availOk){try{const q=await fb.getDocs(fb.collection(fs,HP('avail')));MOD.avail={};q.forEach(d=>MOD.avail[d.id]=d.data());MOD.availOk=1}catch(e){}}
 const docs=freeDoctorsAt(a.date,a.time,a.staff);
 modal(`<h3>${esc(L('Move to'))}…</h3><p>${esc(fmtDate(a.date))} · <b>${esc(a.time.slice(0,2)+':'+a.time.slice(2))}</b> · now with ${esc(staffName(a.staff))}</p>
 <div class="f"><label>${esc(L('Doctor'))}<select id="mvDoc">${docs.length?docs.map(s=>`<option value="${esc(s.id)}">${esc(s.name)}${s.pt?' · Part-time':''}</option>`).join(''):''}${S.staff.filter(s=>s.id!==a.staff&&!docs.includes(s)).map(s=>`<option value="${esc(s.id)}">${esc(s.name)} (not marked available)</option>`).join('')}</select></label>
 <label>${esc(L('Date'))}<input type="date" id="mvDate" value="${esc(a.date)}"></label><label>Time<input type="time" id="mvTime" value="${esc(a.time.slice(0,2)+':'+a.time.slice(2))}"></label></div>
 <div class="bar"><button id="x">${esc(L('Cancel'))}</button><button class="pri" id="mvOk" data-id="${esc(id)}">${esc(L('Move to'))}</button></div>`)}
async function moveAppt(id){const a=flagged[id]||MOD.appt[id];if(!a)return;const staff=$('#mvDoc').value,date=$('#mvDate').value,t=$('#mvTime').value;if(!staff||!date||!t){toast('Choose the doctor, date and time.');return}
 const k=t.replace(':',''),nid=`${staff}_${date}_${k}`,st=parseD(date);st.setHours(+t.slice(0,2),+t.slice(3,5));
 try{const p=await fb.getDoc(fb.doc(fs,HP('appt'),id,'p','info')),pi=p.exists()?p.data():{};
  await fb.runTransaction(fs,async tx=>{const ref=fb.doc(fs,HP('appt'),nid);const ex=await tx.get(ref);if(ex.exists())throw{code:'x-taken'};
   const na={...a};delete na._id;delete na.flag;delete na.leave;Object.assign(na,{staff,date,time:k,startTs:fb.Timestamp.fromDate(st),status:'booked',moved:Date.now()});
   tx.set(ref,na);tx.set(fb.doc(fs,HP('appt'),nid,'p','info'),{...pi,uid:pi.uid||a.uid});tx.delete(fb.doc(fs,HP('appt'),id,'p','info'));tx.delete(fb.doc(fs,HP('appt'),id));
   if(!a.walkin){tx.delete(fb.doc(fs,'patients',a.uid,'my',HID+'__'+id));tx.set(fb.doc(fs,'patients',a.uid,'my',HID+'__'+nid),{hid:HID,id:nid,date,time:k,doctor:staffName(staff),hname:hospName(HID),cancelH:+(S.cancelH!=null?S.cancelH:24),startMs:st.getTime()})}});
  if(!a.walkin)await sendNotif(a.uid,`Your appointment was moved to ${staffName(staff)} on ${fmtDate(date)} at ${t}.`,pi.phone?{wa:waLink(pi.phone,`Your appointment at ${hospName(HID)} was moved to ${staffName(staff)} on ${fmtDate(date)} at ${t}.`)}:{});
  logAct('save',`Moved appointment ${a.date} ${a.time} (${staffName(a.staff)}) to ${staffName(staff)} ${date} ${k}`);close();toast('Moved. The patient was notified.')}
 catch(e){toast(e&&e.code==='x-taken'?'That doctor already has a patient at that time.':fbErr(e))}}
async function cancelFlag(id){const a=flagged[id]||MOD.appt[id];if(!a||!confirmBox('Cancel this appointment and tell the patient?'))return;
 try{const b=fb.writeBatch(fs);b.delete(fb.doc(fs,HP('appt'),id,'p','info'));b.delete(fb.doc(fs,HP('appt'),id));if(!a.walkin)b.delete(fb.doc(fs,'patients',a.uid,'my',HID+'__'+id));await b.commit();statInc(HID,a.date.slice(0,7),'cancel');
  if(!a.walkin)await sendNotif(a.uid,`Your appointment with ${staffName(a.staff)} on ${fmtDate(a.date)} was cancelled because the doctor is away. Please book another time.`);logAct('save',`Cancelled appointment ${a.date} ${a.time} (${staffName(a.staff)})`);toast('Cancelled. The patient was notified.')}catch(e){toast(fbErr(e))}}
function walkinModal(){const now=new Date(),t=hhmm(now.getHours()*60+now.getMinutes());modal(`<h3>${esc(L('Walk-in'))}</h3><div class="f"><label>${esc(L('Name'))}<input id="wiN" maxlength="80"></label><label>${esc(L('Phone'))}<input id="wiP" type="tel" maxlength="20"></label><label>${esc(L('Doctor'))}<select id="wiD">${S.staff.map(s=>`<option value="${esc(s.id)}">${esc(s.name)}</option>`).join('')}</select></label><label>Time<input type="time" id="wiT" value="${t}"></label></div><label class="pl">${esc(L('Notes'))}<input id="wiNote" maxlength="200"></label><div class="bar"><button id="x">${esc(L('Cancel'))}</button><button class="pri" id="wiOk">${esc(L('Check in'))}</button></div>`)}
async function walkinDo(){const name=$('#wiN').value.trim(),phone=$('#wiP').value.trim(),staff=$('#wiD').value,t=$('#wiT').value;if(!name){toast('Enter the patient name.');return}
 const date=isoD(new Date()),k='W'+t.replace(':','')+String(new Date().getSeconds()).padStart(2,'0'),id=`${staff}_${date}_${k}`,st=new Date();
 try{const token=await nextToken();const b=fb.writeBatch(fs);b.set(fb.doc(fs,HP('appt'),id),{staff,date,time:k,uid:authUser.uid,walkin:true,status:'checked',token,startTs:fb.Timestamp.fromDate(st),at:Date.now()});b.set(fb.doc(fs,HP('appt'),id,'p','info'),{uid:authUser.uid,name,phone,note:$('#wiNote').value.trim()});await b.commit();statInc(HID,date.slice(0,7),'walkin');close();toast(`Checked in. Queue number ${token}.`)}catch(e){toast(fbErr(e))}}
async function nextToken(){const ref=fb.doc(fs,HP('queue'),isoD(new Date()));return fb.runTransaction(fs,async tx=>{const d=await tx.get(ref);const n=((d.exists()&&d.data().n)||0)+1;tx.set(ref,{n,date:isoD(new Date())},{merge:true});return n})}
async function checkIn(id){try{const token=await nextToken();await fb.updateDoc(fb.doc(fs,HP('appt'),id),{status:'checked',token,checkedAt:Date.now()});toast('Checked in. Queue number '+token)}catch(e){toast(fbErr(e))}}
async function callNext(id){const a=MOD.appt[id];if(!a||!a.token)return;const ref=fb.doc(fs,HP('queue'),isoD(new Date()));try{await fb.runTransaction(fs,async tx=>{const d=await tx.get(ref);const q=d.exists()?d.data():{};const now={token:a.token,staff:a.staff,doctor:staffName(a.staff),room:(S.staff.find(x=>x.id===a.staff)||{}).room||'',at:Date.now()};tx.set(ref,{...q,now,calls:[now,...(q.calls||[])].slice(0,8)})});await fb.updateDoc(fb.doc(fs,HP('appt'),id),{status:'called',calledAt:Date.now()})}catch(e){toast(fbErr(e))}}
async function rescheduleModal(id){MOD.mv=MOD.appt;moveModal(id,MOD.appt)}

// ----- QUEUE TV SCREEN (?queue=<hospital>)
const QUEUE=(()=>{try{return new URLSearchParams(location.search).get('queue')||''}catch(e){return ''}})();
let qTV=null,qTVname='';
function queuePage(){if(!qTV&&fb&&!queuePage.on){queuePage.on=1;fb.getDoc(fb.doc(fs,'pubHosp',QUEUE)).then(d=>{qTVname=d.exists()?d.data().name:''}).catch(()=>{});fb.onSnapshot(fb.doc(fs,HPx(QUEUE,'queue'),isoD(new Date())),d=>{qTV=d.exists()?d.data():{};$('#root').innerHTML=queuePage()},()=>{})}
 const now=qTV&&qTV.now,calls=(qTV&&qTV.calls||[]).slice(1,7);
 return `<main class="qtv"><div class="qhead"><img src="${logo()}" alt=""><b>${esc(qTVname)}</b><span>${esc(fmtDate(isoD(new Date())))}</span></div>
 <div class="qnow"><small>${esc(L('Now serving'))}</small><div class="qnum">${now?esc(now.token):'–'}</div><div class="qdoc">${now?esc(now.doctor):''}</div></div>
 <div class="qprev">${calls.map(c=>`<div><b>${esc(c.token)}</b><span>${esc(c.doctor)}</span></div>`).join('')}</div></main>`}

// ----- ANALYTICS (managers)
let statsData=null,statsKey='',stP='month',stA='',stB='';
function stRange(){const t=new Date(),T0=isoD(t);if(stP==='custom'&&stA&&stB)return stA<=stB?[stA,stB]:[stB,stA];
 if(stP==='week')return[isoD(addDays(t,-6)),T0];if(stP==='30')return[isoD(addDays(t,-29)),T0];if(stP==='year')return[`${t.getFullYear()}-01-01`,`${t.getFullYear()}-12-31`];
 if(stP==='last'){const a=new Date(t.getFullYear(),t.getMonth()-1,1),b=new Date(t.getFullYear(),t.getMonth(),0);return[isoD(a),isoD(b)]}
 const{y,m,n}=ym();return[`${S.cur}-01`,`${S.cur}-${String(n).padStart(2,'0')}`]}
async function loadStats(){const[a,b]=stRange(),k=HID+'|'+a+'|'+b;if(statsKey===k)return;statsKey=k;statsData=null;
 try{const [ap,lv,st,av]=await Promise.all([fb.getDocs(fb.query(fb.collection(fs,HP('appt')),fb.where('date','>=',a),fb.where('date','<=',b))),fb.getDocs(fb.query(fb.collection(fs,HP('leave')),fb.where('status','==','approved'))),fb.getDocs(fb.collection(fs,HP('stats'))),fb.getDocs(fb.collection(fs,HP('avail')))]);
  const c={};st.forEach(d=>{if(d.id>=a.slice(0,7)&&d.id<=b.slice(0,7))for(const x in d.data())c[x]=(c[x]||0)+(+d.data()[x]||0)});
  statsData={a,b,appt:ap.docs.map(d=>d.data()),leave:lv.docs.map(d=>d.data()),c,avail:Object.fromEntries(av.docs.map(d=>[d.id,d.data()]))}}catch(e){statsData={err:fbErr(e)}}if(view==='stats')modRefresh()}
function statsBar(){const[a,b]=stRange();return `<label class="inl">${esc(L('Show'))}<select id="stP">${[['month','Selected month'],['last','Last month'],['week','Last 7 days'],['30','Last 30 days'],['year','This year'],['custom','Choose dates']].map(([k,l])=>`<option value="${k}" ${stP===k?'selected':''}>${esc(L(l))}</option>`).join('')}</select></label>${stP==='custom'?`<label class="inl">${esc(L('From'))}<input type="date" id="stA" value="${esc(stA||a)}"></label><label class="inl">${esc(L('To'))}<input type="date" id="stB" value="${esc(stB||b)}"></label>`:`<span class="hint">${esc(fmtDate(a))} → ${esc(fmtDate(b))}</span>`}`}
function statsHTML(){const[ra,rb]=stRange();if(!statsData||statsKey!==HID+'|'+ra+'|'+rb){loadStats();return pageWrap('Analytics',statsBar(),`<p class="hint">${L('Loading…')}</p>`)}if(statsData.err)return pageWrap('Analytics',statsBar(),`<p class="amsg bad">${esc(statsData.err)}</p>`);
 const A=statsData.appt,done=A.filter(x=>x.status==='done').length,ns=A.filter(x=>x.status==='noshow').length,cx=+statsData.c.cancel||0,wi=A.filter(x=>x.walkin).length;
 const days=[];for(let x=parseD(ra);x<=parseD(rb);x=addDays(x,1))days.push(isoD(x));
 const per=S.staff.map(s=>{let shifts=0,hrs=0,slots=0;for(const ds of days){const c=S.codes.find(x=>x.c===(((S.months||{})[ds.slice(0,7)]||{})[s.id]||{})[String(+ds.slice(8))]);if(c&&WORK_CATS(c)){shifts++;hrs+=+c.hrs||0}}
  const av=liveAvail(statsData.avail[s.id]);if(av&&av.book){const step=+av.slot||+S.slotMin||20;for(const ds of days)for(const r of rangesOn(av,ds))slots+=Math.max(0,Math.floor((hm(r.e)-hm(r.s))/step))}
  const ap=A.filter(x=>x.staff===s.id&&!x.walkin).length,lvd=statsData.leave.filter(l=>l.staff===s.id).reduce((t,l)=>t+days.filter(d=>d>=l.from&&d<=l.to).length,0);
  return{s,shifts,hrs,ap,ns:A.filter(x=>x.staff===s.id&&x.status==='noshow').length,lvd,util:slots?Math.round(ap/slots*100):null}});
 const tot=A.length,lvTot=per.reduce((t,p)=>t+p.lvd,0),sick=statsData.leave.filter(l=>l.type==='sick'&&l.from<=rb&&l.to>=ra).length,hrsTot=per.reduce((t,p)=>t+p.hrs,0);
 const pct=(a,b)=>b?Math.round(a/b*100)+'%':'–';const card=(l,v,s)=>`<div class="kcardx"><small>${esc(L(l))}</small><b>${v}</b><span>${esc(s||'')}</span></div>`;
 const maxU=Math.max(1,...per.map(p=>p.util||0));
 return pageWrap('Analytics',statsBar()+`<button id="stCsv">${ic('dl')}CSV</button>`,`<div class="kgrid">${card('Appointments',tot,wi?`${wi} walk-ins`:'')}${card('No-show rate',pct(ns,done+ns),`${ns} no-shows`)}${card('Cancellations',cx,pct(cx,tot+cx)+' of bookings')}${card('Leave days',lvTot,sick?`${sick} sick leave requests`:'')}${card('Hours scheduled',hrsTot,days.length+' days')}</div>
 <h3>${esc(L('Doctors'))}</h3><div class="wrap" style="max-height:none"><table class="apt bkt"><tr><th>${esc(L('Doctor'))}</th><th>Shifts</th><th>Hours</th><th>${esc(L('Leave'))}</th><th>${esc(L('Appointments'))}</th><th>${esc(L('No-show'))}</th><th>${esc(L('Utilisation'))}</th></tr>${per.map(p=>`<tr><td>${esc(p.s.name)}${p.s.pt?' <small class="mut">PT</small>':''}</td><td>${p.shifts}</td><td>${p.hrs}</td><td>${p.lvd||''}</td><td>${p.ap}</td><td>${p.ns||''}</td><td>${p.util==null?'<small class="mut">no booking hours</small>':`<div class="ubar"><i style="width:${Math.round((p.util/maxU)*100)}%"></i></div>${p.util}%`}</td></tr>`).join('')}</table></div>
 <p class="hint">Utilisation = booked patients ÷ bookable slots from each doctor's approved availability. Cancellations are counted from v16 onwards.</p>`)}
function statsCsv(){if(!statsData||statsData.err)return;const rows=[...document.querySelectorAll('.modp table tr')].map(tr=>[...tr.children].map(td=>'"'+td.innerText.replace(/"/g,'""')+'"').join(','));saveFile(`analytics-${statsData.a}-to-${statsData.b}.csv`,new Blob(['﻿'+rows.join('\r\n')],{type:'text/csv'}))}
document.addEventListener('change',e=>{const t=e.target;if(t.id==='stP'){stP=t.value;if(stP==='custom'){const[a,b]=stRange();stA=stA||a;stB=stB||b}render()}else if(t.id==='stA'){stA=t.value;render()}else if(t.id==='stB'){stB=t.value;render()}});
document.addEventListener('click',e=>{const t=e.target.closest('button');if(t&&t.id==='stCsv')statsCsv()});

// =================== v20 ERP: HR records, inventory, purchasing ===================
Object.assign(AR,{'Staff records':'سجلات الموظفين','Inventory':'المخزون','Purchasing':'المشتريات','Store officer':'أمين المستودع','Maintenance / biomedical':'الصيانة / الأجهزة الطبية','Low stock':'مخزون منخفض','Expiring soon':'ينتهي قريباً','Request supplies':'طلب مستلزمات','Purchase request':'طلب شراء','Suppliers':'الموردون','Receive':'استلام','Issue':'صرف','Adjust':'تعديل','Item':'الصنف','Quantity':'الكمية','Minimum':'الحد الأدنى','Unit':'الوحدة','Category':'الفئة','Location':'الموقع','Contract':'العقد','Overtime':'ساعات إضافية','Documents':'المستندات','Order':'أمر شراء','Received':'تم الاستلام','Ordered':'تم الطلب'});
const isStore=()=>role==='store'||role==='pharm',isMaint=()=>role==='maint';
const erpBuyer=()=>role==='admin'||isStore()||role==='head'||isMaint();
const ERP={hr:{},items:{},moves:[],sreq:{},pr:{},sup:{},hrSel:'',hrQ:'',stQ:'',stDept:'',stLow:false,prTab:'pending'};
const daysTo=s=>s?Math.round((parseD(s)-today0())/864e5):null;
const EXP_KEYS=[['licExp','SCFHS licence'],['blsExp','BLS'],['aclsExp','ACLS'],['palsExp','PALS'],['idExp','ID / Iqama'],['conEnd','Contract']];
function hrExpiring(days){const out=[];for(const sid in ERP.hr){const r=ERP.hr[sid];for(const[k,l]of EXP_KEYS){const d=daysTo(r[k]);if(d!=null&&d<=days)out.push({sid,k,l,date:r[k],d})}}return out.sort((a,b)=>a.d-b.d)}
const lowItems=()=>Object.values(ERP.items).filter(i=>(+i.qty||0)<=(+i.min||0));
function erpAfter(sub,col){
 if(view==='hr'){if(role==='admin'||role==='hr')sub(col('hrrec'),q=>{ERP.hr={};q.forEach(d=>ERP.hr[d.id]=d.data());ERP.hrOk=1;hrDeptFix()});else if(role==='head'&&can('hr')){ERP.hr={};if(myDept())sub(fb.query(col('hrrec'),fb.where('dept','==',myDept())),q=>{q.forEach(d=>ERP.hr[d.id]=d.data());ERP.hrOk=1});else ERP.hrOk=1;if(myStaff)sub(fb.doc(fs,HP('hrrec'),myStaff),d=>{if(d.exists())ERP.hr[myStaff]=d.data();ERP.hrOk=1})}else if(myStaff)sub(fb.doc(fs,HP('hrrec'),myStaff),d=>{ERP.hr={};if(d.exists())ERP.hr[myStaff]=d.data();ERP.hrOk=1});
  if(!MOD.leaveOk&&(role==='admin'||role==='hr'))sub(fb.query(col('leave'),fb.where('status','==','approved')),q=>{MOD.leave={};q.forEach(d=>MOD.leave[d.id]={...d.data(),_id:d.id})});return true}
 if(view==='stock'){sub(col('items'),q=>{ERP.items={};q.forEach(d=>ERP.items[d.id]={...d.data(),_id:d.id});ERP.itOk=1});
  sub(role==='admin'||isStore()||role==='head'?col('sreq'):fb.query(col('sreq'),fb.where('uid','==',authUser.uid)),q=>{ERP.sreq={};q.forEach(d=>ERP.sreq[d.id]={...d.data(),_id:d.id})});
  if(role==='admin'||isStore())sub(fb.query(col('moves'),fb.orderBy('at','desc'),fb.limit(60)),q=>{ERP.moves=q.docs.map(d=>d.data())});return true}
 if(view==='buy'){sub(col('pr'),q=>{ERP.pr={};q.forEach(d=>ERP.pr[d.id]={...d.data(),_id:d.id})});sub(col('suppliers'),q=>{ERP.sup={};q.forEach(d=>ERP.sup[d.id]={...d.data(),_id:d.id})});sub(col('items'),q=>{ERP.items={};q.forEach(d=>ERP.items[d.id]={...d.data(),_id:d.id})});return true}
 if(view==='home'&&(role==='admin'||role==='hr'||isStore())){if(role==='admin'||role==='hr')sub(col('hrrec'),q=>{ERP.hr={};q.forEach(d=>ERP.hr[d.id]=d.data())});if(role==='admin'||isStore()){sub(col('items'),q=>{ERP.items={};q.forEach(d=>ERP.items[d.id]={...d.data(),_id:d.id})});sub(col('pr'),q=>{ERP.pr={};q.forEach(d=>ERP.pr[d.id]={...d.data(),_id:d.id})});sub(fb.query(col('sreq'),fb.where('status','==','pending')),q=>{ERP.sreq={};q.forEach(d=>ERP.sreq[d.id]={...d.data(),_id:d.id})})}}
 return false}
function erpHomeCards(card){const c=[];if(role==='admin'||role==='hr'){const ex=hrExpiring(60);c.push(card('Expiring soon',ex.length,ex[0]?`${staffName(ex[0].sid)} · ${ex[0].l}`:'licences, courses, contracts','data-view="hr"'))}
 if(role==='admin'||isStore()){const lo=lowItems();c.push(card('Low stock',lo.length,lo[0]?lo[0].name:'','data-view="stock"'));const pr=Object.values(ERP.pr);c.push(card('Purchase requests',pr.filter(p=>p.status==(isStore()?'approved':'pending')).length,isStore()?'approved, to order':'waiting for approval','data-view="buy"'));if(isStore())c.push(card('Request supplies',Object.values(ERP.sreq).filter(s=>s.status==='pending').length,'from departments','data-view="stock"'))}
 return c.join('')}

