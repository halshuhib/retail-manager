'use strict';
const C = window.RetailCore, $ = s => document.querySelector(s);
const OWNER_EMAIL = 'halshuhiyb@gmail.com';
const DB_KEY = 'retail_manager_db_v1', SES_KEY = 'retail_manager_session_v1';
const COLS = ['branches','warehouses','products','stockMoves','customers','suppliers','invoices','purchases','expenses','incomes','serviceOrders','warranties','offers','documents','employees','attendance','leaves','shifts','messages','audit','payrollApprovals'];
let db = load(), session = loadSession(), view = 'home', tab = 'dashboard', cart = [], appliedCoupon = null;
let posCustomerId = '', posMobileInput = '', posCustomerNameInput = '', posLoyaltyState = {status:'idle'};
function normalizeCustomerRecords(){ let changed=false; (db.customers||[]).forEach(c=>{ const key=C.customerMobileKey(c.mobileKey||c.mobile); if(key&&(c.mobile!==key||c.mobileKey!==key)){c.mobile=key;c.mobileKey=key;changed=true;} }); (db.invoices||[]).forEach(i=>{ if(i.customerId&&!i.customerMobileKey){ const c=(db.customers||[]).find(x=>x.id===i.customerId&&x.tenantId===i.tenantId); if(c&&c.mobileKey){i.customerMobile=c.mobileKey;i.customerMobileKey=c.mobileKey;changed=true;} } }); if(changed) save(); }
normalizeCustomerRecords(); normalizeSubscriptionOwners(); normalizeSession();
function normalizeSubscriptionOwners(){ let changed=false; (db.tenants||[]).forEach(t=>{ let owner=(db.users||[]).find(u=>u.id===t.subscriptionOwnerUserId&&u.tenantId===t.id)||(db.users||[]).find(u=>u.tenantId===t.id&&u.role==='store_owner'&&u.subscriptionOwner)||(db.users||[]).find(u=>u.tenantId===t.id&&u.role==='store_owner'); if(owner){ if(t.subscriptionOwnerUserId!==owner.id){t.subscriptionOwnerUserId=owner.id;changed=true;} if(owner.subscriptionOwner!==true){owner.subscriptionOwner=true;changed=true;} } }); if(changed) save(); }
function normalizeSession(){ if(session&&session.userId&&!session.kind){ const u=db.users.find(x=>x.id===session.userId); session=u?{kind:'system',tenantId:u.tenantId,subscriptionUserId:(db.tenants.find(t=>t.id===u.tenantId)||{}).subscriptionOwnerUserId||'',userId:u.id,subscriptionLocked:true}:null; } if(session&&(session.kind==='system'||session.kind==='systemGate')) session.subscriptionLocked=true; if(session) localStorage.setItem(SES_KEY,JSON.stringify(session)); else localStorage.removeItem(SES_KEY); }
function saveSession(){ if(session) localStorage.setItem(SES_KEY,JSON.stringify(session)); else localStorage.removeItem(SES_KEY); }
function loadSession(){ try{ return JSON.parse(localStorage.getItem(SES_KEY) || 'null'); }catch(e){ localStorage.removeItem(SES_KEY); return null; } }
function blankDb(){ const d={users:[],tenants:[],coupons:[],ownerHash:null}; COLS.forEach(c=>d[c]=[]); return d; }
function load(){ try{ const d=JSON.parse(localStorage.getItem(DB_KEY)); if(d&&d.users) return Object.assign(blankDb(),d);}catch(e){} return blankDb(); }
function save(){ localStorage.setItem(DB_KEY, JSON.stringify(db)); }
function esc(s){ return String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])); }
function money(n){ return (Number(n)||0).toLocaleString('ar-SA',{minimumFractionDigits:2,maximumFractionDigits:2})+' ر.س'; }
function toast(m){ const t=$('#toast'); t.textContent=m; t.style.display='block'; setTimeout(()=>t.style.display='none',4200); }
async function hash(text){ const b=await crypto.subtle.digest('SHA-256',new TextEncoder().encode('retail::'+text)); return [...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,'0')).join(''); }
function me(){ return session&&session.kind==='system'&&session.userId?db.users.find(u=>u.id===session.userId&&u.tenantId===session.tenantId&&C.canSystemLogin(u,session.tenantId)):null; }
function subscriptionUser(){ return session&&['subscription','system','systemGate'].includes(session.kind)?db.users.find(u=>u.id===session.subscriptionUserId&&u.tenantId===session.tenantId):null; }
function tenantContext(){ const u=subscriptionUser(); const t=session?db.tenants.find(x=>x.id===session.tenantId):null; return u&&t&&C.canSubscriptionLogin(u,t)?t:null; }
function subscriptionUnlocked(){ return !!(session&&session.kind==='subscription'&&!session.subscriptionLocked&&tenantContext()); }
function subscriptionTenant(){ return subscriptionUnlocked()?tenantContext():null; }
function myTenant(){ return tenantContext(); }
function isOwner(){ return !!(session&&session.owner); }
function rows(col){ const t=myTenant(); return t?C.tenantRows(db[col],t.id):[]; }
function audit(action){ const t=myTenant(),u=me(); if(t) db.audit.push({id:C.uid('a'),tenantId:t.id,action,by:u?.username||'',role:u?.role||'',roleName:u?C.roleName(u.role):'',branch:u?.branch||'',at:new Date().toISOString()}); }
function can(permission){ const u=me(); return !!u&&C.can(u.role,permission); }
function requirePermission(permission){ if(can(permission)) return false; toast('ليست لديك صلاحية لهذا الإجراء بدورك الحالي ('+(me()?C.roleName(me().role):'غير مسجل')+')'); return true; }
function confirmDlg(title,body,onYes){ const d=$('#dlg'); d.innerHTML=`<h3>${esc(title)}</h3><p>${esc(body)}</p><div style="display:flex;gap:10px"><button id="dy">تأكيد</button><button class="ghost" id="dn">إلغاء</button></div>`; d.showModal(); $('#dn').onclick=()=>d.close(); $('#dy').onclick=()=>{d.close();onYes();}; }
function setTheme(t){ document.body.dataset.theme=t; localStorage.setItem('retail_theme',t); }
setTheme(localStorage.getItem('retail_theme')||'beige');
function themeBtn(){ return `<select aria-label="الثيم" onchange="setTheme(this.value)" style="width:auto;margin:0;padding:8px">${[['beige','بيج تركوازي'],['mint','أخضر نعناعي'],['sky','سماوي'],['sand','رملي']].map(([v,n])=>`<option value="${v}" ${document.body.dataset.theme===v?'selected':''}>${n}</option>`).join('')}</select>`; }
function nav(){ const u=me(), su=subscriptionUser(), t=subscriptionTenant(), ctx=tenantContext();
  $('#topnav').innerHTML = isOwner()
    ? `<span class="badge good">مالك المنصة</span>${themeBtn()}<button class="ghost" onclick="go('owner')">لوحة المالك</button><button onclick="logout()">خروج</button>`
    : u ? `<span class="badge good">دخول النظام · ${esc(u.username)} · ${C.roleName(u.role)}</span>${themeBtn()}<button class="ghost" onclick="go('app')">نظام المتجر</button><button class="ghost" onclick="switchSystemUser()">تبديل المختص</button><button class="ghost" onclick="go('subscriptionUnlock')">حساب الاشتراك 🔒</button><button onclick="logout()">خروج كامل</button>`
    : session&&session.kind==='systemGate'&&ctx ? `<span class="badge good">دخول النظام · ${esc(ctx.shop)}</span>${themeBtn()}<button class="ghost" onclick="go('systemLogin')">دخول النظام</button><button class="ghost" onclick="go('subscriptionUnlock')">حساب الاشتراك 🔒</button><button onclick="logout()">خروج كامل</button>`
    : t ? `<span class="badge good">دخول الاشتراك · ${esc(su.username)}</span>${themeBtn()}<button class="ghost" onclick="go('subscription')">حساب الاشتراك</button><button onclick="go('systemLogin')">دخول النظام</button><button class="ghost" onclick="logout()">خروج الاشتراك</button>`
    : `${themeBtn()}<button class="ghost" onclick="go('home')">الرئيسية</button><button class="ghost" onclick="go('plans')">الباقات والاشتراك</button><button class="ghost" onclick="go('login')">دخول الاشتراك</button><button class="ghost" onclick="enterDemo()">المتجر التجريبي</button><button onclick="go('register')">ابدأ مجانًا</button>`;
}
function go(v){ view=v; render(); window.scrollTo(0,0); }
function clearWorkState(){ cart=[];posCustomerId='';posMobileInput='';posCustomerNameInput='';posLoyaltyState={status:'idle'}; }
function logout(){ confirmDlg('تسجيل خروج كامل','سيُغلق حساب الاشتراك ودخول النظام معًا. متابعة؟',()=>{session=null;saveSession();clearWorkState();go('home');}); }
function switchSystemUser(){ if(!tenantContext()||!me()) return go('login'); confirmDlg('تبديل المختص','سيُغلق دخول المختص الحالي فقط، ويبقى حساب الاشتراك مقفلًا ليدخل مختص آخر بحسابه دون كلمة مرور مالك المتجر. متابعة؟',()=>{session={kind:'systemGate',tenantId:session.tenantId,subscriptionUserId:session.subscriptionUserId,subscriptionLocked:true};saveSession();clearWorkState();go('systemLogin');}); }
function render(){ try{ if(session&&session.kind==='system'&&!me()){ session=tenantContext()?{kind:'systemGate',tenantId:session.tenantId,subscriptionUserId:session.subscriptionUserId,subscriptionLocked:true}:null; saveSession(); view=session?'systemLogin':'home'; } if(session&&['subscription','system','systemGate'].includes(session.kind)&&!tenantContext()){ session=null; saveSession(); view='home'; } nav(); ({home:viewHome,plans:viewPlans,register:viewRegister,login:viewLogin,subscription:viewSubscription,subscriptionUnlock:viewSubscriptionUnlock,systemLogin:viewSystemLogin,owner:viewOwner,app:viewApp}[view]||viewHome)(); }catch(e){ console.error(e); view='home'; try{nav();}catch(_){} $('#app').innerHTML=`<section class="hero"><h1>محلك كاملًا في مكان واحد</h1><p>حدث خطأ في بيانات محلية قديمة، لكن يمكنك البدء الآن بأمان.</p><div class="notice">لن تُحذف بياناتك تلقائيًا. جرّب الصفحة الرئيسية أو المتجر التجريبي، وإن استمر الخطأ استخدم إعادة الضبط الآمنة للجلسة فقط.</div><p><button onclick="view='home';render()">الصفحة الرئيسية</button> <button class="ghost" onclick="enterDemo()">دخول المتجر التجريبي</button> <button class="ghost" onclick="go('register')">الاشتراك</button> <button class="warn" onclick="localStorage.removeItem('${SES_KEY}');session=null;view='home';render()">إعادة ضبط الجلسة</button></p></section>`; } }

