/* متجري المتكامل — محرك منطق نقي قابل للاختبار والنقل لقاعدة مدفوعة لاحقًا */
(function (g) {
  'use strict';
  const R2 = n => Math.round((Number(n) || 0) * 100) / 100;
  const uid = p => (p || 'id') + '_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 9);
  const PLANS = [
    { id: 'free', name: 'مجانية', price: 0, days: 0, branches: 1, users: 2, products: 100, desc: 'فرع واحد وتجربة كاملة للأساسيات' },
    { id: 'growth', name: 'النمو', price: 599, days: 365, branches: 3, users: 10, products: 5000, desc: 'حتى 3 فروع وصيانة وولاء وتقارير' },
    { id: 'pro', name: 'الاحترافية', price: 1199, days: 365, branches: 10, users: 50, products: 50000, desc: 'فروع ومستودعات ورواتب وتقارير متقدمة' }
  ];
  const plan = id => PLANS.find(p => p.id === id) || PLANS[0];

  const ROLES={
    store_owner:{name:'مالك المتجر / المدير',permissions:['*']},
    chief_accountant:{name:'كبير المحاسبين',permissions:['dashboard.view','products.view','customers.view','purchases.view','purchases.manage','finance.view','finance.manage','accounting.approve','service.view','documents.view','documents.manage','hr.view','payroll.view','payroll.approve','reports.view','support.use']},
    accountant:{name:'محاسب',permissions:['dashboard.view','products.view','customers.view','purchases.view','purchases.manage','finance.view','finance.manage','documents.view','reports.view','support.use']},
    cashier:{name:'كاشير',permissions:['dashboard.view','pos.use','products.view','customers.view','support.use']},
    technician:{name:'فني صيانة',permissions:['dashboard.view','products.view','customers.view','service.view','service.manage','support.use']}
  };
  function roleName(role){ return ROLES[role]?.name||'موظف'; }
  function can(role,permission){
    const perms=ROLES[role]?.permissions||[];
    return perms.includes('*')||perms.includes(permission);
  }
  function tabsForRole(role){
    const map={
      dashboard:'dashboard.view',pos:'pos.use',products:'products.view',branches:'branches.manage',
      people:'customers.view',purchases:'purchases.view',finance:'finance.view',service:'service.view',
      loyalty:'settings.manage',documents:'documents.view',hr:'hr.view',reports:'reports.view',
    };
    return Object.keys(map).filter(tab=>can(role,map[tab]));
  }
  function isSubscriptionOwner(user,tenant){
    return !!user&&!!tenant&&!user.archived&&user.tenantId===tenant.id&&user.role==='store_owner'&&(user.subscriptionOwner===true||tenant.subscriptionOwnerUserId===user.id);
  }
  function canSubscriptionLogin(user,tenant){ return isSubscriptionOwner(user,tenant); }
  function canSystemLogin(user,tenantId){
    return !!user&&!user.archived&&user.tenantId===tenantId&&Object.prototype.hasOwnProperty.call(ROLES,user.role);
  }
  function collectionPermission(col,action){
    const map={
      products:['products.view','products.manage'],branches:['branches.manage','branches.manage'],
      warehouses:['branches.manage','branches.manage'],customers:['customers.view','customers.manage'],
      suppliers:['purchases.view','purchases.manage'],purchases:['purchases.view','purchases.manage'],
      expenses:['finance.view','finance.manage'],incomes:['finance.view','finance.manage'],
      serviceOrders:['service.view','service.manage'],warranties:['service.view','service.manage'],
      offers:['settings.manage','settings.manage'],documents:['documents.view','documents.manage'],
      employees:['hr.view','hr.manage'],attendance:['hr.view','hr.manage'],leaves:['hr.view','hr.manage']
    };
    return map[col]?.[action==='manage'?1:0]||'dashboard.view';
  }
  function invoiceTotals(lines, opt) {
    opt = opt || {};
    // سعر البيع المعروض شامل ضريبة القيمة المضافة عند التسجيل؛ تُستخرج منه ولا تُضاف فوقه.
    const subtotal = R2(lines.reduce((s, l) => s + (Number(l.qty) || 0) * (Number(l.price) || 0), 0));
    const cost = R2(lines.reduce((s, l) => s + (Number(l.qty) || 0) * (Number(l.cost) || 0), 0));
    const discount = R2(Math.min(subtotal, Math.max(0, Number(opt.discount) || 0)));
    const loyalty = R2(Math.min(subtotal - discount, Math.max(0, Number(opt.loyaltyRedeem) || 0)));
    const total = R2(subtotal - discount - loyalty);
    const taxRate = Math.max(0, Number(opt.taxRate) || 0);
    const taxable = taxRate ? R2(total / (1 + taxRate / 100)) : total;
    const tax = taxRate ? R2(total - taxable) : 0;
    return { subtotal, cost, discount, loyalty, taxable, taxRate, tax, total, profit: R2(taxable - cost), priceIncludesTax: taxRate > 0 };
  }
  function stockOf(moves, productId, warehouseId) {
    return R2(moves.filter(m => m.productId === productId && (!warehouseId || m.warehouseId === warehouseId) && !m.archived)
      .reduce((s, m) => s + (Number(m.qty) || 0), 0));
  }
  function payroll(emp, att) {
    const base = Number(emp.salary) || 0, allow = Number(emp.allowances) || 0;
    const absent = att.filter(a => a.employeeId === emp.id && a.status === 'absent' && !a.archived).length;
    const late = att.filter(a => a.employeeId === emp.id && a.status === 'late' && !a.archived).length;
    const deduct = R2(base / 30 * absent + base / 30 / 4 * late);
    return { base, allowances: allow, absent, late, deduct, net: R2(base + allow - deduct) };
  }
  function expiryStatus(dateStr, now) {
    if (!dateStr) return { key: 'none', label: 'بلا تاريخ', days: null };
    const days = Math.ceil((new Date(dateStr + 'T00:00:00') - (now || new Date())) / 86400000);
    if (days < 0) return { key: 'expired', label: 'منتهية منذ ' + Math.abs(days) + ' يوم', days };
    if (days <= 30) return { key: 'soon', label: 'تنتهي خلال ' + days + ' يوم', days };
    return { key: 'ok', label: 'سارية (' + days + ' يوم)', days };
  }
  function applyCoupon(price, coupon) {
    if (!coupon) return { price: R2(price), discount: 0, final: R2(price), applied: false };
    const pct = Math.min(100, Math.max(0, Number(coupon.percent) || 0));
    const discount = R2(price * pct / 100);
    return { price: R2(price), discount, final: R2(price - discount), applied: true, percent: pct };
  }
  function trialStatus(t, now) {
    if (!t || !t.trialEndsAt || t.status === 'active' && t.paid) return { key: 'none', days: null, expired: false };
    const ms = new Date(t.trialEndsAt) - (now || new Date());
    const days = Math.ceil(ms / 86400000);
    if (ms <= 0) return { key: 'expired', days: 0, expired: true };
    return { key: days <= 3 ? 'ending' : 'active', days, expired: false };
  }
  function loyaltyEarn(total, rate) { return Math.floor((Number(total) || 0) * (Number(rate) || 0) / 100); }
  function loyaltyReturnAdjustment(invoice, fallbackRate) {
    invoice = invoice || {};
    const redeemed = Math.max(0, Number(invoice.loyaltyRedeemed != null ? invoice.loyaltyRedeemed : invoice.loyalty) || 0);
    const earned = invoice.loyaltyEarned != null
      ? Math.max(0, Number(invoice.loyaltyEarned) || 0)
      : loyaltyEarn(invoice.total, invoice.loyaltyRate != null ? invoice.loyaltyRate : fallbackRate);
    return { redeemed, earned, net: redeemed - earned };
  }
  function reverseLoyaltyOnReturn(customer, invoice, fallbackRate) {
    if (!customer) return null;
    const adj = loyaltyReturnAdjustment(invoice, fallbackRate);
    customer.points = Math.max(0, (Number(customer.points) || 0) + adj.net);
    return adj;
  }
  function tenantRows(rows, tenantId) { return (rows || []).filter(r => r.tenantId === tenantId); }
  function margin(price, cost, taxRate) { price = Number(price) || 0; cost = Number(cost) || 0; const rate = taxRate == null ? 15 : Math.max(0, Number(taxRate) || 0); const net = rate ? R2(price / (1 + rate / 100)) : price; const tax = R2(price - net); return { price, net, tax, taxRate: rate, profit: R2(net - cost), pct: net ? R2((net - cost) / net * 100) : 0 }; }
  function normalizeSaudiMobile(m) {
    let d = String(m || '').trim()
      .replace(/[٠-٩]/g, c => '٠١٢٣٤٥٦٧٨٩'.indexOf(c))
      .replace(/[۰-۹]/g, c => '۰۱۲۳۴۵۶۷۸۹'.indexOf(c))
      .replace(/[\s\-()]/g, '');
    if (d.startsWith('00966')) d = '+' + d.slice(2);
    else if (d.startsWith('966')) d = '+' + d;
    else if (d.startsWith('05')) d = '+966' + d.slice(1);
    return /^\+9665\d{8}$/.test(d) ? d : '';
  }
  function validMobile(m) { return !!normalizeSaudiMobile(m); }
  function customerMobileKey(m) { return normalizeSaudiMobile(m); }
  function findCustomerByMobile(customers, tenantId, mobile) {
    const key = customerMobileKey(mobile);
    if (!key) return null;
    return (customers || []).find(c => c.tenantId === tenantId && (c.mobileKey === key || customerMobileKey(c.mobile) === key)) || null;
  }
  function ensureCustomerByMobile(customers, opt) {
    opt = opt || {};
    const key = customerMobileKey(opt.mobile);
    if (!key) return { ok: false, error: 'invalid_mobile', customer: null, created: false };
    const existing = findCustomerByMobile(customers, opt.tenantId, key);
    if (existing) {
      existing.mobile = key; existing.mobileKey = key;
      if (opt.consent) { existing.loyaltyMember = true; existing.loyaltyConsentAt = existing.loyaltyConsentAt || opt.at || new Date().toISOString(); }
      if (opt.name && (!existing.name || existing.name === 'عميل ولاء')) existing.name = String(opt.name).trim();
      return { ok: true, customer: existing, created: false, duplicatePrevented: true };
    }
    if (!opt.consent) return { ok: false, error: 'consent_required', customer: null, created: false };
    const customer = {
      id: opt.id || ('cust_' + String(opt.tenantId || 'tenant').replace(/[^A-Za-z0-9_-]/g, '_') + '_' + key.slice(1)),
      tenantId: opt.tenantId, archived: false,
      name: String(opt.name || '').trim() || 'عميل ولاء',
      mobile: key, mobileKey: key, creditLimit: Number(opt.creditLimit) || 0,
      points: Number(opt.points) || 0, loyaltyMember: true,
      loyaltyConsentAt: opt.at || new Date().toISOString()
    };
    if (opt.demo) customer.demo = true;
    customers.push(customer);
    return { ok: true, customer, created: true, duplicatePrevented: false };
  }

  function normalizeDigits(v) {
    return String(v ?? '').trim()
      .replace(/[٠-٩]/g, c => '٠١٢٣٤٥٦٧٨٩'.indexOf(c))
      .replace(/[۰-۹]/g, c => '۰۱۲۳۴۵۶۷۸۹'.indexOf(c))
      .replace(/[\s\-]/g, '');
  }
  function validVatNumber(v) { return /^3\d{13}3$/.test(normalizeDigits(v)); }
  function validCrNumber(v) { return /^\d{10}$/.test(normalizeDigits(v)); }
  function utf8Bytes(str) {
    const out=[];
    for (const ch of String(str ?? '')) {
      let cp=ch.codePointAt(0);
      if (cp<0x80) out.push(cp);
      else if (cp<0x800) out.push(0xc0|(cp>>6),0x80|(cp&63));
      else if (cp<0x10000) out.push(0xe0|(cp>>12),0x80|((cp>>6)&63),0x80|(cp&63));
      else out.push(0xf0|(cp>>18),0x80|((cp>>12)&63),0x80|((cp>>6)&63),0x80|(cp&63));
    }
    return out;
  }
  function bytesToBase64(bytes) {
    const chars='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
    let out='';
    for (let i=0;i<bytes.length;i+=3) {
      const a=bytes[i], b=i+1<bytes.length?bytes[i+1]:0, c=i+2<bytes.length?bytes[i+2]:0;
      out+=chars[a>>2]+chars[((a&3)<<4)|(b>>4)]+(i+1<bytes.length?chars[((b&15)<<2)|(c>>6)]:'=')+(i+2<bytes.length?chars[c&63]:'=');
    }
    return out;
  }
  function base64ToBytes(b64) {
    const chars='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
    const clean=String(b64||'').replace(/=+$/,'');
    const out=[]; let acc=0,bits=0;
    for (const ch of clean) { const v=chars.indexOf(ch); if(v<0) throw new Error('invalid_base64'); acc=(acc<<6)|v; bits+=6; if(bits>=8){ bits-=8; out.push((acc>>bits)&255); } }
    return out;
  }
  function utf8Decode(bytes) {
    let out='';
    for(let i=0;i<bytes.length;){
      const a=bytes[i++];
      if(a<0x80) out+=String.fromCodePoint(a);
      else if((a&0xe0)===0xc0) out+=String.fromCodePoint(((a&31)<<6)|(bytes[i++]&63));
      else if((a&0xf0)===0xe0) out+=String.fromCodePoint(((a&15)<<12)|((bytes[i++]&63)<<6)|(bytes[i++]&63));
      else out+=String.fromCodePoint(((a&7)<<18)|((bytes[i++]&63)<<12)|((bytes[i++]&63)<<6)|(bytes[i++]&63));
    }
    return out;
  }
  // ZATCA Phase 1 QR: TLV tags 1..5, UTF-8 values, then Base64.
  function zatcaTlvBase64(fields) {
    fields=fields||{};
    const values=[fields.sellerName,normalizeDigits(fields.vatNumber),fields.timestamp,
      R2(fields.total).toFixed(2),R2(fields.vatTotal).toFixed(2)];
    if(!values[0]||!validVatNumber(values[1])||!values[2]) return '';
    const bytes=[];
    values.forEach((value,i)=>{ const b=utf8Bytes(value); if(b.length>255) throw new Error('zatca_tlv_value_too_long'); bytes.push(i+1,b.length,...b); });
    return bytesToBase64(bytes);
  }
  function decodeZatcaTlv(base64) {
    const bytes=base64ToBytes(base64), out={};
    for(let i=0;i<bytes.length;){ const tag=bytes[i++], len=bytes[i++]; out[tag]=utf8Decode(bytes.slice(i,i+len)); i+=len; }
    return out;
  }

  function taxStatus(tenant) {
    const vatNumber=normalizeDigits(tenant?.vatNumber||'');
    const registered=validVatNumber(vatNumber);
    return {
      registered, vatNumber, mandatory:registered,
      rate:registered?15:0,
      label:registered?'مسجل في ضريبة القيمة المضافة — الضريبة إجبارية 15% تُستخرج من سعر البيع الشامل ولا يمكن إيقافها':'غير مسجل برقم ضريبي صحيح — لا تُستخدم الضريبة ولا يمكن تفعيلها يدويًا'
    };
  }
  function effectiveTaxRate(tenant) { return taxStatus(tenant).rate; }
  function sellerSnapshot(tenant, branch) {
    tenant=tenant||{}; branch=branch||{};
    return {
      name:String(branch.legalName||tenant.legalName||tenant.shop||'').trim(),
      address:String(branch.address||tenant.address||'').trim(),
      commercialRegister:normalizeDigits(branch.commercialRegister||tenant.commercialRegister||''),
      vatNumber:normalizeDigits(tenant.vatNumber||'')
    };
  }
  function simplifiedInvoiceModel(tenant, invoice, branch) {
    tenant=tenant||{}; invoice=invoice||{};
    const seller={
      name:String(invoice.sellerName||sellerSnapshot(tenant,branch).name||'').trim(),
      address:String(invoice.sellerAddress||sellerSnapshot(tenant,branch).address||'').trim(),
      commercialRegister:normalizeDigits(invoice.sellerCommercialRegister||sellerSnapshot(tenant,branch).commercialRegister),
      vatNumber:normalizeDigits(invoice.sellerVatNumber||sellerSnapshot(tenant,branch).vatNumber)
    };
    const taxRegistered=validVatNumber(seller.vatNumber);
    const missing=[];
    if(!seller.name) missing.push('اسم المنشأة');
    if(taxRegistered&&!seller.address) missing.push('عنوان المنشأة');
    if(taxRegistered&&!validCrNumber(seller.commercialRegister)) missing.push('رقم سجل تجاري صحيح من 10 أرقام');
    if(!invoice.number) missing.push('رقم الفاتورة التسلسلي');
    if(!invoice.at) missing.push('تاريخ ووقت الإصدار');
    const isCreditNote=invoice.documentType==='credit-note'||invoice.status==='returned';
    const timestamp=invoice.at?new Date(invoice.at).toISOString().replace(/\.\d{3}Z$/,'Z'):'';
    const total=R2(invoice.total);
    const taxable=taxRegistered?R2(total/1.15):total;
    const tax=taxRegistered?R2(total-taxable):0;
    const qrPayload=!taxRegistered||!seller.name?'':zatcaTlvBase64({
      sellerName:seller.name,vatNumber:seller.vatNumber,timestamp,total,vatTotal:tax
    });
    const paid=invoice.paidAmount!=null?R2(invoice.paidAmount):(invoice.payment==='آجل'?0:R2(invoice.total));
    return {
      title:isCreditNote?(taxRegistered?'إشعار دائن مبسط':'إشعار مرتجع'):(taxRegistered?'فاتورة ضريبية مبسطة':'فاتورة بيع'),
      documentType:isCreditNote?'credit-note':(taxRegistered?'simplified-tax-invoice':'sales-invoice'),
      taxRegistered,taxMandatory:taxRegistered,
      number:isCreditNote?(invoice.returnNumber||('CN-'+String(invoice.number||'').replace(/^INV-/,'') )):invoice.number,
      originalNumber:isCreditNote?invoice.number:'',
      issuedAt:timestamp,seller,branch:invoice.branch||branch?.name||'',
      customer:{name:invoice.customerName||'',mobile:invoice.customerMobileKey||invoice.customerMobile||'',vatNumber:normalizeDigits(invoice.customerVatNumber||''),address:invoice.customerAddress||''},
      lines:(invoice.lines||[]).map(l=>({...l,lineGross:R2((Number(l.qty)||0)*(Number(l.price)||0)),lineNet:R2((Number(l.qty)||0)*(Number(l.price)||0))})),
      subtotal:R2(invoice.subtotal),discount:R2(invoice.discount),loyalty:R2(invoice.loyalty),
      taxable,taxRate:taxRegistered?15:0,tax,total,priceIncludesTax:taxRegistered,
      payment:invoice.payment||'',paid,remaining:R2(Math.max(0,R2(invoice.total)-paid)),change:R2(Math.max(0,paid-R2(invoice.total))),
      qrPayload,missing,complete:missing.length===0,demo:!!tenant.demo
    };
  }
  function validPassword(p) { return typeof p === 'string' && p.length >= 8 && /[A-Za-z\u0600-\u06FF]/.test(p) && /\d/.test(p); }
  function csvCell(v){ let s=String(v??''); if(/^[=+\-@\t\r]/.test(s)) s="'"+s; return '"'+s.replace(/"/g,'""')+'"'; }
  function parseCsv(text){ const rows=[]; let row=[],cell='',q=false; text=String(text||'').replace(/^\uFEFF/,'');
    for(let i=0;i<text.length;i++){ const c=text[i];
      if(q){ if(c==='"'){ if(text[i+1]==='"'){cell+='"';i++;} else q=false; } else cell+=c; }
      else if(c==='"') q=true;
      else if(c===','){ row.push(cell.trim()); cell=''; }
      else if(c==='\n'){ row.push(cell.trim()); if(row.some(x=>x!=='')) rows.push(row); row=[]; cell=''; }
      else if(c!=='\r') cell+=c; }
    row.push(cell.trim()); if(row.some(x=>x!=='')) rows.push(row); return rows; }
  function planLimit(planId,key){ const p=plan(planId); return Number(p[key])||0; }

  const DEMO = { tenantId:'demo_tenant', userId:'demo_user', email:'demo@retail-manager.test', password:'Demo1234', username:'حسين — حساب تجريبي', shop:'متجر تجريبي — للاختبار فقط' };
  function buildDemoData(nowIso){
    const now=nowIso||new Date().toISOString(), day=864e5, d=n=>new Date(new Date(now).getTime()+n*day).toISOString(), date=n=>d(n).slice(0,10);
    const T=DEMO.tenantId, base={tenantId:T,archived:false,demo:true};
    const branches=[{...base,id:'demo_branch_main',name:'الفرع الرئيسي التجريبي',city:'الأحساء',phone:'0500000001',address:'الأحساء — عنوان تجريبي للاختبار فقط',commercialRegister:'2050000001'},{...base,id:'demo_branch_2',name:'فرع المبرز التجريبي',city:'المبرز',phone:'0500000002',address:'المبرز — عنوان تجريبي للاختبار فقط',commercialRegister:'2050000002'}];
    const warehouses=[{...base,id:'demo_wh_main',name:'المستودع الرئيسي التجريبي',branch:branches[0].name},{...base,id:'demo_wh_2',name:'مستودع فرع المبرز التجريبي',branch:branches[1].name}];
    const productDefs=[
      ['سماعات بلوتوث تجريبية','628000000001','إلكترونيات',199,120,40,5,12],['شاحن سريع تجريبي','628000000002','إلكترونيات',79,38,80,10,6],
      ['كيبل USB-C تجريبي','628000000003','إلكترونيات',35,14,120,15,3],['حافظة جوال تجريبية','628000000004','إكسسوارات',49,18,65,10,0],
      ['مكيف سبليت تجريبي','628000000005','تكييف',2499,1900,8,2,24],['ثلاجة تجريبية','628000000006','أجهزة منزلية',3299,2600,5,1,24],
      ['غسالة تجريبية','628000000007','أجهزة منزلية',1899,1450,7,2,24],['خلاط تجريبي','628000000008','مطبخ',299,185,25,4,12],
      ['قهوة مختصة تجريبية','628000000009','مواد غذائية',65,40,50,8,0],['تمر سكري تجريبي','628000000010','مواد غذائية',55,32,70,10,0],
      ['عطر تجريبي','628000000011','عناية',149,82,30,5,0],['خدمة تركيب تجريبية','628000000012','خدمات',250,90,999,0,12]];
    const products=productDefs.map((x,i)=>({...base,id:'demo_product_'+(i+1),name:x[0],barcode:x[1],category:x[2],price:x[3],cost:x[4],minStock:x[6],warrantyMonths:x[7]}));
    const stockMoves=[];
    productDefs.forEach((x,i)=>{ const main=Math.ceil(x[5]*0.75), second=x[5]-main;
      stockMoves.push({...base,id:'demo_stock_open_'+(i+1),productId:products[i].id,warehouseId:warehouses[0].id,qty:main,type:'كمية افتتاحية تجريبية',at:d(-20)});
      if(second) stockMoves.push({...base,id:'demo_stock_open2_'+(i+1),productId:products[i].id,warehouseId:warehouses[1].id,qty:second,type:'كمية افتتاحية تجريبية',at:d(-20)}); });
    const customers=[
      {...base,id:'demo_customer_1',name:'عميل تجريبي — أبو فهد',mobile:'+966500000011',mobileKey:'+966500000011',loyaltyMember:true,creditLimit:5000,points:180},
      {...base,id:'demo_customer_2',name:'عميلة تجريبية — أم سارة',mobile:'+966500000012',mobileKey:'+966500000012',loyaltyMember:true,creditLimit:3000,points:95},
      {...base,id:'demo_customer_3',name:'عميل تجريبي — شركة الأفق',mobile:'+966500000013',mobileKey:'+966500000013',loyaltyMember:true,creditLimit:20000,points:420}];
    const suppliers=[
      {...base,id:'demo_supplier_1',name:'مورد إلكترونيات تجريبي',mobile:'0500000021',terms:'30 يومًا'},
      {...base,id:'demo_supplier_2',name:'مورد أجهزة منزلية تجريبي',mobile:'0500000022',terms:'45 يومًا'},
      {...base,id:'demo_supplier_3',name:'مورد مواد غذائية تجريبي',mobile:'0500000023',terms:'15 يومًا'}];
    const purchases=[
      {...base,id:'demo_purchase_1',supplier:suppliers[0].name,product:products[0].name,qty:40,amount:4800,due:date(10),status:'غير مسددة'},
      {...base,id:'demo_purchase_2',supplier:suppliers[1].name,product:products[4].name,qty:8,amount:15200,due:date(25),status:'مسددة جزئيًا'},
      {...base,id:'demo_purchase_3',supplier:suppliers[2].name,product:products[8].name,qty:50,amount:2000,due:date(-3),status:'مسددة'}];
    const shifts=[
      {...base,id:'demo_shift_closed',status:'closed',openingCash:500,openedAt:d(-1),closedAt:d(-1),counted:807,expected:807},
      {...base,id:'demo_shift_open',status:'open',openingCash:700,openedAt:now}];
    function invoice(n,customer,payment,lines,opt){
      opt=opt||{}; const totals=invoiceTotals(lines,{discount:opt.discount||0,loyaltyRedeem:opt.loyalty||0,taxRate:15});
      return {...base,id:'demo_invoice_'+n,number:'DEMO-INV-'+(1000+n),documentType:'simplified-tax-invoice',sellerName:'متجر تجريبي — للاختبار فقط',sellerAddress:branches[0].address,sellerCommercialRegister:branches[0].commercialRegister,sellerVatNumber:'300000000000003',branch:branches[0].name,branchId:branches[0].id,warehouseId:warehouses[0].id,paidAmount:payment==='آجل'?0:totals.total,
        customerId:customer?customer.id:'',customerName:customer?customer.name:'',customerMobile:customer?customer.mobileKey:'',customerMobileKey:customer?customer.mobileKey:'',payment,lines,...totals,loyaltyRedeemed:totals.loyalty,loyaltyEarned:customer?loyaltyEarn(totals.total,2):0,loyaltyRate:2,status:opt.status||'sold',shiftId:opt.shiftId||shifts[0].id,at:d(opt.days||-1)};
    }
    const line=(i,qty)=>({productId:products[i].id,name:products[i].name,price:products[i].price,cost:products[i].cost,qty});
    const invoices=[
      invoice(1,customers[0],'نقدي',[line(0,1),line(1,2)],{discount:20,loyalty:30,shiftId:shifts[0].id,days:-1}),
      invoice(2,customers[1],'شبكة',[line(7,1),line(8,2)],{shiftId:shifts[0].id,days:-1}),
      invoice(3,customers[2],'آجل',[line(4,1),line(11,1)],{discount:100,shiftId:shifts[1].id,days:0}),
      invoice(4,customers[0],'نقدي',[line(3,1)],{status:'returned',shiftId:shifts[0].id,days:-2})];
    invoices.forEach(inv=>inv.lines.forEach((l,i)=>{
      stockMoves.push({...base,id:'demo_stock_sale_'+inv.id+'_'+i,productId:l.productId,warehouseId:inv.warehouseId,qty:-l.qty,type:'بيع تجريبي '+inv.number,at:inv.at});
      if(inv.status==='returned') stockMoves.push({...base,id:'demo_stock_return_'+inv.id+'_'+i,productId:l.productId,warehouseId:inv.warehouseId,qty:l.qty,type:'مرتجع تجريبي '+inv.number,at:inv.at});
    }));
    const expenses=[
      {...base,id:'demo_expense_1',name:'إيجار محل تجريبي',amount:3500,date:date(-5),category:'إيجار'},
      {...base,id:'demo_expense_2',name:'كهرباء وماء تجريبي',amount:620,date:date(-4),category:'مرافق'},
      {...base,id:'demo_expense_3',name:'تسويق تجريبي',amount:450,date:date(-2),category:'تسويق'}];
    const incomes=[
      {...base,id:'demo_income_1',name:'إيراد تركيب تجريبي',amount:750,date:date(-3)},
      {...base,id:'demo_income_2',name:'إيراد صيانة تجريبي',amount:420,date:date(-1)}];
    const serviceOrders=[
      {...base,id:'demo_service_1',customer:customers[0].name,device:'مكيف سبليت تجريبي',type:'تركيب',technician:'فني تجريبي — سالم',parts:'نحاس وعازل تجريبي',labor:250,partsCost:90,status:'قيد العمل',due:date(1)},
      {...base,id:'demo_service_2',customer:customers[1].name,device:'ثلاجة تجريبية',type:'صيانة',technician:'فنية تجريبية — نورة',parts:'مروحة تجريبية',labor:180,partsCost:75,status:'بانتظار قطعة',due:date(3)},
      {...base,id:'demo_service_3',customer:customers[2].name,device:'غسالة تجريبية',type:'ضمان',technician:'فني تجريبي — سالم',parts:'مضخة تجريبية',labor:0,partsCost:140,status:'منجز',due:date(-1)}];
    const warranties=[
      {...base,id:'demo_warranty_1',customer:customers[2].name,product:products[4].name,serial:'DEMO-SN-001',starts:date(0),ends:date(730),provider:'ضمان وكيل تجريبي'},
      {...base,id:'demo_warranty_2',customer:customers[0].name,product:products[0].name,serial:'DEMO-SN-002',starts:date(-1),ends:date(365),provider:'ضمان محل تجريبي'}];
    const offers=[
      {...base,id:'demo_offer_1',name:'عرض تجريبي 10٪',code:'DEMO10',percent:10,ends:date(30)},
      {...base,id:'demo_offer_2',name:'عرض تجريبي 20٪',code:'DEMO20',percent:20,ends:date(14)}];
    const documents=[
      {...base,id:'demo_doc_1',name:'سجل تجاري تجريبي',number:'DEMO-CR-001',issuer:'جهة تجريبية',expiry:date(180)},
      {...base,id:'demo_doc_2',name:'رخصة بلدية تجريبية',number:'DEMO-MUN-001',issuer:'جهة تجريبية',expiry:date(20)},
      {...base,id:'demo_doc_3',name:'شهادة سلامة تجريبية',number:'DEMO-SAF-001',issuer:'جهة تجريبية',expiry:date(-5)}];
    const employees=[
      {...base,id:'demo_employee_owner',name:'مالك المتجر التجريبي — حسين',job:'مالك المتجر / المدير',role:'store_owner',branchId:branches[0].id,branch:branches[0].name,mobile:'0500000000',email:DEMO.email,salary:0,allowances:0,docExpiry:date(365)},
      {...base,id:'demo_employee_chief',name:'كبيرة المحاسبين التجريبية — سارة',job:'كبير المحاسبين',role:'chief_accountant',branchId:branches[0].id,branch:branches[0].name,mobile:'0500000034',email:'chief@retail-manager.test',salary:9000,allowances:1000,docExpiry:date(300)},
      {...base,id:'demo_employee_accountant',name:'محاسبة تجريبية — ريم',job:'محاسب',role:'accountant',branchId:branches[0].id,branch:branches[0].name,mobile:'0500000033',email:'accountant@retail-manager.test',salary:5000,allowances:600,docExpiry:date(300)},
      {...base,id:'demo_employee_1',name:'كاشير تجريبي — خالد',job:'كاشير',role:'cashier',branchId:branches[0].id,branch:branches[0].name,mobile:'0500000031',email:'cashier@retail-manager.test',salary:3500,allowances:500,docExpiry:date(240)},
      {...base,id:'demo_employee_2',name:'فني تجريبي — سالم',job:'فني صيانة وتركيب',role:'technician',branchId:branches[0].id,branch:branches[0].name,mobile:'0500000032',email:'technician@retail-manager.test',salary:4500,allowances:700,docExpiry:date(90)}];
    const attendance=[];
    employees.forEach((e,i)=>{ attendance.push({...base,id:'demo_att_'+(i+1)+'_1',employeeId:e.id,employeeName:e.name,date:date(-2),status:'present'});
      attendance.push({...base,id:'demo_att_'+(i+1)+'_2',employeeId:e.id,employeeName:e.name,date:date(-1),status:i===0?'late':i===1?'absent':'present'}); });
    const leaves=[{...base,id:'demo_leave_1',employeeName:employees[4].name,from:date(7),to:date(9),type:'سنوية'}];
    const messages=[{...base,id:'demo_message_1',fromName:'نظام تجريبي',subject:'رسالة دعم تجريبية',body:'هذه رسالة موسومة للاختبار فقط.',reply:'',at:now}];
    const audit=[{...base,id:'demo_audit_1',action:'إنشاء متجر تجريبي موسوم',by:DEMO.username,at:now}];
    return {tenant:{id:T,subscriptionOwnerUserId:DEMO.userId,shop:DEMO.shop,plan:'pro',status:'active',paid:true,paidAmount:0,trialEndsAt:null,endsAt:date(365),createdAt:now,promo:false,taxRate:15,loyaltyRate:2,demo:true,legalName:'متجر تجريبي — للاختبار فقط',address:branches[0].address,commercialRegister:branches[0].commercialRegister,vatNumber:'300000000000003'},
      user:{id:DEMO.userId,tenantId:T,employeeId:'demo_employee_owner',username:DEMO.username,mobile:'0500000000',email:DEMO.email,role:'store_owner',branchId:branches[0].id,branch:branches[0].name,archived:false,demo:true,subscriptionOwner:true},
      users:[
        {id:DEMO.userId,tenantId:T,employeeId:'demo_employee_owner',username:DEMO.username,mobile:'0500000000',email:DEMO.email,role:'store_owner',branchId:branches[0].id,branch:branches[0].name,archived:false,demo:true,subscriptionOwner:true},
        {id:'demo_user_chief',tenantId:T,employeeId:'demo_employee_chief',username:'كبيرة المحاسبين التجريبية — سارة',mobile:'0500000034',email:'chief@retail-manager.test',role:'chief_accountant',branchId:branches[0].id,branch:branches[0].name,archived:false,demo:true},
        {id:'demo_user_accountant',tenantId:T,employeeId:'demo_employee_accountant',username:'محاسبة تجريبية — ريم',mobile:'0500000033',email:'accountant@retail-manager.test',role:'accountant',branchId:branches[0].id,branch:branches[0].name,archived:false,demo:true},
        {id:'demo_user_cashier',tenantId:T,employeeId:'demo_employee_1',username:'كاشير تجريبي — خالد',mobile:'0500000031',email:'cashier@retail-manager.test',role:'cashier',branchId:branches[0].id,branch:branches[0].name,archived:false,demo:true},
        {id:'demo_user_technician',tenantId:T,employeeId:'demo_employee_2',username:'فني تجريبي — سالم',mobile:'0500000032',email:'technician@retail-manager.test',role:'technician',branchId:branches[0].id,branch:branches[0].name,archived:false,demo:true}
      ],
      branches,warehouses,products,stockMoves,customers,suppliers,invoices,purchases,expenses,incomes,serviceOrders,warranties,offers,documents,employees,attendance,leaves,shifts,messages,audit};
  }
  const api = { DEMO, ROLES, roleName, can, tabsForRole, isSubscriptionOwner, canSubscriptionLogin, canSystemLogin, collectionPermission, buildDemoData, csvCell, parseCsv, planLimit, R2, uid, PLANS, plan, invoiceTotals, stockOf, payroll, expiryStatus, applyCoupon, loyaltyEarn, loyaltyReturnAdjustment, reverseLoyaltyOnReturn, tenantRows, margin, trialStatus, normalizeSaudiMobile, customerMobileKey, findCustomerByMobile, ensureCustomerByMobile, validMobile, validPassword, normalizeDigits, validVatNumber, validCrNumber, taxStatus, effectiveTaxRate, zatcaTlvBase64, decodeZatcaTlv, sellerSnapshot, simplifiedInvoiceModel, VERSION: '1.9.1' };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else g.RetailCore = api;
})(typeof window !== 'undefined' ? window : globalThis);