/* ---------- الصفحة الرئيسية والخدمات المجانية ---------- */
function viewHome(){ $('#app').innerHTML=`
<section class="hero"><h1>محلك كاملًا في مكان واحد</h1>
<p>فروع ومستودعات ونقطة بيع ومخزون وصيانة وتركيبات وضمان وولاء وعروض وعمال ورواتب وسجلات وتقارير — بالعربية وببساطة، دون خبرة تقنية.</p>
<p><span class="badge good">تجربة مجانية 14 يومًا كاملة</span></p><p><button onclick="go('register')">ابدأ مجانًا</button> <button class="ghost" onclick="enterDemo()">جرّب متجرًا جاهزًا بالمنتجات</button> <button class="ghost" onclick="go('plans')">شاهد الباقات</button></p>
<div class="notice"><b>حساب تجريبي جاهز للاختبار فقط:</b> منتجات ومخزون وعملاء ولاء وكاشير ووردية ومبيعات ومرتجع وصيانة ورواتب ومالية. بياناته موسومة ومعزولة ولا تختلط بمتجر حقيقي. الدخول بضغطة واحدة إلى حساب اشتراك المالك التجريبي، ثم من «دخول النظام» جرّب حسابات الأدوار بنفس كلمة المرور <b>Demo1234</b>: كبير المحاسبين <b>chief@retail-manager.test</b>، المحاسب <b>accountant@retail-manager.test</b>، الكاشير <b>cashier@retail-manager.test</b>، الفني <b>technician@retail-manager.test</b>.</div>
<div class="notice">نسخة تجريبية تعمل محليًا في متصفحك الآن بصفر تكلفة، وبمعمارية قابلة للنقل لاحقًا لقاعدة بيانات مدفوعة بعد الاشتراكات. سعر البيع شامل الضريبة وتُستخرج منه عند وجود رقم ضريبي صحيح، والفاتورة الضريبية المبسطة بشكلها ومحتواها وQR TLV، والضريبة إجبارية للمسجل ولا تُستخدم لغير المسجل؛ وليس هذا اعتمادًا أو ربطًا رسميًا مع هيئة الزكاة والضريبة والجمارك بعد، ولا بيع أو قبض قبل إعلان فتح الدفع.</div></section>
<div class="grid">${[['🧾 نقطة بيع وورديات','بيع نقدي وشبكة وآجل ومرتجع وإقفال كاشير'],['📦 مخزون ومستودعات','باركود وتحويل وجرد وتنبيه نفاد'],['🔧 صيانة وضمان','أوامر عمل وفنيون وقطع وتركيبات'],['🎁 ولاء وعروض','نقاط وكوبونات وخصومات'],['👥 عمال ورواتب','حضور وإجازات ومسير رواتب'],['📊 تقارير','ربح ومبيعات وتصدير Excel وطباعة']].map(([t,d])=>`<div class="card"><h3>${t}</h3><p>${d}</p></div>`).join('')}</div>
<h2>خدمات مجانية دون حساب</h2>
<div class="grid">
<div class="card"><h3>حاسبة هامش الربح</h3><label>سعر البيع شامل الضريبة</label><input id="fp" type="number" min="0"><label>التكلفة</label><input id="fc" type="number" min="0"><button onclick="freeMargin()">احسب</button><p id="fr"></p></div>
<div class="card"><h3>حاسبة استخراج الضريبة</h3><label>سعر البيع شامل الضريبة</label><input id="tp" type="number" min="0" placeholder="مثال: 199"><label>النسبة %</label><input id="tr" type="number" value="15" min="0"><button onclick="freeTax()">استخرج الضريبة</button><p id="tfr"></p></div>
<div class="card"><h3>قالب منتجات Excel جاهز</h3><p>ملف XLSX حقيقي منسق عربي RTL: 20 منتجًا مثالًا، تعليمات وملخص، وحسابات مقفلة ومخفية المعادلات.</p><button onclick="downloadTemplate()">تنزيل قالب Excel</button></div>
<div class="card"><h3>فحص جاهزية محلك</h3>${['سجل تجاري سارٍ','تراخيص البلدية والدفاع المدني','قائمة منتجات وباركود','جرد افتتاحي','ملفات عمال ورواتب'].map((x,i)=>`<label style="display:block"><input type="checkbox" style="width:auto" onchange="readiness()"> ${x}</label>`).join('')}<p id="rfr"></p></div>
</div>`; }
function freeMargin(){ const m=C.margin($('#fp').value,$('#fc').value,15); $('#fr').innerHTML=`الخاضع للضريبة: <b>${money(m.net)}</b> · الضريبة المستخرجة: <b>${money(m.tax)}</b><br>الربح بعد استخراج الضريبة: <b>${money(m.profit)}</b> · الهامش: <b>${m.pct}%</b>`; }
function freeTax(){ const p=Number($('#tp').value)||0,r=Number($('#tr').value)||0,net=r?p/(1+r/100):p,tax=p-net; $('#tfr').innerHTML=`يدفع العميل: <b>${money(p)}</b> · الخاضع للضريبة: <b>${money(net)}</b> · الضريبة المستخرجة: <b>${money(tax)}</b>`; }
function readiness(){ const n=document.querySelectorAll('#app input[type=checkbox]:checked').length; $('#rfr').textContent=`جاهز في ${n} من 5 بنود`+(n===5?' — ممتاز، ابدأ مجانًا':''); }
function download(name,text,type){ const a=document.createElement('a'); a.href=URL.createObjectURL(new Blob(['\ufeff'+text],{type:type||'text/csv;charset=utf-8'})); a.download=name; a.click(); setTimeout(()=>URL.revokeObjectURL(a.href),1000); }
function downloadTemplate(){ const b64=window.RETAIL_PRODUCTS_TEMPLATE_XLSX_B64; if(!b64) return toast('تعذر تجهيز قالب Excel، حدّث الصفحة ثم حاول');
  const bin=atob(b64), bytes=new Uint8Array(bin.length); for(let i=0;i<bin.length;i++) bytes[i]=bin.charCodeAt(i);
  const a=document.createElement('a'); a.href=URL.createObjectURL(new Blob([bytes],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'}));
  a.download='قالب-منتجات-متجري-20-منتج.xlsx'; a.click(); setTimeout(()=>URL.revokeObjectURL(a.href),1000); toast('نُزّل قالب Excel المنسق'); }

/* ---------- الباقات والاشتراك ---------- */
function planCards(action){ return `<div class="grid">${C.PLANS.map(p=>`<div class="card"><h3>${p.name}</h3><div class="price">${p.price?money(p.price):'مجانًا'}</div><p>${p.price?'سنويًا · ':''}${p.desc}</p><p>فروع حتى ${p.branches} · مستخدمون ${p.users} · منتجات ${p.products.toLocaleString('ar-SA')}</p><button onclick="${action}('${p.id}')">${p.price?'اشترك':'ابدأ مجانًا'}</button></div>`).join('')}</div>`; }
function viewPlans(){ $('#app').innerHTML=`<h1>الباقات والاشتراك</h1><p>اشتراك مجاني تجريبي 14 يومًا كاملة الخدمات عند أول تسجيل، ثم رقِّ باقتك أو تُغلق الخدمات المدفوعة مع بقاء بياناتك والاطلاع والتصدير الأساسي دون حذف. الباقات المدفوعة تُسجل طلبًا بانتظار اعتماد مالك المنصة، ولا دفع الآن قبل إعلان فتح الدفع.</p>${planCards('pickPlan')}`; }
let pickedPlan='free';
function pickPlan(id){ pickedPlan=id; go('register'); }
function pwField(id,label){ return `<label>${label}</label><div class="pw"><input id="${id}" type="password" autocomplete="new-password"><button type="button" aria-label="إظهار كلمة المرور" onclick="const i=document.getElementById('${id}');i.type=i.type==='password'?'text':'password'">👁</button></div>`; }
function viewRegister(){ $('#app').innerHTML=`<h1>إنشاء حساب اشتراك مالك المتجر</h1><div class="notice">هذا دخول اشتراك واحد لمالك المتجر لإدارة الباقة والترقية والتجديد والدعم وبيانات المنشأة. بعد إنشائه تنتقل لصفحة دخول النظام المستقلة، ويدخل كل مختص بحسابه وصلاحياته.</div>
<div class="card"><div class="form-grid">
<div><label>اسم المستخدم *</label><input id="r_user" autocomplete="off"></div>
<div><label>رقم الجوال *</label><input id="r_mobile" placeholder="05xxxxxxxx" autocomplete="off"></div>
<div><label>البريد الإلكتروني *</label><input id="r_email" type="email" autocomplete="off"></div>
<div><label>اسم المحل / المنشأة *</label><input id="r_shop"></div>
<div><label>الاسم القانوني للمنشأة (للفاتورة)</label><input id="r_legal" autocomplete="off"></div>
<div><label>عنوان المنشأة (للفاتورة)</label><input id="r_address" autocomplete="off"></div>
<div><label>رقم السجل التجاري (10 أرقام)</label><input id="r_cr" inputmode="numeric" autocomplete="off"></div>
<div><label>الرقم الضريبي إن كنت مسجلًا (15 رقمًا يبدأ وينتهي بـ3)</label><input id="r_vat" inputmode="numeric" autocomplete="off" placeholder="اتركه فارغًا إن لم تكن مسجلًا"></div>
<div><label>الباقة</label><select id="r_plan" onchange="pickedPlan=this.value;updCoupon()">${C.PLANS.map(p=>`<option value="${p.id}" ${p.id===pickedPlan?'selected':''}>${p.name} — ${p.price?money(p.price)+' سنويًا':'مجانية'}</option>`).join('')}</select></div>
<div><label>كود الخصم (اختياري)</label><input id="r_coupon" autocomplete="off" placeholder="بلا خصم"></div>
</div>${pwField('r_pass','كلمة المرور * (8 أحرف على الأقل وفيها حرف ورقم)')}
<p><button class="ghost" onclick="applyCouponUI()">تطبيق الكود</button> <span id="coupon_msg" class="badge">بلا خصم</span></p>
<label style="display:block"><input type="checkbox" id="r_promo" style="width:auto"> أوافق على الرسائل الترويجية (اختياري)</label>
<label style="display:block"><input type="checkbox" id="r_privacy" style="width:auto"> أوافق على سياسة الخصوصية وأقل بيانات لازمة *</label>
<p><button onclick="doRegister(this)">إنشاء حساب الاشتراك</button></p>
<p>مالك المنصة لا يشترك ببريده؛ إن أراد الاستخدام اشترك ببريد منفصل وكود خصم ينشئه.</p></div>`; }
function updCoupon(){ appliedCoupon=null; const m=$('#coupon_msg'); if(m){m.textContent='بلا خصم';m.className='badge';} }
async function findCoupon(code){ if(!code) return null; const h=await hash('coupon:'+code.trim().toUpperCase()); return db.coupons.find(c=>c.hash===h&&!c.archived)||null; }
async function applyCouponUI(){ const code=$('#r_coupon').value.trim(); const m=$('#coupon_msg');
  if(!code){ appliedCoupon=null; m.textContent='بلا خصم'; return; }
  const c=await findCoupon(code);
  if(!c){ appliedCoupon=null; m.textContent='الكود غير صحيح، بلا خصم'; m.className='badge bad'; return; }
  appliedCoupon=c; const p=C.plan(pickedPlan), r=C.applyCoupon(p.price,c);
  m.textContent=`خصم ${c.percent}% — يصبح ${money(r.final)}`; m.className='badge good'; }
async function doRegister(btn){ btn.disabled=true; btn.textContent='جارٍ الإنشاء…';
  const username=$('#r_user').value.trim(), mobile=$('#r_mobile').value.trim(), email=$('#r_email').value.trim().toLowerCase(), shop=$('#r_shop').value.trim(), pass=$('#r_pass').value, legalName=$('#r_legal').value.trim(), address=$('#r_address').value.trim(), commercialRegister=C.normalizeDigits($('#r_cr').value), vatNumber=C.normalizeDigits($('#r_vat').value);
  const fail=m=>{toast(m);btn.disabled=false;btn.textContent='إنشاء حساب الاشتراك';};
  if(!username||!shop) return fail('أدخل اسم المستخدم واسم المحل');
  if(!C.validMobile(mobile)) return fail('رقم الجوال غير صحيح، مثال 05xxxxxxxx');
  if(!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return fail('البريد الإلكتروني غير صحيح');
  if(email===OWNER_EMAIL) return fail('هذا بريد مالك المنصة؛ اشترك ببريد منفصل وكود خصم');
  if(email===C.DEMO.email) return fail('هذا حساب تجريبي جاهز؛ ادخل من زر المتجر التجريبي');
  if(!C.validPassword(pass)) return fail('كلمة المرور 8 أحرف على الأقل وفيها حرف ورقم');
  if(commercialRegister&&!C.validCrNumber(commercialRegister)) return fail('رقم السجل التجاري يجب أن يكون 10 أرقام، أو اتركه فارغًا');
  if(vatNumber&&!C.validVatNumber(vatNumber)) return fail('الرقم الضريبي غير صحيح؛ يجب أن يكون 15 رقمًا يبدأ وينتهي بـ3، أو اتركه فارغًا إن لم تكن مسجلًا فلن تُستخدم الضريبة');
  if(!$('#r_privacy').checked) return fail('وافق على سياسة الخصوصية أولًا');
  if(db.users.some(u=>u.email===email)) return fail('هذا البريد مسجل؛ سجّل الدخول');
  const p=C.plan(pickedPlan), price=C.applyCoupon(p.price,appliedCoupon);
  const freeByCoupon=p.price>0&&price.final===0; const tenant={id:C.uid('t'),subscriptionOwnerUserId:'',shop,plan:p.id,status:(!p.price||price.final===0)?'active':'pending',paid:freeByCoupon,trialEndsAt:freeByCoupon?null:new Date(Date.now()+14*864e5).toISOString(),endsAt:p.days?new Date(Date.now()+p.days*864e5).toISOString().slice(0,10):null,createdAt:new Date().toISOString(),promo:$('#r_promo').checked,legalName:legalName||shop,address,commercialRegister,vatNumber,taxRate:C.effectiveTaxRate({vatNumber}),loyaltyRate:1};
  const branchId=C.uid('b'), employeeId=C.uid('emp'); const user={id:C.uid('u'),tenantId:tenant.id,employeeId,username,mobile:C.normalizeSaudiMobile(mobile),email,passHash:await hash(pass),role:'store_owner',branchId,branch:'الفرع الرئيسي',archived:false,subscriptionOwner:true}; tenant.subscriptionOwnerUserId=user.id;
  db.tenants.push(tenant); db.users.push(user);
  db.branches.push({id:branchId,tenantId:tenant.id,name:'الفرع الرئيسي',city:'',address,commercialRegister,archived:false});
  db.employees.push({id:employeeId,tenantId:tenant.id,name:username,job:'مالك المتجر / المدير',role:'store_owner',branchId,branch:'الفرع الرئيسي',mobile:user.mobile,email,salary:0,allowances:0,archived:false});
  db.warehouses.push({id:C.uid('w'),tenantId:tenant.id,name:'المستودع الرئيسي',branch:'الفرع الرئيسي',archived:false});
  save(); session={kind:'subscription',tenantId:tenant.id,subscriptionUserId:user.id}; saveSession(); go('subscription');
  toast(freeByCoupon?'أهلًا '+username+'، اشتراكك مجاني بالكود ومفعّل':'أهلًا '+username+'، بدأت تجربتك المجانية 14 يومًا كاملة'); }
function viewLogin(){ $('#app').innerHTML=`<h1>دخول اشتراك مالك المتجر</h1><div class="card" style="max-width:560px">
<div class="notice"><b>المرحلة الأولى:</b> دخول واحد لمالك المتجر إلى حساب الاشتراك لإدارة الباقة والترقية والتجديد والدعم وبيانات المنشأة. الموظفون لا يدخلون من هنا؛ بعد دخول المالك توجد صفحة «دخول النظام» المستقلة ليدخل كل مختص بحسابه حسب اختصاصه.</div>
<label>بريد مالك المتجر</label><input id="l_email" type="email" autocomplete="off">${pwField('l_pass','كلمة مرور حساب الاشتراك')}
<p><button onclick="doLogin(this)">دخول حساب الاشتراك</button> <button class="ghost" onclick="go('register')">اشتراك جديد</button> <button class="ghost" onclick="enterDemo()">المتجر التجريبي</button></p>
<p><span class="badge soon">للاختبار فقط</span> حساب اشتراك المالك التجريبي demo@retail-manager.test · Demo1234</p>
<p style="color:var(--muted)">دخول مالك المنصة ببريده الرسمي يقوده للوحة المالك فقط، لا لحساب اشتراك متجر ولا لنظام مشترك. ${db.ownerHash?'':'أول دخول لمالك المنصة على هذا الجهاز يضبط كلمة مروره.'}</p></div>`; }
async function doLogin(btn){ btn.disabled=true; btn.textContent='جارٍ الدخول…';
  const email=$('#l_email').value.trim().toLowerCase(), pass=$('#l_pass').value, fail=m=>{toast(m);btn.disabled=false;btn.textContent='دخول حساب الاشتراك';};
  if(email===OWNER_EMAIL){ const h=await hash('owner:'+pass);
    if(!db.ownerHash){ if(!C.validPassword(pass)) return fail('اضبط كلمة مرور مالك المنصة 8 أحرف على الأقل وفيها حرف ورقم'); db.ownerHash=h; save(); toast('ضُبطت كلمة مرور مالك المنصة على هذا الجهاز'); }
    else if(db.ownerHash!==h) return fail('بيانات الدخول غير صحيحة');
    session={kind:'platform',owner:true}; saveSession(); return go('owner'); }
  const u=db.users.find(x=>x.email===email);
  if(!u||u.passHash!==await hash(pass)) return fail('بيانات الدخول غير صحيحة');
  const t=db.tenants.find(x=>x.id===u.tenantId);
  if(!C.canSubscriptionLogin(u,t)) return fail('هذا حساب موظف داخل النظام، وليس حساب اشتراك مالك المتجر. اطلب من مالك المتجر فتح حساب الاشتراك أولًا، ثم ادخل من صفحة دخول النظام بحسابك واختصاصك.');
  session={kind:'subscription',tenantId:t.id,subscriptionUserId:u.id}; saveSession(); go('subscription'); toast('مرحبًا '+u.username+' — دخلت حساب اشتراك '+t.shop); }
function viewSystemLogin(){ const t=tenantContext(), su=subscriptionUser(); if(!t) return go('login'); const locked=!subscriptionUnlocked();
  $('#app').innerHTML=`<h1>دخول نظام المتجر</h1><div class="card" style="max-width:620px">
<div class="notice"><b>المرحلة الثانية:</b> متجر <b>${esc(t.shop)}</b>. ${locked?'حساب الاشتراك مقفل الآن، ولا يُفتح إلا بكلمة مرور مالك المتجر.':'حساب الاشتراك مفتوح باسم مالك المتجر '+esc(su.username)+'، وسيُقفل تلقائيًا فور دخول أي مختص إلى النظام.'} الآن يدخل كل مختص بحسابه الخاص حسب اختصاصه: مالك/مدير، كبير محاسبين، محاسب، كاشير، أو فني. صلاحيات التشغيل اليومي والفرع والوردية وسجل التدقيق ترتبط بحساب المختص، لا بدخول الاشتراك.</div>
<label>بريد حساب المختص</label><input id="s_email" type="email" autocomplete="off">${pwField('s_pass','كلمة مرور حساب المختص')}
<p><button onclick="doSystemLogin(this)">دخول النظام</button> ${locked?'<button class="ghost" onclick="go(\'subscriptionUnlock\')">حساب الاشتراك 🔒</button>':'<button class="ghost" onclick="go(\'subscription\')">رجوع لحساب الاشتراك</button>'}</p>
${t.demo?`<p><span class="badge soon">تجريبي فقط</span> كلمة المرور Demo1234 — المالك demo@retail-manager.test · كبير المحاسبين chief@retail-manager.test · المحاسب accountant@retail-manager.test · الكاشير cashier@retail-manager.test · الفني technician@retail-manager.test</p>`:''}
</div>`; }
async function doSystemLogin(btn){ const t=tenantContext(); if(!t) return go('login'); btn.disabled=true; btn.textContent='جارٍ الدخول…';
  const email=$('#s_email').value.trim().toLowerCase(), pass=$('#s_pass').value, fail=m=>{toast(m);btn.disabled=false;btn.textContent='دخول النظام';};
  const u=db.users.find(x=>x.email===email);
  if(!u||u.passHash!==await hash(pass)) return fail('بيانات دخول النظام غير صحيحة');
  if(u.tenantId!==t.id) return fail('هذا الحساب لا يتبع هذا المتجر؛ لا يمكن دخول نظام متجر آخر من هنا');
  if(u.archived) return fail('هذا الحساب مؤرشف وموقوف عن دخول النظام؛ راجع مالك المتجر');
  if(!C.canSystemLogin(u,t.id)) return fail('لا صلاحية لهذا الحساب لدخول نظام المتجر');
  session={kind:'system',tenantId:t.id,subscriptionUserId:session.subscriptionUserId,userId:u.id,subscriptionLocked:true}; saveSession(); clearWorkState(); tab='dashboard'; go('app'); toast('مرحبًا '+u.username+' — '+C.roleName(u.role)+' · '+(u.branch||'كل الفروع')+' · حساب الاشتراك مقفل'); }
function viewSubscriptionUnlock(){ const t=tenantContext(); if(!t) return go('login'); if(subscriptionUnlocked()) return go('subscription');
  $('#app').innerHTML=`<h1>حساب الاشتراك مقفل 🔒</h1><div class="card" style="max-width:560px">
<div class="notice">بيانات المنشأة والرقم الضريبي والباقة والترقية والتجديد والدعم لا تُفتح من داخل نظام المتجر. أدخل <b>كلمة مرور مالك المتجر</b> لفتح حساب اشتراك <b>${esc(t.shop)}</b>؛ فتحه سيغلق دخول المختص الحالي.</div>
${pwField('unlock_pass','كلمة مرور مالك المتجر')}
<p><button onclick="doSubscriptionUnlock(this)">فتح حساب الاشتراك</button> ${me()?'<button class="ghost" onclick="go(\'app\')">رجوع لنظام المتجر</button>':'<button class="ghost" onclick="go(\'systemLogin\')">رجوع لدخول النظام</button>'}</p></div>`; }
async function doSubscriptionUnlock(btn){ const t=tenantContext(), owner=subscriptionUser(); if(!t||!owner) return go('login'); btn.disabled=true; btn.textContent='جارٍ التحقق…';
  const pass=$('#unlock_pass').value, fail=m=>{toast(m);btn.disabled=false;btn.textContent='فتح حساب الاشتراك';};
  if(owner.passHash!==await hash(pass)) return fail('كلمة مرور مالك المتجر غير صحيحة؛ بقي حساب الاشتراك مقفلًا');
  if(me()){ audit('فتح حساب الاشتراك بكلمة مرور مالك المتجر'); save(); }
  session={kind:'subscription',tenantId:t.id,subscriptionUserId:owner.id,subscriptionLocked:false}; saveSession(); clearWorkState(); go('subscription'); toast('فُتح حساب الاشتراك لمالك المتجر'); }
function viewSubscription(){ const t=subscriptionTenant(), su=subscriptionUser(); if(!t) return go(tenantContext()?'subscriptionUnlock':'login');
  $('#app').innerHTML=`<h1>حساب اشتراك ${esc(t.shop)}</h1>
<p><span class="badge good">مالك المتجر: ${esc(su.username)}</span> <span class="badge">${esc(su.mobile)}</span> <span class="badge">${esc(su.email)}</span> <span class="badge">${C.plan(t.plan).name}</span> ${t.status==='pending'?'<span class="badge soon">طلب مدفوع بانتظار اعتماد مالك المنصة</span>':''}</p>
<div class="notice"><b>هذا حساب الاشتراك فقط:</b> الباقة والترقية والتجديد والدعم وبيانات المنشأة. لا يمنح وحده صلاحيات التشغيل اليومي. للعمل داخل المتجر انتقل لصفحة دخول النظام وادخل بحساب المختص واختصاصه؛ عند دخوله يُقفل حساب الاشتراك تلقائيًا ولا يُفتح إلا بكلمة مرور مالك المتجر.</div>
<p><button onclick="go('systemLogin')">دخول نظام المتجر</button> <button class="ghost" onclick="logout()">خروج الاشتراك</button></p>
${t.demo?`<div class="notice"><b>حساب اشتراك تجريبي للاختبار فقط.</b> اضغط «دخول نظام المتجر» ثم ادخل كمالك أو كبير محاسبين أو محاسب أو كاشير أو فني بكلمة المرور Demo1234. <button class="warn" onclick="resetDemo()">إعادة ضبط المتجر التجريبي</button></div>`:''}
${trialBanner()}${expiryNotice()}
<h2>بيانات المنشأة</h2><div id="entitybody"></div>
<h2>الباقة والترقية والتجديد</h2><div id="tabbody"></div>
<h2>الدعم والبريد الداخلي</h2><div id="supportbody"></div>`;
  $('#entitybody').innerHTML=entitySettingsHtml(); tabUpgrade(); const upgradeHtml=$('#tabbody').innerHTML; tabSupport(); const supportHtml=$('#tabbody').innerHTML; $('#tabbody').innerHTML=upgradeHtml; $('#supportbody').innerHTML=supportHtml; }

/* ---------- المتجر التجريبي المعزول ---------- */
async function seedDemo(){
  const seed=C.buildDemoData(new Date().toISOString());
  db.tenants=db.tenants.filter(t=>t.id!==C.DEMO.tenantId);
  db.users=db.users.filter(u=>u.tenantId!==C.DEMO.tenantId&&!String(u.email||'').endsWith('@retail-manager.test'));
  COLS.forEach(col=>{ db[col]=(db[col]||[]).filter(r=>r.tenantId!==C.DEMO.tenantId); db[col].push(...(seed[col]||[])); });
  for(const u of seed.users) u.passHash=await hash(C.DEMO.password);
  db.tenants.push(seed.tenant); db.users.push(...seed.users); save();
}
async function enterDemo(){ await seedDemo(); session={kind:'subscription',tenantId:C.DEMO.tenantId,subscriptionUserId:C.DEMO.userId}; saveSession(); clearWorkState(); go('subscription'); toast('دخلت حساب اشتراك المتجر التجريبي — بعدها ادخل النظام بحساب المختص'); }
function resetDemo(){ confirmDlg('إعادة ضبط المتجر التجريبي','تُستبدل بيانات المتجر التجريبي فقط بنسخة نظيفة، ولا تتأثر أي بيانات حقيقية. متابعة؟',async()=>{ await enterDemo(); toast('أُعيد ضبط المتجر التجريبي'); }); }

/* ---------- لوحة مالك المنصة ---------- */
function viewOwner(){ if(!isOwner()) return go('login');
  const active=db.tenants.filter(t=>t.status==='active').length, pending=db.tenants.filter(t=>t.status==='pending');
  const revenue=db.tenants.filter(t=>t.paid).reduce((s,t)=>s+(t.paidAmount||0),0);
  const msgs=db.messages.filter(m=>!m.archived);
  $('#app').innerHTML=`<h1>لوحة مالك المنصة</h1><p>تدير المنصة فقط، ولا ترى بيانات مساحات المشتركين المالية. لاستخدام النظام اشترك ببريد منفصل وكود خصم تنشئه هنا.</p>
<div class="grid"><div class="card"><h3>المشتركون</h3><div class="kpi">${db.tenants.length}</div></div>
<div class="card"><h3>مفعّلون</h3><div class="kpi">${active}</div></div>
<div class="card"><h3>بانتظار الاعتماد</h3><div class="kpi">${pending.length}</div></div>
<div class="card"><h3>إيرادات معتمدة</h3><div class="kpi">${money(revenue)}</div></div></div>
<div class="card"><h3>إنشاء كود خصم</h3><div class="form-grid"><div><label>الكود</label><input id="c_code" autocomplete="off" placeholder="8 أحرف على الأقل"></div>
<div><label>نسبة الخصم %</label><input id="c_pct" type="number" value="100" min="1" max="100"></div></div>
<button onclick="createCoupon()">إنشاء الكود</button> <span class="badge">يُحفظ بصمته فقط لا نصه</span>
${db.coupons.filter(c=>!c.archived).length?`<p>أكواد نشطة: ${db.coupons.filter(c=>!c.archived).map(c=>`<span class="badge">${c.percent}%</span>`).join(' ')}</p>`:'<p>لا أكواد بعد</p>'}</div>
<h2>المشتركون</h2>${db.tenants.length?`<div class="table-wrap"><table><tr><th>المحل</th><th>المستخدم</th><th>الجوال</th><th>البريد</th><th>الباقة</th><th>الحالة</th><th>إجراء</th></tr>
${db.tenants.map(t=>{const u=db.users.find(x=>x.tenantId===t.id)||{};return `<tr><td>${esc(t.shop)} ${t.demo?'<span class="badge soon">تجريبي</span>':''}</td><td>${esc(u.username||'--')}</td><td>${esc(u.mobile||'--')}</td><td>${esc(u.email||'--')}</td><td>${C.plan(t.plan).name}</td><td>${t.status==='active'?'<span class="badge good">مفعّل</span>':t.status==='pending'?'<span class="badge soon">بانتظار الاعتماد</span>':'<span class="badge bad">مؤرشف</span>'}</td>
<td>${t.status==='pending'?`<button onclick="approveTenant('${t.id}')">اعتماد وتفعيل</button>`:''} ${t.status!=='archived'?`<button class="ghost" onclick="archiveTenant('${t.id}')">أرشفة</button>`:`<button class="ghost" onclick="restoreTenant('${t.id}')">استعادة</button>`}</td></tr>`;}).join('')}</table></div>`:'<div class="empty">لا مشتركين بعد على هذا الجهاز</div>'}
<h2>البريد الداخلي والدعم</h2>${msgs.length?msgs.map(m=>`<div class="card"><b>${esc(m.fromName)}</b> · ${esc(m.subject)}<p>${esc(m.body)}</p>${m.reply?`<p><span class="badge good">ردك:</span> ${esc(m.reply)}</p>`:`<input id="rep_${m.id}" placeholder="اكتب الرد داخل النظام"><button onclick="replyMsg('${m.id}')">إرسال الرد</button>`} <button class="ghost" onclick="archiveMsg('${m.id}')">أرشفة</button></div>`).join(''):'<div class="empty">لا رسائل دعم بعد</div>'}
<div class="card"><h3>تواصل جماعي</h3><p>يصل للموافقين على الترويج فقط (${db.tenants.filter(t=>t.promo).length} مشترك).</p><input id="bc" placeholder="نص الرسالة"><button onclick="broadcast()">إرسال داخل النظام</button></div>`; }
async function createCoupon(){ const code=$('#c_code').value.trim().toUpperCase(), pct=Math.min(100,Math.max(1,Number($('#c_pct').value)||0));
  if(code.length<8) return toast('الكود 8 أحرف على الأقل');
  db.coupons.push({id:C.uid('cp'),hash:await hash('coupon:'+code),percent:pct,archived:false,createdAt:new Date().toISOString()}); save(); toast('أُنشئ كود خصم '+pct+'% — احفظه عندك، لا يظهر نصه هنا'); viewOwner(); }
function approveTenant(id){ const t=db.tenants.find(x=>x.id===id); confirmDlg('اعتماد اشتراك '+t.shop,'يُفعَّل الاشتراك ويُسجل مبلغه إيرادًا معتمدًا؟',()=>{t.status='active';t.paid=true;t.trialEndsAt=null;t.paidAmount=C.plan(t.plan).price;save();toast('فُعّل اشتراك '+t.shop);viewOwner();}); }
function archiveTenant(id){ const t=db.tenants.find(x=>x.id===id); confirmDlg('أرشفة '+t.shop,'تُؤرشف المنشأة دون حذف بياناتها؟',()=>{t.status='archived';save();viewOwner();}); }
function restoreTenant(id){ const t=db.tenants.find(x=>x.id===id); t.status='active'; save(); viewOwner(); }
function replyMsg(id){ const m=db.messages.find(x=>x.id===id), v=$('#rep_'+id).value.trim(); if(!v) return toast('اكتب الرد أولًا'); m.reply=v; m.read=false; save(); toast('أُرسل الرد داخل النظام'); viewOwner(); }
function archiveMsg(id){ db.messages.find(x=>x.id===id).archived=true; save(); viewOwner(); }
function broadcast(){ const v=$('#bc').value.trim(); if(!v) return toast('اكتب الرسالة أولًا');
  db.tenants.filter(t=>t.promo&&t.status!=='archived').forEach(t=>db.messages.push({id:C.uid('m'),tenantId:t.id,fromName:'مالك المنصة',subject:'إعلان',body:v,reply:'',archived:false,at:new Date().toISOString()}));
  save(); toast('أُرسلت للموافقين على الترويج فقط'); viewOwner(); }

/* ---------- مساحة المحل: هيكل وتبويبات ---------- */
const TABS=[['dashboard','لوحة المحل'],['pos','نقطة البيع'],['products','المنتجات والمخزون'],['branches','الفروع والمستودعات'],['people','العملاء والموردون'],['purchases','المشتريات'],['finance','المصروفات والإيرادات'],['service','الصيانة والضمان'],['loyalty','الولاء والعروض'],['documents','السجلات الحكومية'],['hr','العمال والرواتب'],['reports','التقارير']];
function expiryNotice(){ const t=myTenant(); if(!t||t.trialEndsAt) return ''; if(!t.endsAt) return `<div class="notice">باقتك <b>${C.plan(t.plan).name}</b> مفعّلة.</div>`;
  const s=C.expiryStatus(t.endsAt);
  return `<div class="notice">باقتك <b>${C.plan(t.plan).name}</b> — ${s.label} (${t.endsAt}). ${s.days<=30?'<button onclick="go(\'subscriptionUnlock\')">ترقية / تجديد من حساب الاشتراك 🔒</button>':''}</div>`; }
function trialInfo(){ return C.trialStatus(myTenant()); }
function servicesClosed(){ const t=myTenant(); return !!t && trialInfo().expired && !t.paid; }
function guardWrite(permission){ if(permission&&requirePermission(permission)) return true; if(servicesClosed()){ toast('انتهت التجربة المجانية وأُغلقت الخدمات المدفوعة؛ بياناتك محفوظة ويمكنك الاطلاع والتصدير أو ترقية الباقة'); go('subscriptionUnlock'); return true; } return false; }
function trialBanner(){ const s=trialInfo(); if(s.key==='none') return '';
  if(s.expired) return `<div class="notice">انتهت تجربتك المجانية (14 يومًا) وأُغلقت الخدمات المدفوعة. بياناتك محفوظة دون حذف، ويمكنك الاطلاع والتصدير الأساسي. <button onclick="go('subscriptionUnlock')">ترقية الباقة من حساب الاشتراك 🔒</button></div>`;
  return `<div class="notice">تجربتك المجانية كاملة الخدمات: متبقٍ <b>${s.days} يوم</b>. بعدها يمكنك ترقية الباقة أو تُغلق الخدمات المدفوعة مع بقاء بياناتك والاطلاع والتصدير الأساسي.</div>`; }
function viewApp(){ const u=me(),t=myTenant(); if(!t) return go('login'); if(!u) return go('systemLogin');
  $('#app').innerHTML=`<h1>${esc(t.shop)}</h1><p><span class="badge good">${esc(u.username)}</span> <span class="badge">${esc(u.mobile)}</span> <span class="badge">${esc(u.email)}</span> <span class="badge">${C.roleName(u.role)}</span> <span class="badge">${esc(u.branch||'كل الفروع')}</span> <span class="badge">${C.plan(t.plan).name}</span> ${t.status==='pending'?'<span class="badge soon">طلب مدفوع بانتظار اعتماد المالك</span>':''}</p>
${t.demo?`<div class="notice"><b>وضع تجريبي للاختبار فقط</b> — كل البيانات موسومة ومعزولة عن أي متجر حقيقي. جرّب البيع والولاء والإرجاع والكاشير والحسابات، ثم أعد الضبط لترجع البيانات كما كانت. <button class="warn" onclick="resetDemo()">إعادة ضبط المتجر التجريبي</button></div>`:''}${trialBanner()}${expiryNotice()}
<div class="tabs no-print">${TABS.filter(([k])=>C.tabsForRole(u.role).includes(k)).map(([k,n])=>`<button class="${tab===k?'on':''}" onclick="tab='${k}';render()">${n}</button>`).join('')}</div>
<div id="tabbody"></div>`;
  const allowed=C.tabsForRole(u.role); if(!allowed.includes(tab)) tab=allowed[0]||'dashboard';
  ({dashboard:tabDashboard,pos:tabPos,products:()=>crudTab('products'),branches:tabBranches,people:tabPeople,purchases:()=>crudTab('purchases'),finance:tabFinance,service:tabService,loyalty:tabLoyalty,documents:()=>crudTab('documents'),hr:tabHr,reports:tabReports,}[tab]||tabDashboard)(); }
function active(col){ return rows(col).filter(r=>!r.archived); }
function tabDashboard(){ const inv=active('invoices').filter(i=>i.status!=='returned'), sales=inv.reduce((s,i)=>s+i.total,0), profit=inv.reduce((s,i)=>s+i.profit,0);
  const exp=active('expenses').reduce((s,e)=>s+(Number(e.amount)||0),0), inc=active('incomes').reduce((s,e)=>s+(Number(e.amount)||0),0);
  const low=active('products').filter(p=>C.stockOf(rows('stockMoves'),p.id)<=(Number(p.minStock)||0));
  const docs=active('documents').map(d=>({d,s:C.expiryStatus(d.expiry)})).filter(x=>x.s.days!==null&&x.s.days<=30);
  $('#tabbody').innerHTML=`${myTenant().demo&&me().role==='store_owner'?`<div class="card"><h3>حسابات المتجر التجريبي لكل دور</h3><p>لتبديل الدور اضغط «تبديل المختص» في الأعلى ثم ادخل من صفحة دخول النظام بأي بريد وكلمة المرور <b>Demo1234</b>، وحساب الاشتراك يبقى مقفلًا أثناء دخول النظام:</p>
  <div class="table-wrap"><table><tr><th>الدور</th><th>بريد الدخول التجريبي</th><th>يستطيع</th><th>لا يستطيع</th></tr>
  <tr><td>مالك المتجر / المدير</td><td>demo@retail-manager.test</td><td>كل شيء والحسابات والإعدادات</td><td>--</td></tr>
  <tr><td>كبير المحاسبين</td><td>chief@retail-manager.test</td><td>المالية والمشتريات والتقارير واعتماد الرواتب</td><td>نقطة البيع والإعدادات والترقية</td></tr>
  <tr><td>محاسب</td><td>accountant@retail-manager.test</td><td>قيود المالية والمشتريات والتقارير</td><td>الرواتب والإعدادات ونقطة البيع</td></tr>
  <tr><td>كاشير</td><td>cashier@retail-manager.test</td><td>البيع والولاء بالجوال وورديته بفرعه</td><td>الحسابات والرواتب والإعدادات والتقارير</td></tr>
  <tr><td>فني صيانة</td><td>technician@retail-manager.test</td><td>الصيانة والتركيب والضمان</td><td>المالية والرواتب والإعدادات</td></tr></table></div></div>`:''}<div class="grid">
${[['مبيعات شاملة الضريبة',money(sales)],['ربح المبيعات بعد استخراج الضريبة',money(profit)],['مصروفات',money(exp)],['إيرادات أخرى',money(inc)],['منتجات',active('products').length],['فواتير',inv.length],['أوامر صيانة مفتوحة',active('serviceOrders').filter(o=>o.status!=='done').length],['عملاء',active('customers').length]].map(([n,v])=>`<div class="card"><h3>${n}</h3><div class="kpi">${v}</div></div>`).join('')}</div>
${low.length?`<div class="notice">⚠ تنبيه نفاد: ${low.map(p=>esc(p.name)+' ('+C.stockOf(rows('stockMoves'),p.id)+')').join('، ')}</div>`:''}
${docs.length?`<div class="notice">⚠ وثائق قاربت الانتهاء: ${docs.map(x=>esc(x.d.name)+' — '+x.s.label).join('، ')}</div>`:''}
${myTenant().demo?`<div class="card"><h3>جولة اختبار سريعة</h3><p>1) نقطة البيع: اسأل العميل عن جواله وابحث بـ0500000011 لأبو فهد، أو جرّب رقمًا جديدًا ووافق/ارفض الانضمام، ثم بِع واستبدل النقاط. 2) أعد فاتورة من قائمة الفواتير لاختبار الإرجاع والمخزون. 3) أغلق الوردية المفتوحة بالنقد المعدود. 4) راجع العملاء والموردين والصيانة والرواتب والتقارير والمالية.</p><button onclick="tab='pos';render()">ابدأ اختبار البيع</button> <button class="ghost" onclick="tab='reports';render()">التقارير والمالية</button></div>`:''}<div class="card"><h3>ابدأ من هنا</h3><p>أضف منتجاتك من «المنتجات والمخزون»، ثم افتح وردية وبِع من «نقطة البيع». كل قيمة هنا من بياناتك الحقيقية فقط.</p>
<button onclick="tab='products';render()">إضافة منتج</button> <button class="ghost" onclick="tab='pos';render()">نقطة البيع</button></div>`; }

/* ---------- CRUD عام ---------- */
const SCHEMAS={
 products:{title:'المنتجات والمخزون',fields:[['name','اسم المنتج *'],['barcode','الباركود'],['category','الفئة'],['price','سعر البيع شامل الضريبة','number'],['cost','التكلفة','number'],['minStock','حد تنبيه النفاد','number'],['warrantyMonths','ضمان بالأشهر','number']],cols:['name','barcode','category','price','cost']},
 branches:{title:'الفروع',fields:[['name','اسم الفرع *'],['city','المدينة'],['phone','جوال الفرع'],['address','عنوان الفرع للفاتورة'],['commercialRegister','رقم السجل التجاري للفرع (10 أرقام)']],cols:['name','city','phone','address','commercialRegister']},
 warehouses:{title:'المستودعات',fields:[['name','اسم المستودع *'],['branch','الفرع']],cols:['name','branch']},
 customers:{title:'العملاء — الجوال هو المفتاح الأساسي',fields:[['mobile','رقم الجوال * (المفتاح الأساسي)'],['name','اسم العميل (اختياري)'],['creditLimit','حد الائتمان','number'],['vatNumber','الرقم الضريبي للعميل إن وجد'],['address','عنوان العميل']],cols:['mobile','name','creditLimit','points','vatNumber']},
 suppliers:{title:'الموردون',fields:[['name','اسم المورد *'],['mobile','الجوال'],['terms','آجل السداد']],cols:['name','mobile','terms']},
 purchases:{title:'المشتريات',fields:[['supplier','المورد *'],['product','المنتج'],['qty','الكمية','number'],['amount','المبلغ','number'],['due','تاريخ الاستحقاق','date'],['status','الحالة','select:غير مسددة,مسددة جزئيًا,مسددة']],cols:['supplier','product','qty','amount','due','status']},
 expenses:{title:'المصروفات',fields:[['name','البند *'],['amount','المبلغ','number'],['date','التاريخ','date'],['category','الفئة']],cols:['name','amount','date','category']},
 incomes:{title:'الإيرادات الأخرى',fields:[['name','البند *'],['amount','المبلغ','number'],['date','التاريخ','date']],cols:['name','amount','date']},
 serviceOrders:{title:'أوامر الصيانة والتركيب',fields:[['customer','العميل *'],['device','الجهاز / العمل'],['type','النوع','select:صيانة,تركيب,ضمان'],['technician','الفني'],['parts','قطع الغيار'],['labor','أجور','number'],['partsCost','تكلفة القطع','number'],['status','الحالة','select:جديد,قيد العمل,بانتظار قطعة,منجز,مسلّم'],['due','موعد التسليم','date']],cols:['customer','device','type','technician','status','due']},
 warranties:{title:'الضمانات',fields:[['customer','العميل *'],['product','المنتج'],['serial','الرقم التسلسلي'],['starts','يبدأ','date'],['ends','ينتهي','date'],['provider','ضمان محل / وكيل']],cols:['customer','product','serial','ends','provider']},
 offers:{title:'العروض والكوبونات',fields:[['name','اسم العرض *'],['code','الكود'],['percent','خصم %','number'],['ends','ينتهي','date']],cols:['name','code','percent','ends']},
 documents:{title:'السجلات والوثائق الحكومية',fields:[['name','الوثيقة *'],['number','الرقم'],['issuer','الجهة'],['expiry','تاريخ الانتهاء','date']],cols:['name','number','issuer','expiry']},
 employees:{title:'العمال',fields:[['name','اسم العامل *'],['job','الوظيفة'],['role','الدور داخل المتجر','select:store_owner=مالك المتجر / المدير,chief_accountant=كبير المحاسبين,accountant=محاسب,cashier=كاشير,technician=فني صيانة'],['branch','الفرع'],['email','بريد حساب الدخول','email'],['mobile','الجوال'],['salary','الراتب الأساسي','number'],['allowances','البدلات','number'],['docExpiry','انتهاء الإقامة/الرخصة','date']],cols:['name','job','role','branch','email','salary','allowances','docExpiry']},
 attendance:{title:'الحضور',fields:[['employeeName','العامل *'],['date','التاريخ','date'],['status','الحالة','select:present,absent,late']],cols:['employeeName','date','status']},
 leaves:{title:'الإجازات',fields:[['employeeName','العامل *'],['from','من','date'],['to','إلى','date'],['type','النوع','select:سنوية,مرضية,اضطرارية']],cols:['employeeName','from','to','type']}
};
const COL_LABEL={name:'الاسم',barcode:'الباركود',category:'الفئة',price:'سعر البيع شامل الضريبة',cost:'التكلفة',city:'المدينة',phone:'الجوال',branch:'الفرع',mobile:'الجوال',creditLimit:'حد الائتمان',points:'نقاط الولاء',terms:'الآجل',supplier:'المورد',product:'المنتج',qty:'الكمية',amount:'المبلغ',due:'الاستحقاق',status:'الحالة',date:'التاريخ',customer:'العميل',device:'الجهاز',type:'النوع',technician:'الفني',serial:'التسلسلي',ends:'ينتهي',provider:'الضمان',code:'الكود',percent:'خصم %',number:'الرقم',issuer:'الجهة',expiry:'الانتهاء',job:'الوظيفة',salary:'الراتب',allowances:'البدلات',docExpiry:'انتهاء الوثيقة',employeeName:'العامل',from:'من',to:'إلى',address:'العنوان',commercialRegister:'السجل التجاري',vatNumber:'الرقم الضريبي'};
function fieldHtml(col,f){ const [k,label,type]=f;
  if(type&&type.startsWith('select:')) return `<div><label>${label}</label><select id="f_${col}_${k}">${type.slice(7).split(',').map(o=>`<option>${o}</option>`).join('')}</select></div>`;
  return `<div><label>${label}</label><input id="f_${col}_${k}" type="${type||'text'}"></div>`; }
function crudBlock(col){ const s=SCHEMAS[col], list=active(col), arch=rows(col).filter(r=>r.archived), canManage=can(C.collectionPermission(col,'manage'));
  return `${canManage?`<div class="card"><h3>إضافة — ${s.title}</h3><div class="form-grid">${s.fields.map(f=>fieldHtml(col,f)).join('')}</div>
<button onclick="addRow('${col}')">حفظ</button></div>`:`<div class="notice">دورك الحالي للاطلاع فقط في ${s.title}، ولا يمكنك الإضافة أو الأرشفة.</div>`}
<h3>${s.title} (${list.length})</h3>
${list.length?`<div class="table-wrap"><table><tr>${s.cols.map(c=>`<th>${COL_LABEL[c]||c}</th>`).join('')}${col==='products'?'<th>المخزون</th>':''}${col==='documents'?'<th>الحالة</th>':''}<th>إجراء</th></tr>
${list.map(r=>`<tr>${s.cols.map(c=>`<td>${esc(r[c]??'--')}</td>`).join('')}${col==='products'?`<td>${C.stockOf(rows('stockMoves'),r.id)} ${C.stockOf(rows('stockMoves'),r.id)<=(Number(r.minStock)||0)?'<span class="badge bad">نفاد</span>':''}</td>`:''}${col==='documents'?`<td><span class="badge ${C.expiryStatus(r.expiry).key==='expired'?'bad':C.expiryStatus(r.expiry).key==='soon'?'soon':'good'}">${C.expiryStatus(r.expiry).label}</span></td>`:''}
<td>${canManage?`<button class="ghost" onclick="archiveRow('${col}','${r.id}')">أرشفة</button>`:'--'}</td></tr>`).join('')}</table></div>`:'<div class="empty">لا بيانات بعد — أضف أول سجل من النموذج أعلاه</div>'}
${arch.length&&canManage?`<p>مؤرشف (${arch.length}): ${arch.map(r=>`<button class="ghost" onclick="restoreRow('${col}','${r.id}')">استعادة ${esc(r.name||r.customer||r.employeeName||'سجل')}</button>`).join(' ')}</p>`:''}`; }
function crudTab(col){ $('#tabbody').innerHTML=crudBlock(col)+(col==='products'?importTools()+stockTools():''); }
function importTools(){ return `<div class="card"><h3>استيراد منتجات من قالب Excel</h3>
<p>نزّل قالب Excel المنسق من الصفحة الرئيسية، عدّل الخلايا الصفراء، ثم ارفعه هنا بصيغة XLSX. الحد الأقصى 512 كيلوبايت للتجربة، والباركود المكرر والصفوف الخاطئة تُتخطى مع تقرير برقم الصف، والكمية الافتتاحية تدخل المستودع الرئيسي.</p>
<p><button class="ghost" onclick="downloadTemplate()">تنزيل قالب Excel</button></p>
<input type="file" accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,.csv,text/csv" onchange="importProducts(this)"></div>`; }
async function unzipXlsx(buffer){
  const bytes=new Uint8Array(buffer), view=new DataView(buffer);
  let eocd=-1;
  for(let i=bytes.length-22;i>=Math.max(0,bytes.length-65557);i--){ if(view.getUint32(i,true)===0x06054b50){ eocd=i; break; } }
  if(eocd<0) throw new Error('ليس ملف XLSX صالحًا');
  const count=view.getUint16(eocd+10,true); let pos=view.getUint32(eocd+16,true); const entries=new Map();
  const decoder=new TextDecoder('utf-8');
  for(let n=0;n<count;n++){
    if(view.getUint32(pos,true)!==0x02014b50) break;
    const method=view.getUint16(pos+10,true), compSize=view.getUint32(pos+20,true);
    const nameLen=view.getUint16(pos+28,true), extraLen=view.getUint16(pos+30,true), commentLen=view.getUint16(pos+32,true);
    const localPos=view.getUint32(pos+42,true);
    const name=decoder.decode(bytes.slice(pos+46,pos+46+nameLen));
    const localNameLen=view.getUint16(localPos+26,true), localExtraLen=view.getUint16(localPos+28,true);
    const dataStart=localPos+30+localNameLen+localExtraLen;
    entries.set(name,{method,data:bytes.slice(dataStart,dataStart+compSize)});
    pos+=46+nameLen+extraLen+commentLen;
  }
  async function text(name){
    const e=entries.get(name); if(!e) return '';
    if(e.method===0) return decoder.decode(e.data);
    if(e.method!==8||typeof DecompressionStream==='undefined') throw new Error('تعذر فك ضغط ملف Excel في هذا المتصفح');
    const stream=new Blob([e.data]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
    return await new Response(stream).text();
  }
  return {entries,text};
}
function xmlDoc(text){ return new DOMParser().parseFromString(text,'application/xml'); }
function colIndex(ref){ let n=0; for(const ch of String(ref).replace(/\d/g,'')) n=n*26+(ch.charCodeAt(0)-64); return n-1; }
async function parseXlsxProducts(buffer){
  const zip=await unzipXlsx(buffer);
  const shared=[];
  if(zip.entries.has('xl/sharedStrings.xml')){
    const doc=xmlDoc(await zip.text('xl/sharedStrings.xml'));
    doc.querySelectorAll('si').forEach(si=>shared.push([...si.querySelectorAll('t')].map(t=>t.textContent).join('')));
  }
  const wb=xmlDoc(await zip.text('xl/workbook.xml'));
  const rels=xmlDoc(await zip.text('xl/_rels/workbook.xml.rels'));
  const relMap={}; rels.querySelectorAll('Relationship').forEach(r=>relMap[r.getAttribute('Id')]=r.getAttribute('Target'));
  const sheets=[...wb.querySelectorAll('sheet')].map(sh=>{
    let target=relMap[sh.getAttribute('r:id')]||'';
    if(target.startsWith('/')) target=target.slice(1); else if(!target.startsWith('xl/')) target='xl/'+target;
    return {name:sh.getAttribute('name'),target:target.replace('xl/worksheets/../','xl/')};
  });
  const ordered=[...sheets.filter(s=>s.name==='المنتجات'),...sheets.filter(s=>s.name!=='المنتجات')];
  for(const sheet of ordered){
    if(!zip.entries.has(sheet.target)) continue;
    const doc=xmlDoc(await zip.text(sheet.target)), out=[];
    doc.querySelectorAll('sheetData > row').forEach(row=>{
      const cells=[];
      row.querySelectorAll('c').forEach(c=>{
        const idx=colIndex(c.getAttribute('r')||'A1'), type=c.getAttribute('t');
        let value='';
        if(type==='inlineStr') value=[...c.querySelectorAll('is t')].map(t=>t.textContent).join('');
        else { const v=c.querySelector('v'); value=v?v.textContent:''; if(type==='s') value=shared[Number(value)]||''; }
        cells[idx]=String(value??'').trim();
      });
      out.push({rowNum:Number(row.getAttribute('r'))||out.length+1,cells});
    });
    if(out.some(r=>r.cells.includes('اسم المنتج')&&r.cells.includes('الباركود'))) return out;
  }
  throw new Error('لم أجد ورقة منتجات بأعمدة اسم المنتج والباركود');
}
function productRowsFromTable(table){
  const headerAt=table.findIndex(r=>r.cells.includes('اسم المنتج')&&r.cells.includes('الباركود'));
  if(headerAt<0) throw new Error('أعمدة القالب غير صحيحة؛ نزّل قالب Excel الجاهز ولا تغيّر أسماء الأعمدة');
  const headers=table[headerAt].cells, at=name=>headers.indexOf(name);
  const map={name:at('اسم المنتج'),barcode:at('الباركود'),category:at('الفئة'),price:at('سعر البيع شامل الضريبة')>=0?at('سعر البيع شامل الضريبة'):at('سعر البيع'),cost:at('التكلفة'),qty:at('الكمية الافتتاحية'),minStock:at('حد التنبيه')};
  return table.slice(headerAt+1).filter(r=>r.cells.some(x=>String(x||'').trim()!=='')&&!String(r.cells[map.name]||'').startsWith('الإجمالي'))
    .map(r=>({rowNum:r.rowNum,name:String(r.cells[map.name]||'').trim(),barcode:String(r.cells[map.barcode]||'').trim(),category:String(r.cells[map.category]||'عام').trim()||'عام',
      price:r.cells[map.price],cost:r.cells[map.cost],qty:r.cells[map.qty],minStock:r.cells[map.minStock]}));
}
async function importProducts(input){ if(guardWrite()) return; const f=input.files[0]; if(!f) return;
  if(f.size>512*1024){ input.value=''; return toast('الملف أكبر من 512 كيلوبايت، قسّمه أو قلّل صفوفه ثم ارفعه'); }
  let imported;
  try{
    if(/\.xlsx$/i.test(f.name)) imported=productRowsFromTable(await parseXlsxProducts(await f.arrayBuffer()));
    else if(/\.csv$/i.test(f.name)) imported=productRowsFromTable(C.parseCsv(await f.text()).map((cells,i)=>({rowNum:i+1,cells})));
    else { input.value=''; return toast('ارفع قالب Excel بصيغة XLSX'); }
  }catch(e){ input.value=''; return toast('تعذر قراءة الملف: '+e.message); }
  if(!imported.length) return toast('الملف بلا صفوف منتجات');
  const t=myTenant(), wh=active('warehouses')[0]; let added=0,skipped=0; const errors=[];
  const lim=!t.trialEndsAt?C.planLimit(t.plan,'products'):0;
  const seen=new Set(active('products').map(p=>String(p.barcode||'')).filter(Boolean));
  const num=(v,label,rowNum)=>{ const n=Number(String(v??'').replace(/[٠-٩]/g,c=>'٠١٢٣٤٥٦٧٨٩'.indexOf(c)).replace(/,/g,''));
    if(!Number.isFinite(n)||n<0){ errors.push('صف '+rowNum+': '+label+' غير صحيح'); return null; } return n; };
  for(const r of imported){
    if(!r.name){ skipped++; errors.push('صف '+r.rowNum+': بلا اسم منتج'); continue; }
    if(r.barcode&&seen.has(r.barcode)){ skipped++; errors.push('صف '+r.rowNum+': باركود مكرر '+r.barcode); continue; }
    const price=num(r.price,'سعر البيع شامل الضريبة',r.rowNum), cost=num(r.cost,'التكلفة',r.rowNum), qty=num(r.qty,'الكمية الافتتاحية',r.rowNum), minStock=num(r.minStock,'حد التنبيه',r.rowNum);
    if([price,cost,qty,minStock].includes(null)){ skipped++; continue; }
    if(lim&&active('products').length>=lim){ skipped++; errors.push('صف '+r.rowNum+': بلغ حد الباقة'); continue; }
    const p={id:C.uid('pr'),tenantId:t.id,archived:false,name:r.name,barcode:r.barcode,category:r.category,price,cost,minStock,warrantyMonths:0};
    db.products.push(p); if(r.barcode) seen.add(r.barcode);
    if(qty&&wh) db.stockMoves.push({id:C.uid('sm'),tenantId:t.id,productId:p.id,warehouseId:wh.id,qty,type:'كمية افتتاحية استيراد Excel',at:new Date().toISOString(),archived:false});
    added++;
  }
  audit('استيراد منتجات Excel '+added); save(); input.value=''; render();
  toast('استُورد '+added+' منتجًا وتُخطي '+skipped+(errors.length?' — '+errors.slice(0,4).join('؛ '):''));
  if(errors.length) confirmDlg('تقرير أخطاء الاستيراد',errors.slice(0,20).join(' · ')+(errors.length>20?' · و'+(errors.length-20)+' خطأ آخر':''),()=>{}); }
function addRow(col){ if(guardWrite(C.collectionPermission(col,'manage'))) return; const s=SCHEMAS[col], t=myTenant(), r={id:C.uid(col.slice(0,2)),tenantId:t.id,archived:false};
  for(const [k,label,type] of s.fields){ let v=document.getElementById(`f_${col}_${k}`).value.trim(); if(type==='number') v=Number(v)||0; r[k]=v; }
  if(col==='customers'){
    const key=C.customerMobileKey(r.mobile);
    if(!key) return toast('أدخل رقم جوال سعودي صحيحًا، مثال 05xxxxxxxx أو +9665xxxxxxxx');
    const existing=C.findCustomerByMobile(db.customers,t.id,key);
    if(existing) return toast(existing.archived?'هذا الجوال مسجل لعميل مؤرشف؛ استعده من قائمة المؤرشف ولا تكرره':'هذا الجوال مسجل أصلًا باسم «'+(existing.name||'عميل ولاء')+'» ونقاطه '+(existing.points||0)+'، لم يُكرر العميل');
    r.id='cust_'+t.id.replace(/[^A-Za-z0-9_-]/g,'_')+'_'+key.slice(1);
    r.mobile=key; r.mobileKey=key; r.name=r.name||'عميل ولاء'; r.points=0; r.loyaltyMember=true; r.loyaltyConsentAt=new Date().toISOString();
  }
  if(col==='customers'&&r.vatNumber){ r.vatNumber=C.normalizeDigits(r.vatNumber); if(!C.validVatNumber(r.vatNumber)) return toast('الرقم الضريبي للعميل غير صحيح؛ 15 رقمًا يبدأ وينتهي بـ3 أو اتركه فارغًا'); }
  if(col==='branches'&&r.commercialRegister){ r.commercialRegister=C.normalizeDigits(r.commercialRegister); if(!C.validCrNumber(r.commercialRegister)) return toast('رقم السجل التجاري للفرع يجب أن يكون 10 أرقام أو اتركه فارغًا'); }
  if(!r[s.fields[0][0]]) return toast('أدخل '+s.fields[0][1].replace(' *',''));
  if(!trialInfo().expired&&!t.trialEndsAt){ const lim=col==='products'?C.planLimit(t.plan,'products'):col==='branches'?C.planLimit(t.plan,'branches'):0;
    if(lim&&active(col).length>=lim) return toast('بلغت حد باقتك ('+lim+') — رقِّ الباقة من تبويب ترقية وتجديد'); }
  if(col==='products'&&r.barcode&&active('products').some(p=>String(p.barcode)===String(r.barcode))) return toast('الباركود مستخدم لمنتج آخر، لم يُحفظ');
  if(col==='attendance'){ const e=active('employees').find(x=>x.name===r.employeeName); r.employeeId=e?e.id:''; }
  db[col].push(r); audit('إضافة '+s.title); save(); toast('حُفظ السجل'); render(); }
function archiveRow(col,id){ if(guardWrite(C.collectionPermission(col,'manage'))) return; const r=db[col].find(x=>x.id===id); if(col==='employees'){ const owner=db.users.find(x=>x.employeeId===r.id&&x.tenantId===r.tenantId); if(owner&&C.isSubscriptionOwner(owner,myTenant())) return toast('لا يمكن أرشفة مالك حساب الاشتراك من داخل النظام'); }
  confirmDlg('أرشفة سجل',col==='employees'?'يُؤرشف الموظف ويُوقف حساب دخوله دون حذف بياناته، ويمكن استعادته؟':'يُؤرشف دون حذف ويمكن استعادته؟',()=>{
    r.archived=true;
    if(col==='employees'){ const u=db.users.find(x=>x.employeeId===r.id&&x.tenantId===r.tenantId); if(u) u.archived=true; }
    audit('أرشفة '+(SCHEMAS[col]?.title||col)+' '+(r.name||r.id)); save(); render(); }); }
function restoreRow(col,id){ if(guardWrite(C.collectionPermission(col,'manage'))) return; const r=db[col].find(x=>x.id===id); r.archived=false;
  if(col==='employees'){ const u=db.users.find(x=>x.employeeId===r.id&&x.tenantId===r.tenantId); if(u) u.archived=false; }
  audit('استعادة '+(SCHEMAS[col]?.title||col)+' '+(r.name||r.id)); save(); render(); }
function stockTools(){ const prods=active('products'), whs=active('warehouses');
  return `<div class="card"><h3>حركة مخزون: إدخال / تحويل / جرد</h3><div class="form-grid">
<div><label>المنتج</label><select id="sm_p">${prods.map(p=>`<option value="${p.id}">${esc(p.name)}</option>`).join('')}</select></div>
<div><label>المستودع</label><select id="sm_w">${whs.map(w=>`<option value="${w.id}">${esc(w.name)}</option>`).join('')}</select></div>
<div><label>الكمية (+ إدخال / − إخراج)</label><input id="sm_q" type="number"></div>
<div><label>النوع</label><select id="sm_t"><option>إدخال</option><option>تحويل صادر</option><option>تحويل وارد</option><option>تسوية جرد</option></select></div></div>
<button onclick="addStock()">تسجيل الحركة</button>
<p style="color:var(--muted)">للتحويل: سجّل «تحويل صادر» بكمية سالبة من مستودع، و«تحويل وارد» بكمية موجبة للمستودع الآخر.</p></div>`; }
function addStock(){ if(guardWrite()) return; const t=myTenant(); if(!$('#sm_p').value) return toast('أضف منتجًا أولًا');
  db.stockMoves.push({id:C.uid('sm'),tenantId:t.id,productId:$('#sm_p').value,warehouseId:$('#sm_w').value,qty:Number($('#sm_q').value)||0,type:$('#sm_t').value,at:new Date().toISOString(),archived:false});
  audit('حركة مخزون'); save(); toast('سُجلت حركة المخزون'); render(); }
function tabBranches(){ $('#tabbody').innerHTML=crudBlock('branches')+crudBlock('warehouses'); }
function tabPeople(){ const cust=active('customers'), inv=active('invoices');
  const debt=cust.map(c=>({c,d:inv.filter(i=>(i.customerId===c.id||(c.mobileKey&&i.customerMobileKey===c.mobileKey))&&i.payment==='آجل'&&i.status!=='returned').reduce((s,i)=>s+i.total,0)}));
  $('#tabbody').innerHTML=crudBlock('customers')+(can('finance.view')?`<div class="card"><h3>ديون العملاء (آجل)</h3>${debt.length?debt.map(x=>`<p>${esc(x.c.name||'عميل ولاء')} · ${esc(x.c.mobileKey||x.c.mobile||'--')}: <b>${money(x.d)}</b> · نقاط ${x.c.points||0}</p>`).join(''):'<p>لا عملاء بعد</p>'}</div>`:'')+(can('purchases.view')?crudBlock('suppliers'):''); }
function tabFinance(){ $('#tabbody').innerHTML=crudBlock('expenses')+crudBlock('incomes'); }
function tabService(){ $('#tabbody').innerHTML=crudBlock('serviceOrders')+crudBlock('warranties'); }
function taxNoticeHtml(){ const st=C.taxStatus(myTenant());
  return `<div class="notice"><b>${st.registered?'✅':'ℹ️'} ${esc(st.label)}</b>${st.registered?'<br>سعر البيع شامل الضريبة وتُستخرج منه 15%، وستظهر الفاتورة بعنوان «فاتورة ضريبية مبسطة» مع رمز QR.':'<br>ستظهر «فاتورة بيع» دون ضريبة ودون QR ضريبي. لإضافة الرقم الضريبي أدخله في بيانات المنشأة أدناه.'}</div>`; }
function entitySettingsHtml(){ const t=myTenant(), st=C.taxStatus(t);
  return `<div class="card"><h3>بيانات المنشأة والفاتورة الضريبية المبسطة</h3>${taxNoticeHtml()}<div class="form-grid">
<div><label>الاسم القانوني للمنشأة</label><input id="est_legal" value="${esc(t.legalName||t.shop||'')}"></div>
<div><label>عنوان المنشأة</label><input id="est_address" value="${esc(t.address||'')}" placeholder="المدينة، الحي، الشارع"></div>
<div><label>رقم السجل التجاري (10 أرقام)</label><input id="est_cr" inputmode="numeric" value="${esc(t.commercialRegister||'')}"></div>
<div><label>الرقم الضريبي إن كنت مسجلًا (15 رقمًا يبدأ وينتهي بـ3)</label><input id="est_vat" inputmode="numeric" value="${esc(t.vatNumber||'')}" placeholder="فارغ = غير مسجل، لا ضريبة"></div>
<div><label>حالة الضريبة (مرتبطة بالرقم الضريبي فقط)</label><input value="${st.registered?'مفعّلة إجباريًا 15%':'غير مفعّلة — لا رقم ضريبي صحيح'}" disabled></div>
<div><label>نقاط الولاء لكل 100 ر.س مبيعات</label><input id="loy_rate" type="number" value="${t.loyaltyRate}"></div></div>
<p>لا يوجد زر تفعيل يدوي: الرقم الضريبي الصحيح وحده يجعل الضريبة إجبارية، وغيابه يمنع استخدامها. شكل الفاتورة وQR لا يعنيان اعتمادًا أو ربطًا رسميًا مع الهيئة قبل استكمال الربط والتكامل والاعتماد للمرحلة الثانية.</p>
<button onclick="saveSettings()">حفظ بيانات المنشأة</button></div>`; }
function tabLoyalty(){ $('#tabbody').innerHTML=`<div class="notice">بيانات المنشأة والضريبة تُدار من حساب اشتراك مالك المتجر فقط، لا من دخول النظام اليومي.</div>`+crudBlock('offers'); }
function saveSettings(){ if(!subscriptionTenant()) return toast('بيانات المنشأة تُحفظ من حساب اشتراك مالك المتجر فقط'); const t=myTenant();
  const legalName=$('#est_legal').value.trim(), address=$('#est_address').value.trim();
  const commercialRegister=C.normalizeDigits($('#est_cr').value), vatNumber=C.normalizeDigits($('#est_vat').value);
  if(!legalName) return toast('أدخل الاسم القانوني للمنشأة');
  if(commercialRegister&&!C.validCrNumber(commercialRegister)) return toast('رقم السجل التجاري يجب أن يكون 10 أرقام، أو اتركه فارغًا');
  if(vatNumber&&!C.validVatNumber(vatNumber)) return toast('الرقم الضريبي غير صحيح؛ يجب أن يكون 15 رقمًا يبدأ وينتهي بـ3، أو اتركه فارغًا إن لم تكن مسجلًا فلن تُستخدم الضريبة');
  if(vatNumber&&(!address||!commercialRegister)) return toast('للمسجل ضريبيًا أكمل عنوان المنشأة ورقم السجل التجاري الصحيح قبل حفظ الرقم الضريبي');
  t.legalName=legalName; t.address=address; t.commercialRegister=commercialRegister; t.vatNumber=vatNumber;
  t.taxRate=C.effectiveTaxRate(t); t.loyaltyRate=Number($('#loy_rate').value)||0;
  save(); render();
  toast(vatNumber?'حُفظت البيانات — الضريبة إجبارية 15% تُستخرج من سعر البيع الشامل':'حُفظت البيانات — لا ضريبة لأن لا رقم ضريبي مسجل'); }

/* ---------- نقطة البيع والورديات ---------- */
function openShift(){ return active('shifts').find(s=>s.status==='open'); }
function selectedPosCustomer(){ return posCustomerId?rows('customers').find(c=>c.id===posCustomerId&&!c.archived):null; }
function posLoyaltyHtml(){
  const cust=selectedPosCustomer(), st=posLoyaltyState||{status:'idle'};
  let status='';
  if(cust) status=`<div class="notice"><span class="badge good">عميل ولاء</span> <b>${esc(cust.name||'عميل ولاء')}</b> · ${esc(cust.mobileKey||cust.mobile)} · نقاطه <b>${cust.points||0}</b>. سيكسب نقاط هذه الفاتورة، ويمكنه استبدال نقاطه أدناه. <button class="ghost" onclick="clearPosCustomer()">عميل نقدي دون ولاء</button></div>`;
  else if(st.status==='notfound') status=`<div class="notice">لم نجد هذا الرقم في عملاء المحل. اسأل العميل بلطف: <b>هل ترغب بالانضمام مجانًا لبرنامج الولاء لتكسب نقاط هذه الفاتورة؟</b><div class="form-grid"><div><label>اسم العميل (اختياري)</label><input id="pos_cust_name" value="${esc(posCustomerNameInput)}" placeholder="يمكن تركه فارغًا" oninput="posCustomerNameInput=this.value"></div></div><button onclick="joinPosLoyalty()">نعم، أوافق على الانضمام</button> <button class="ghost" onclick="declinePosLoyalty()">لا، أكمل دون ولاء</button><p style="color:var(--muted)">لن يُحفظ الرقم إلا بموافقة العميل على الانضمام.</p></div>`;
  else if(st.status==='archived') status=`<div class="notice">هذا الجوال مسجل لعميل مؤرشف باسم <b>${esc(st.name||'عميل ولاء')}</b> ونقاطه ${st.points||0}. اسأله إن كان يرغب بإعادة تفعيل عضوية الولاء. <button onclick="joinPosLoyalty()">نعم، إعادة التفعيل</button> <button class="ghost" onclick="declinePosLoyalty()">لا، أكمل دون ولاء</button></div>`;
  else if(st.status==='declined') status=`<div class="notice">تمام، سنكمل البيع نقديًا دون برنامج ولاء ولن يُحفظ رقم جوال العميل.</div>`;
  else if(st.status==='invalid') status=`<div class="notice">رقم الجوال غير صحيح؛ تأكد منه بصيغة 05xxxxxxxx أو +9665xxxxxxxx، أو اتركه فارغًا للبيع النقدي دون ولاء.</div>`;
  return `<div class="card"><h3>برنامج الولاء — اسأل العميل عن رقم جواله عند الدفع</h3>
<p>رقم الجوال هو المفتاح الأساسي للعميل؛ البحث فوري ولا يتكرر العميل مهما اختلفت صيغة الرقم. الانضمام اختياري وبموافقة العميل فقط.</p>
<div class="form-grid"><div><label>رقم جوال العميل النقدي</label><input id="pos_mobile" inputmode="tel" autocomplete="off" placeholder="05xxxxxxxx" value="${esc(posMobileInput)}" oninput="posMobileInput=this.value" onkeydown="if(event.key==='Enter'){event.preventDefault();searchPosCustomer()}"></div>
<div><label>&nbsp;</label><button class="ghost" onclick="searchPosCustomer()">بحث بالجوال</button></div></div>${status}</div>`;
}
function searchPosCustomer(){
  const input=$('#pos_mobile'); if(input) posMobileInput=input.value;
  const key=C.customerMobileKey(posMobileInput);
  posCustomerId='';
  if(!posMobileInput.trim()){ posLoyaltyState={status:'idle'}; render(); return toast('اترك الجوال فارغًا للبيع النقدي دون ولاء، أو أدخل رقم العميل للبحث'); }
  if(!key){ posLoyaltyState={status:'invalid'}; render(); return toast('رقم الجوال غير صحيح'); }
  posMobileInput=key;
  const found=C.findCustomerByMobile(db.customers,myTenant().id,key);
  if(found&&!found.archived){ found.mobile=key; found.mobileKey=key; posCustomerId=found.id; posLoyaltyState={status:'found'}; save(); render(); return toast('وجدنا '+(found.name||'عميل الولاء')+' ونقاطه '+(found.points||0)); }
  if(found&&found.archived){ posLoyaltyState={status:'archived',name:found.name,points:found.points||0}; render(); return; }
  posLoyaltyState={status:'notfound'}; render();
}
function joinPosLoyalty(){
  if(guardWrite()) return;
  const nameEl=$('#pos_cust_name'); if(nameEl) posCustomerNameInput=nameEl.value;
  const key=C.customerMobileKey(posMobileInput);
  if(!key) return toast('رقم الجوال غير صحيح');
  const existing=C.findCustomerByMobile(db.customers,myTenant().id,key);
  const result=C.ensureCustomerByMobile(db.customers,{tenantId:myTenant().id,mobile:key,name:posCustomerNameInput,consent:true,demo:!!myTenant().demo});
  if(!result.ok) return toast('تعذر الانضمام، تحقق من رقم الجوال');
  if(result.customer.archived) result.customer.archived=false;
  posCustomerId=result.customer.id; posMobileInput=result.customer.mobileKey; posCustomerNameInput='';
  posLoyaltyState={status:result.created?'joined':'found'};
  audit(result.created?'انضمام عميل ولاء بالجوال عند نقطة البيع':'إعادة تفعيل عميل ولاء بالجوال');
  save(); render();
  toast(result.created?'أهلًا بك في برنامج الولاء؛ ستكسب نقاط هذه الفاتورة':'أهلًا بعودتك؛ نقاطك '+(result.customer.points||0));
}
function declinePosLoyalty(){
  posCustomerId=''; posMobileInput=''; posCustomerNameInput=''; posLoyaltyState={status:'declined'};
  const loy=$('#pos_loy'); if(loy) loy.value='0';
  render(); toast('سنكمل البيع دون ولاء ولن يُحفظ رقم الجوال');
}
function clearPosCustomer(){ posCustomerId=''; posMobileInput=''; posCustomerNameInput=''; posLoyaltyState={status:'idle'}; render(); }
function tabPos(){ if(requirePermission('pos.use')){ $('#tabbody').innerHTML='<div class="empty">نقطة البيع للكاشير ومالك المتجر فقط</div>'; return; } const prods=active('products'), cust=active('customers'), whs=active('warehouses'), allBrs=active('branches'), brs=me().branchId?allBrs.filter(b=>b.id===me().branchId):allBrs, sh=openShift();
  const taxSt=C.taxStatus(myTenant()), totals=C.invoiceTotals(cart,{taxRate:taxSt.rate});
  $('#tabbody').innerHTML=`
<div class="card"><h3>وردية الكاشير</h3>${sh?`<p><span class="badge good">يعمل الآن</span> وردية مفتوحة منذ ${esc(sh.openedAt)} · الكاشير ${esc(sh.cashierName||'--')} · نقد افتتاحي ${money(sh.openingCash)}</p>
<label>النقد المعدود عند الإقفال</label><input id="sh_count" type="number"><button class="warn" onclick="closeShift()">إقفال الوردية</button>`
:`<label>النقد الافتتاحي</label><input id="sh_open" type="number" value="0"><button onclick="startShift()">فتح وردية</button>`}</div>
<div class="card"><h3>${taxSt.registered?'فاتورة ضريبية مبسطة جديدة':'فاتورة بيع جديدة — دون ضريبة'}</h3>${taxNoticeHtml()}<div class="form-grid">
<div><label>الفرع</label><select id="pos_branch">${brs.map(b=>`<option>${esc(b.name)}</option>`).join('')}</select></div>
<div><label>المستودع</label><select id="pos_wh">${whs.map(w=>`<option value="${w.id}">${esc(w.name)}</option>`).join('')}</select></div>
<div><label>بحث / باركود</label><input id="pos_q" placeholder="امسح الباركود أو ابحث" oninput="posSearch()"></div></div>
${posLoyaltyHtml()}
<div id="pos_results">${prods.length?prods.map(p=>`<button class="ghost" onclick="addCart('${p.id}')">${esc(p.name)} · ${money(p.price)} · مخزون ${C.stockOf(rows('stockMoves'),p.id)}</button>`).join(' '):'<div class="empty">لا منتجات بعد — أضفها من تبويب المنتجات والمخزون</div>'}</div>
<h3>السلة</h3>${cart.length?`<div class="table-wrap"><table><tr><th>المنتج</th><th>الكمية</th><th>${taxSt.registered?'سعر الوحدة شامل الضريبة':'سعر الوحدة'}</th><th>${taxSt.registered?'المجموع شامل الضريبة':'المجموع'}</th><th></th></tr>
${cart.map((l,i)=>`<tr><td>${esc(l.name)}</td><td><input type="number" min="1" value="${l.qty}" style="width:80px" onchange="cart[${i}].qty=Math.max(1,Number(this.value)||1);render()"></td><td>${money(l.price)}</td><td>${money(l.qty*l.price)}</td><td><button class="ghost" onclick="cart.splice(${i},1);render()">إزالة</button></td></tr>`).join('')}</table></div>`
:'<div class="empty">السلة فارغة</div>'}
<div class="form-grid"><div><label>خصم (ر.س)</label><input id="pos_disc" type="number" value="0"></div>
<div><label>استبدال نقاط ولاء (ر.س)${selectedPosCustomer()?' — المتاح '+(selectedPosCustomer().points||0):''}</label><input id="pos_loy" type="number" min="0" max="${selectedPosCustomer()?(selectedPosCustomer().points||0):0}" value="0" ${selectedPosCustomer()?'':'disabled'}></div>
<div><label>طريقة الدفع</label><select id="pos_pay"><option>نقدي</option><option>شبكة</option><option>آجل</option></select></div>
<div><label>المبلغ المدفوع (اتركه فارغًا = كامل الإجمالي، وللآجل 0)</label><input id="pos_paid" type="number" min="0" step="0.01"></div></div>
<p>${taxSt.registered?`المجموع شامل الضريبة ${money(totals.subtotal)} · منه الخاضع للضريبة ${money(totals.taxable)} · الضريبة المستخرجة 15%: ${money(totals.tax)} · <b>يدفع العميل ${money(totals.total)}</b>`:`المجموع ${money(totals.subtotal)} · <b>يدفع العميل دون ضريبة ${money(totals.total)}</b>`} (يُحسب نهائيًا مع الخصم والنقاط عند الحفظ)</p>
<button onclick="checkout(this)">حفظ ${taxSt.registered?'الفاتورة الضريبية المبسطة':'فاتورة البيع'} وطباعتها</button></div>
<h3>الفواتير</h3>${active('invoices').length?`<div class="table-wrap"><table><tr><th>رقم</th><th>العميل</th><th>الدفع</th><th>الإجمالي</th><th>الربح</th><th>الحالة</th><th>إجراء</th></tr>
${active('invoices').slice().reverse().map(i=>`<tr><td>${esc(i.number)}</td><td>${esc(i.customerName||'نقدي')}${i.customerMobileKey?'<br>'+esc(i.customerMobileKey):''}</td><td>${esc(i.payment)}</td><td>${money(i.total)}</td><td>${money(i.profit)}</td><td>${i.status==='returned'?'<span class="badge bad">مرتجعة</span>':'<span class="badge good">مباعة</span>'}</td>
<td>${i.status!=='returned'?`<button class="ghost" onclick="returnInvoice('${i.id}')">مرتجع</button>`:''} <button class="ghost" onclick="printInvoice('${i.id}')">طباعة / PDF</button> <button class="ghost" onclick="shareInvoice('${i.id}')">مشاركة</button></td></tr>`).join('')}</table></div>`:'<div class="empty">لا فواتير بعد</div>'}`; }
function posSearch(){ const q=$('#pos_q').value.trim().toLowerCase();
  const list=active('products').filter(p=>!q||p.name.toLowerCase().includes(q)||String(p.barcode||'').includes(q));
  $('#pos_results').innerHTML=list.length?list.map(p=>`<button class="ghost" onclick="addCart('${p.id}')">${esc(p.name)} · ${money(p.price)}</button>`).join(' '):'<p>لا منتج مطابق</p>'; }
function addCart(id){ const p=active('products').find(x=>x.id===id); const ex=cart.find(l=>l.productId===id);
  if(ex) ex.qty++; else cart.push({productId:id,name:p.name,price:Number(p.price)||0,cost:Number(p.cost)||0,qty:1}); render(); }
function startShift(){ if(guardWrite('pos.use')) return; const t=myTenant(),u=me(); db.shifts.push({id:C.uid('sh'),tenantId:t.id,status:'open',openingCash:Number($('#sh_open').value)||0,openedAt:new Date().toISOString(),cashierId:u.id,cashierName:u.username,branchId:u.branchId||'',branch:u.branch||'',archived:false}); audit('فتح وردية كاشير'); save(); toast('فُتحت الوردية باسم '+u.username+' — يعمل الآن'); render(); }
function closeShift(){ if(guardWrite('pos.use')) return; const sh=openShift(), counted=Number($('#sh_count').value)||0;
  if(sh&&sh.cashierId&&sh.cashierId!==me().id&&me().role!=='store_owner') return toast('هذه الوردية باسم '+sh.cashierName+'، لا يغلقها إلا صاحبها أو مالك المتجر');
  const cashSales=active('invoices').filter(i=>i.shiftId===sh.id&&i.payment==='نقدي'&&i.status!=='returned').reduce((s,i)=>s+i.total,0);
  const expected=sh.openingCash+cashSales;
  confirmDlg('إقفال الوردية',`النقد المتوقع ${money(expected)} والمعدود ${money(counted)} والفرق ${money(counted-expected)}. إقفال؟`,()=>{sh.status='closed';sh.counted=counted;sh.expected=expected;sh.closedAt=new Date().toISOString();sh.closedBy=me().username;audit('إقفال وردية كاشير بفرق '+money(counted-expected));save();toast('أُقفلت الوردية والفرق '+money(counted-expected));render();}); }
function checkout(btn){ if(guardWrite('pos.use')) return; if(!cart.length) return toast('السلة فارغة، أضف منتجًا أولًا');
  const mobileEl=$('#pos_mobile'); if(mobileEl) posMobileInput=mobileEl.value;
  if(posMobileInput.trim()&&!selectedPosCustomer()&&posLoyaltyState.status!=='declined'){
    searchPosCustomer();
    if(selectedPosCustomer()) return toast('وجدنا عميل الولاء؛ راجع نقاطه ثم اضغط حفظ الفاتورة مرة أخرى');
    return toast(posLoyaltyState.status==='invalid'?'صحح رقم الجوال أو امسحه للبيع دون ولاء':'اسأل العميل إن كان يريد الانضمام لبرنامج الولاء، أو اختر الإكمال دون ولاء');
  }
  const t=myTenant(), cust=selectedPosCustomer(), custId=cust?cust.id:'';
  if($('#pos_pay').value==='آجل'&&!cust) return toast('البيع الآجل يحتاج عميلًا مسجلًا برقم جواله لربط الدين به؛ ابحث بالجوال أو بدّل طريقة الدفع');
  const whId=$('#pos_wh').value;
  for(const l of cart){ const avail=C.stockOf(rows('stockMoves'),l.productId,whId);
    if(l.qty>avail) return toast('مخزون «'+l.name+'» في المستودع المختار '+avail+' فقط، عدّل الكمية أو بدّل المستودع'); }
  const loy=Math.min(Number($('#pos_loy').value)||0, cust?(cust.points||0):0);
  const taxSt=C.taxStatus(t), totals=C.invoiceTotals(cart,{discount:Number($('#pos_disc').value)||0,loyaltyRedeem:loy,taxRate:taxSt.rate});
  const branchName=$('#pos_branch').value, branch=active('branches').find(b=>b.name===branchName)||null, seller=C.sellerSnapshot(t,branch);
  const paidRaw=$('#pos_paid').value.trim(), paidAmount=paidRaw===''?($('#pos_pay').value==='آجل'?0:totals.total):Math.max(0,Number(paidRaw)||0);
  const loyaltyEarned=cust?C.loyaltyEarn(totals.total,t.loyaltyRate):0;
  const inv={id:C.uid('inv'),tenantId:t.id,number:'INV-'+(1000+db.invoices.filter(i=>i.tenantId===t.id).length+1),documentType:taxSt.registered?'simplified-tax-invoice':'sales-invoice',sellerName:seller.name,sellerAddress:seller.address,sellerCommercialRegister:seller.commercialRegister,sellerVatNumber:seller.vatNumber,branch:branchName,branchId:branch?branch.id:'',warehouseId:$('#pos_wh').value,paidAmount,
    customerId:custId,customerName:cust?cust.name:'',customerMobile:cust?cust.mobileKey:'',customerMobileKey:cust?cust.mobileKey:'',customerVatNumber:cust?(cust.vatNumber||''):'',customerAddress:cust?(cust.address||''):'',payment:$('#pos_pay').value,lines:JSON.parse(JSON.stringify(cart)),...totals,loyaltyRedeemed:totals.loyalty,loyaltyEarned,loyaltyRate:t.loyaltyRate,status:'sold',
    shiftId:openShift()?.id||'',cashierId:me().id,cashierName:me().username,at:new Date().toISOString(),archived:false};
  cart.forEach(l=>db.stockMoves.push({id:C.uid('sm'),tenantId:t.id,productId:l.productId,warehouseId:inv.warehouseId,qty:-l.qty,type:'بيع '+inv.number,at:inv.at,archived:false}));
  if(cust){ cust.points=Math.max(0,(cust.points||0)-totals.loyalty)+loyaltyEarned; }
  db.invoices.push(inv); audit('فاتورة '+inv.number); cart=[]; posCustomerId=''; posMobileInput=''; posCustomerNameInput=''; posLoyaltyState={status:'idle'}; save(); toast('حُفظت الفاتورة '+inv.number+' بإجمالي '+money(inv.total)); render(); printInvoice(inv.id); }
function returnInvoice(id){ if(guardWrite('pos.use')) return; const inv=db.invoices.find(i=>i.id===id);
  if(!inv||inv.status==='returned') return toast('الفاتورة مرتجعة أصلًا');
  confirmDlg('مرتجع فاتورة '+inv.number,'يُرجع المخزون وتُلغى قيمة الفاتورة من المبيعات، وتُعاد النقاط المستبدلة وتُخصم النقاط المكتسبة منها؟',()=>{
    if(inv.status==='returned') return;
    inv.status='returned'; inv.returnedAt=new Date().toISOString(); inv.returnNumber='CN-'+(1000+db.invoices.filter(i=>i.tenantId===inv.tenantId&&i.returnNumber).length+1); inv.originalInvoiceId=inv.id; inv.originalInvoiceNumber=inv.number;
    inv.lines.forEach(l=>db.stockMoves.push({id:C.uid('sm'),tenantId:inv.tenantId,productId:l.productId,warehouseId:inv.warehouseId,qty:l.qty,type:'مرتجع '+inv.number,at:inv.returnedAt,archived:false}));
    const cust=db.customers.find(c=>c.tenantId===inv.tenantId&&((inv.customerId&&c.id===inv.customerId)||(inv.customerMobileKey&&c.mobileKey===inv.customerMobileKey)))||null;
    const adj=cust?C.reverseLoyaltyOnReturn(cust,inv,myTenant()?.loyaltyRate):null;
    audit('مرتجع '+inv.number); save();
    toast(adj?('سُجل المرتجع '+inv.returnNumber+' المرتبط بـ'+inv.number+' وأُعيد المخزون، وعُكست نقاط الولاء: أُعيدت '+adj.redeemed+' وخُصمت '+adj.earned+' مكتسبة'):'سُجل المرتجع '+inv.returnNumber+' المرتبط بـ'+inv.number+' وأُعيد المخزون'); render(); printInvoice(inv.id); }); }
function invoiceModel(id){ const i=db.invoices.find(x=>x.id===id), t=myTenant(); if(!i||!t) return null;
  const branch=rows('branches').find(b=>b.id===i.branchId||b.name===i.branch)||null;
  return C.simplifiedInvoiceModel(t,i,branch); }
function openInvoice(id,autoPrint){ const m=invoiceModel(id); if(!m) return toast('لم أجد الفاتورة');
  const w=window.open('','_blank'); if(!w) return toast('اسمح بالنوافذ المنبثقة لعرض الفاتورة وطباعتها');
  w.document.write(window.RetailInvoice.invoiceDocument(m,{autoPrint:!!autoPrint})); w.document.close(); }
function printInvoice(id){ openInvoice(id,true); }
function shareInvoice(id){ openInvoice(id,false); toast('افتح زر مشاركة أعلى الفاتورة، أو طباعة / حفظ PDF'); }

/* ---------- العمال والرواتب ---------- */
function accountCard(){
  if(!can('users.manage')) return '';
  const t=myTenant(), users=db.users.filter(u=>u.tenantId===t.id), emps=active('employees'), brs=active('branches');
  return `<div class="card"><h3>حسابات الموظفين داخل المتجر</h3>
  <p>لكل موظف حساب دخول مستقل ببريده وكلمة مروره، وصلاحياته بحسب دوره وفرعه، وكل إجراء يُسجل في التدقيق باسمه ودوره. أرشفة الموظف توقف حسابه دون حذف بياناته.</p>
  <div class="form-grid">
    <div><label>موظف موجود (اختياري)</label><select id="acc_employee"><option value="">موظف جديد</option>${emps.map(e=>`<option value="${e.id}">${esc(e.name)} — ${esc(e.job||C.roleName(e.role))}</option>`).join('')}</select></div>
    <div><label>اسم الموظف الجديد / اسم العرض</label><input id="acc_name" placeholder="مثال: أحمد — كاشير"></div>
    <div><label>الدور</label><select id="acc_role">${Object.entries(C.ROLES).map(([k,v])=>`<option value="${k}">${v.name}</option>`).join('')}</select></div>
    <div><label>الفرع</label><select id="acc_branch">${brs.map(b=>`<option value="${b.id}">${esc(b.name)}</option>`).join('')}</select></div>
    <div><label>بريد الدخول</label><input id="acc_email" type="email" autocomplete="off" placeholder="name@store.sa"></div>
    <div><label>الجوال</label><input id="acc_mobile" type="tel" placeholder="05xxxxxxxx"></div>
    <div><label>كلمة مرور أولية</label><div class="pass-wrap"><input id="acc_pass" type="password" autocomplete="new-password" placeholder="6 أحرف فأكثر"><button type="button" class="eye" onclick="togglePass(this)" aria-label="إظهار كلمة المرور">👁</button></div></div>
  </div>
  <button onclick="createEmployeeAccount(this)">إنشاء حساب الموظف</button>
  <h4>الحسابات الحالية</h4>
  <div class="table-wrap"><table><tr><th>الموظف</th><th>الدور</th><th>الفرع</th><th>بريد الدخول</th><th>الحالة</th><th>إجراء</th></tr>
  ${users.map(u=>`<tr><td>${esc(u.username)}</td><td>${C.roleName(u.role)}</td><td>${esc(u.branch||'--')}</td><td>${esc(u.email)}</td><td>${u.archived?'<span class="badge warn">مؤرشف وموقوف</span>':'<span class="badge good">يعمل الآن</span>'}</td>
  <td>${C.isSubscriptionOwner(u,t)?'مالك حساب الاشتراك':u.id===me().id?'حسابك الحالي':u.archived?`<button class="ghost" onclick="setAccountArchived('${u.id}',false)">استعادة وتفعيل</button>`:`<button class="ghost" onclick="setAccountArchived('${u.id}',true)">أرشفة وإيقاف</button>`}</td></tr>`).join('')}
  </table></div></div>`;
}
async function createEmployeeAccount(btn){
  if(guardWrite('users.manage')) return;
  const t=myTenant(), employeeId=$('#acc_employee').value, role=$('#acc_role').value,
    branchId=$('#acc_branch').value, branch=active('branches').find(b=>b.id===branchId)?.name||'',
    email=$('#acc_email').value.trim().toLowerCase(), mobile=$('#acc_mobile').value.trim(), pass=$('#acc_pass').value;
  let emp=employeeId?db.employees.find(e=>e.id===employeeId):null;
  const name=($('#acc_name').value.trim()||emp?.name||'');
  if(!name) return toast('أدخل اسم الموظف أو اختر موظفًا موجودًا');
  if(!email.includes('@')) return toast('أدخل بريد دخول صحيحًا للموظف');
  if(db.users.some(u=>u.email===email)) return toast('هذا البريد مستخدم في حساب آخر؛ لكل موظف بريد دخول مستقل');
  if(!C.isValidSaudiMobile(mobile)) return toast('أدخل رقم جوال سعوديًا صحيحًا للموظف');
  if(pass.length<6) return toast('كلمة المرور الأولية 6 أحرف فأكثر');
  btn.disabled=true; btn.textContent='جارٍ إنشاء الحساب…';
  if(!emp){ emp={id:C.uid('emp'),tenantId:t.id,name,job:C.roleName(role),role,branchId,branch,mobile:C.normalizeSaudiMobile(mobile),email,salary:0,allowances:0,archived:false}; db.employees.push(emp); }
  else { emp.name=name; emp.role=role; emp.job=C.roleName(role); emp.branchId=branchId; emp.branch=branch; emp.mobile=C.normalizeSaudiMobile(mobile); emp.email=email; emp.archived=false; }
  db.users.push({id:C.uid('u'),tenantId:t.id,employeeId:emp.id,username:name,mobile:emp.mobile,email,passHash:await hash(pass),role,branchId,branch,archived:false,subscriptionOwner:false});
  audit('إنشاء حساب موظف '+name+' بدور '+C.roleName(role)+' في '+branch); save(); toast('أُنشئ حساب '+name+' بدور '+C.roleName(role)); render();
}
function setAccountArchived(userId,archived){
  if(guardWrite('users.manage')) return;
  const u=db.users.find(x=>x.id===userId); if(!u||u.id===me().id) return; if(archived&&C.isSubscriptionOwner(u,myTenant())) return toast('لا يمكن أرشفة مالك حساب الاشتراك من داخل النظام');
  confirmDlg(archived?'أرشفة حساب موظف':'استعادة حساب موظف',
    archived?`يُوقف دخول ${u.username} (${C.roleName(u.role)}) وتُؤرشف بياناته دون حذف. متابعة؟`:`يُعاد تفعيل دخول ${u.username} (${C.roleName(u.role)}). متابعة؟`,
    ()=>{ u.archived=archived; const emp=db.employees.find(e=>e.id===u.employeeId); if(emp) emp.archived=archived;
      audit((archived?'أرشفة':'استعادة')+' حساب موظف '+u.username); save(); render(); });
}
function approvePayroll(){
  if(guardWrite('payroll.approve')) return;
  const t=myTenant(), month=new Date().toISOString().slice(0,7);
  if((db.payrollApprovals||[]).some(x=>x.tenantId===t.id&&x.month===month&&!x.archived)) return toast('مسير رواتب هذا الشهر معتمد سابقًا');
  confirmDlg('اعتماد مسير الرواتب','اعتماد مسير رواتب '+month+' ومراجعته من '+me().username+' ('+C.roleName(me().role)+')؟',()=>{
    db.payrollApprovals.push({id:C.uid('pay'),tenantId:t.id,month,approvedBy:me().username,role:me().role,at:new Date().toISOString(),archived:false});
    audit('اعتماد مسير رواتب '+month); save(); toast('اعتُمد مسير الرواتب وسُجل باسمك'); render(); });
}
function tabHr(){ const emps=active('employees'), att=rows('attendance');
  $('#tabbody').innerHTML=accountCard()+crudBlock('employees')+crudBlock('attendance')+crudBlock('leaves')+
  `<div class="card"><h3>مسير الرواتب (من الحضور المسجل)</h3>${emps.length?`<div class="table-wrap"><table><tr><th>العامل</th><th>الأساسي</th><th>البدلات</th><th>غياب</th><th>تأخير</th><th>خصم</th><th>الصافي</th></tr>
${emps.map(e=>{const p=C.payroll(e,att);return `<tr><td>${esc(e.name)}</td><td>${money(p.base)}</td><td>${money(p.allowances)}</td><td>${p.absent}</td><td>${p.late}</td><td>${money(p.deduct)}</td><td><b>${money(p.net)}</b></td></tr>`;}).join('')}</table></div>
<p>الإجمالي الصافي: <b>${money(emps.reduce((s,e)=>s+C.payroll(e,att).net,0))}</b></p>
  ${(()=>{const month=new Date().toISOString().slice(0,7),ap=(db.payrollApprovals||[]).find(x=>x.tenantId===myTenant().id&&x.month===month&&!x.archived);
    return ap?`<p><span class="badge good">معتمد</span> مسير ${month} اعتمده ${esc(ap.approvedBy)} (${C.roleName(ap.role)})</p>`
      :can('payroll.approve')?`<button onclick="approvePayroll()">مراجعة واعتماد مسير رواتب ${month}</button>`:'<p>اعتماد المسير لمالك المتجر أو كبير المحاسبين.</p>';})()}
  `:'<div class="empty">لا عمال بعد</div>'}</div>`; }

/* ---------- التقارير والتصدير ---------- */
function tabReports(){ const inv=active('invoices').filter(i=>i.status!=='returned');
  const byProduct={}; inv.forEach(i=>i.lines.forEach(l=>{byProduct[l.name]=(byProduct[l.name]||0)+l.qty*l.price;}));
  const top=Object.entries(byProduct).sort((a,b)=>b[1]-a[1]).slice(0,10);
  const sales=inv.reduce((s,i)=>s+i.total,0), profit=inv.reduce((s,i)=>s+i.profit,0);
  const exp=active('expenses').reduce((s,e)=>s+(Number(e.amount)||0),0);
  const stockVal=active('products').reduce((s,p)=>s+C.stockOf(rows('stockMoves'),p.id)*(Number(p.cost)||0),0);
  $('#tabbody').innerHTML=`<div class="grid">${[['إجمالي المبيعات شامل الضريبة',money(sales)],['ربح المبيعات بعد استخراج الضريبة',money(profit)],['المصروفات',money(exp)],['صافي تقريبي',money(profit-exp)],['قيمة المخزون بالتكلفة',money(stockVal)],['فواتير',inv.length]].map(([n,v])=>`<div class="card"><h3>${n}</h3><div class="kpi">${v}</div></div>`).join('')}</div>
<div class="card"><h3>أفضل المنتجات مبيعًا (بسعر البيع شامل الضريبة)</h3>${top.length?top.map(([n,v])=>`<p>${esc(n)}: <b>${money(v)}</b></p>`).join(''):'<p>لا مبيعات بعد</p>'}</div>
<div class="card no-print"><h3>تصدير وطباعة</h3>
<button onclick="exportCsv('invoices')">فواتير Excel</button> <button class="ghost" onclick="exportCsv('products')">منتجات Excel</button>
<button class="ghost" onclick="exportCsv('expenses')">مصروفات Excel</button> <button class="ghost" onclick="window.print()">طباعة التقرير</button>
<button class="ghost" onclick="backup()">نسخة احتياطية JSON</button>
<label style="display:block;margin-top:10px">استرجاع نسخة احتياطية <input type="file" accept=".json" onchange="restoreBackup(this)"></label></div>
<div class="card"><h3>سجل التدقيق باسم الموظف ودوره</h3>${rows('audit').slice(-30).reverse().map(a=>`<p>${esc(a.action)} — <b>${esc(a.by)}</b>${a.role?' ('+C.roleName(a.role)+')':''}${a.branch?' · '+esc(a.branch):''}</p>`).join('')||'<p>لا سجل بعد</p>'}</div>`; }
function exportCsv(col){ if(requirePermission('reports.view')) return; const list=rows(col); if(!list.length) return toast('لا بيانات للتصدير');
  const keys=[...new Set(list.flatMap(r=>Object.keys(r)))].filter(k=>!['tenantId','lines'].includes(k));
  const csv=[keys.map(k=>C.csvCell(k)).join(','),...list.map(r=>keys.map(k=>C.csvCell(r[k])).join(','))].join('\n');
  download(col+'-متجري.csv',csv); toast('صُدّر ملف Excel (CSV منسق)'); }
function backup(){ download('نسخة-احتياطية-متجري.json',JSON.stringify(db,null,2),'application/json'); toast('نُزّلت النسخة الاحتياطية'); }
function restoreBackup(input){ const f=input.files[0]; if(!f) return;
  confirmDlg('استرجاع نسخة احتياطية','يستبدل بيانات هذا الجهاز الحالية بالنسخة المختارة؟',async()=>{
    try{ const d=JSON.parse(await f.text()); if(!d.users||!d.tenants) throw 0; db=Object.assign(blankDb(),d); normalizeCustomerRecords(); normalizeSubscriptionOwners(); normalizeSession(); save(); toast('استُرجعت النسخة الاحتياطية'); render(); }
    catch(e){ toast('الملف غير صالح، لم يتغير شيء'); } }); }

/* ---------- ترقية وتجديد ---------- */
function tabUpgrade(){ const t=subscriptionTenant(); if(!t) return go(tenantContext()?'subscriptionUnlock':'login');
  $('#tabbody').innerHTML=`<h3>باقتك الحالية: ${C.plan(t.plan).name}</h3>${expiryNotice()}
<div class="card"><label>كود الخصم (اختياري)</label><input id="up_coupon" autocomplete="off" placeholder="بلا خصم">
<button class="ghost" onclick="applyUpgradeCoupon()">تطبيق الكود</button> <span id="up_msg" class="badge">بلا خصم</span></div>
${planCards('upgradeTo')}<p>الترقية المدفوعة تُسجل طلب تحويل بانتظار اعتماد مالك المنصة، ولا قبض الآن قبل إعلان فتح الدفع وحسمه النظامي. كود خصم 100% يفعّل فورًا.</p>`; }
let upgradeCoupon=null;
async function applyUpgradeCoupon(){ const code=$('#up_coupon').value.trim(), m=$('#up_msg');
  if(!code){upgradeCoupon=null;m.textContent='بلا خصم';return;}
  const c=await findCoupon(code);
  if(!c){upgradeCoupon=null;m.textContent='الكود غير صحيح، بلا خصم';m.className='badge bad';return;}
  upgradeCoupon=c; m.textContent='خصم '+c.percent+'% مطبق'; m.className='badge good'; }
function upgradeTo(planId){ const t=subscriptionTenant(); if(!t) return toast('الترقية والتجديد من حساب اشتراك مالك المتجر فقط'); if(t.demo) return toast('الحساب التجريبي للاختبار فقط، لا تُنفذ ترقية حقيقية منه'); const p=C.plan(planId), price=C.applyCoupon(p.price,upgradeCoupon);
  if(planId===t.plan&&p.price===0) return toast('هذه باقتك الحالية');
  confirmDlg('ترقية / تجديد إلى '+p.name,`المبلغ بعد الخصم ${money(price.final)}${price.final>0?' ويُسجل طلبًا بانتظار اعتماد مالك المنصة':' ويُفعَّل فورًا'}. متابعة؟`,()=>{
    t.plan=planId; t.endsAt=p.days?new Date(Date.now()+p.days*864e5).toISOString().slice(0,10):null;
    t.status=price.final===0?'active':'pending'; if(price.final===0){t.paid=true;t.trialEndsAt=null;} save();
    toast(price.final===0?'فُعّلت باقة '+p.name+' مجانًا بالكود':'سُجل طلب الترقية بانتظار اعتماد المالك'); render(); }); }

/* ---------- الدعم والبريد الداخلي ---------- */
function tabSupport(){ const t=subscriptionTenant(); if(!t) return go(tenantContext()?'subscriptionUnlock':'login'); const msgs=rows('messages').filter(m=>!m.archived);
  $('#tabbody').innerHTML=`<div class="card"><h3>مراسلة مالك المنصة (بريد داخلي)</h3>
<label>الموضوع</label><input id="sup_sub"><label>الرسالة</label><textarea id="sup_body" rows="4"></textarea>
<button onclick="sendSupport()">إرسال داخل النظام</button></div>
${msgs.length?msgs.slice().reverse().map(m=>`<div class="card"><b>${esc(m.fromName)}</b> · ${esc(m.subject)}<p>${esc(m.body)}</p>${m.reply?`<p><span class="badge good">رد المالك:</span> ${esc(m.reply)}</p>`:''}<button class="ghost" onclick="archiveSupportMessage('${m.id}')">أرشفة</button></div>`).join(''):'<div class="empty">لا رسائل بعد</div>'}`; }
function archiveSupportMessage(id){ const t=subscriptionTenant(); if(!t) return toast('الدعم من حساب اشتراك مالك المتجر فقط'); const m=db.messages.find(x=>x.id===id&&x.tenantId===t.id); if(m){m.archived=true;save();render();} }
function sendSupport(){ const t=subscriptionTenant(); if(!t) return toast('الدعم من حساب اشتراك مالك المتجر فقط'); if(t.demo) return toast('الحساب التجريبي للاختبار فقط، لا تُرسل رسائل دعم حقيقية منه'); const u=subscriptionUser(), sub=$('#sup_sub').value.trim(), body=$('#sup_body').value.trim();
  if(!sub||!body) return toast('أدخل الموضوع والرسالة');
  db.messages.push({id:C.uid('m'),tenantId:t.id,fromName:u.username+' — '+t.shop,subject:sub,body,reply:'',archived:false,at:new Date().toISOString()});
  save(); toast('أُرسلت رسالتك لمالك المنصة داخل النظام'); render(); }
render();
