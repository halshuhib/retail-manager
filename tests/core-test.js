const C=require('../core.js'); const assert=require('assert');
// فاتورة: بيع وخصم ونقاط وضريبة وربح
let t=C.invoiceTotals([{qty:2,price:100,cost:60},{qty:1,price:50,cost:30}],{discount:25,loyaltyRedeem:10,taxRate:15});
assert.strictEqual(t.subtotal,250); assert.strictEqual(t.taxable,186.96); assert.strictEqual(t.tax,28.04);
assert.strictEqual(t.total,215); assert.strictEqual(t.profit,36.96); assert.strictEqual(t.priceIncludesTax,true);
let headphones=C.invoiceTotals([{qty:1,price:199,cost:120}],{taxRate:15});
assert.deepStrictEqual([headphones.total,headphones.taxable,headphones.tax],[199,173.04,25.96]);
// مخزون وتحويل ومرتجع
let moves=[{productId:'p1',warehouseId:'w1',qty:20},{productId:'p1',warehouseId:'w1',qty:-3},{productId:'p1',warehouseId:'w2',qty:5},{productId:'p1',warehouseId:'w1',qty:1}];
assert.strictEqual(C.stockOf(moves,'p1'),23); assert.strictEqual(C.stockOf(moves,'p1','w1'),18);
// رواتب مع غياب وتأخير
let p=C.payroll({id:'e1',salary:3000,allowances:500},[{employeeId:'e1',status:'absent'},{employeeId:'e1',status:'late'},{employeeId:'e1',status:'present'}]);
assert.strictEqual(p.deduct,125); assert.strictEqual(p.net,3375);
// انتهاء وثائق
assert.strictEqual(C.expiryStatus('2026-12-20',new Date('2026-12-18')).key,'soon');
assert.strictEqual(C.expiryStatus('2026-12-01',new Date('2026-12-18')).key,'expired');
// كوبون مالك 100% وبلا خصم افتراضيًا
assert.strictEqual(C.applyCoupon(1199,null).final,1199);
assert.strictEqual(C.applyCoupon(1199,{percent:100}).final,0);
// ولاء وعزل tenants
assert.strictEqual(C.loyaltyEarn(215,1),2);
assert.strictEqual(C.tenantRows([{tenantId:'a'},{tenantId:'b'}],'a').length,1);
// تحقق جوال وكلمة مرور
assert.ok(C.validMobile('0512345678')&&C.validMobile('+966512345678')&&!C.validMobile('123'));
assert.ok(C.validPassword('abc12345')&&!C.validPassword('abcdefgh'));
// تجربة 14 يومًا: نشطة، قاربت، منتهية، وكود مالك مدفوع لا تجربة
let now=new Date('2026-12-18T10:00:00');
assert.strictEqual(C.trialStatus({trialEndsAt:'2027-01-01T10:00:00',status:'active'},now).days,14);
assert.strictEqual(C.trialStatus({trialEndsAt:'2026-12-20T10:00:00',status:'active'},now).key,'ending');
assert.strictEqual(C.trialStatus({trialEndsAt:'2026-12-18T09:00:00',status:'active'},now).expired,true);
assert.strictEqual(C.trialStatus({trialEndsAt:null,status:'active',paid:true},now).key,'none');
// CSV: تحليل وحماية حقن صيغ وحدود باقة
let parsed=C.parseCsv('الاسم,الباركود,السعر\n"منتج, خاص",6281,100\n=SUM(A1),6282,50');
assert.strictEqual(parsed.length,3); assert.strictEqual(parsed[1][0],'منتج, خاص');
assert.strictEqual(C.csvCell('=SUM(A1)'),'\"\'=SUM(A1)\"');
assert.strictEqual(C.planLimit('growth','branches'),3); assert.strictEqual(C.planLimit('free','products'),100);
assert.strictEqual(C.VERSION,'1.9.1');

// الجوال مفتاح أساسي موحّد: صيغ متعددة لعميل واحد، وموافقة قبل الحفظ
assert.strictEqual(C.normalizeSaudiMobile('0500000011'),'+966500000011');
assert.strictEqual(C.normalizeSaudiMobile('+966 50 000 0011'),'+966500000011');
assert.strictEqual(C.normalizeSaudiMobile('00966500000011'),'+966500000011');
assert.strictEqual(C.normalizeSaudiMobile('٠٥٠٠٠٠٠٠١١'),'+966500000011');
assert.strictEqual(C.normalizeSaudiMobile('۰۵۰۰۰۰۰۰۱۱'),'+966500000011');
assert.strictEqual(C.normalizeSaudiMobile('123'),'');
let loyaltyCustomers=[];
let refused=C.ensureCustomerByMobile(loyaltyCustomers,{tenantId:'shop1',mobile:'0551234567',consent:false});
assert.strictEqual(refused.ok,false); assert.strictEqual(loyaltyCustomers.length,0);
let joined=C.ensureCustomerByMobile(loyaltyCustomers,{tenantId:'shop1',mobile:'٠٥٥١٢٣٤٥٦٧',name:'',consent:true});
assert.strictEqual(joined.created,true); assert.strictEqual(joined.customer.mobileKey,'+966551234567');
assert.strictEqual(joined.customer.name,'عميل ولاء');
let duplicate=C.ensureCustomerByMobile(loyaltyCustomers,{tenantId:'shop1',mobile:'+966551234567',name:'اسم آخر',consent:true});
assert.strictEqual(duplicate.created,false); assert.strictEqual(duplicate.duplicatePrevented,true);
assert.strictEqual(loyaltyCustomers.length,1);
assert.strictEqual(C.findCustomerByMobile(loyaltyCustomers,'shop1','0551234567').id,joined.customer.id);
assert.strictEqual(C.findCustomerByMobile(loyaltyCustomers,'shop2','0551234567'),null);
let otherShop=C.ensureCustomerByMobile(loyaltyCustomers,{tenantId:'shop2',mobile:'0551234567',consent:true});
assert.strictEqual(otherShop.created,true); assert.strictEqual(loyaltyCustomers.length,2);
// عميل جديد يكسب ثم يستبدل ثم يُرجع فتعود نقاطه
let newCust=joined.customer;
let earnTotals=C.invoiceTotals([{qty:2,price:100,cost:60}],{taxRate:15});
newCust.points+=C.loyaltyEarn(earnTotals.total,2);
assert.strictEqual(newCust.points,4);
let redeemTotals=C.invoiceTotals([{qty:1,price:100,cost:60}],{loyaltyRedeem:4,taxRate:15});
let redeemEarned=C.loyaltyEarn(redeemTotals.total,2);
newCust.points=Math.max(0,newCust.points-redeemTotals.loyalty)+redeemEarned;
assert.strictEqual(newCust.points,1);
let returnAdj=C.reverseLoyaltyOnReturn(newCust,{loyaltyRedeemed:redeemTotals.loyalty,loyaltyEarned:redeemEarned},2);
assert.deepStrictEqual(returnAdj,{redeemed:4,earned:1,net:3}); assert.strictEqual(newCust.points,4);
console.log('ALL RETAIL CORE TESTS PASSED');
// قالب Excel الحقيقي مضمّن وقابل للاستيراد XLSX
const fs=require('fs'), vm=require('vm'), ctx={window:{}}; vm.createContext(ctx);
vm.runInContext(fs.readFileSync(__dirname+'/../template-data.js','utf8'),ctx);
const xlsx=Buffer.from(ctx.window.RETAIL_PRODUCTS_TEMPLATE_XLSX_B64,'base64');
assert.strictEqual(xlsx.slice(0,2).toString(),'PK'); assert.ok(xlsx.length<512*1024);
const app=fs.readFileSync(__dirname+'/../app.js','utf8');
assert.ok(app.includes('parseXlsxProducts')&&app.includes('قالب-منتجات-متجري-20-منتج.xlsx')&&!app.includes('قالب-منتجات-متجري.csv'));
console.log('RETAIL XLSX TEMPLATE TESTS PASSED');

// متجر تجريبي موسوم ومعزول ومترابط
let demo=C.buildDemoData('2026-12-18T09:00:00Z');
assert.strictEqual(demo.tenant.id,C.DEMO.tenantId); assert.ok(demo.tenant.demo&&demo.user.demo);
assert.ok(demo.products.length>=12&&demo.branches.length===2&&demo.warehouses.length===2);
assert.ok(demo.customers.every(c=>c.points>0&&c.mobileKey===C.normalizeSaudiMobile(c.mobile)&&c.loyaltyMember)&&demo.suppliers.length>=3&&demo.purchases.length>=3);
assert.strictEqual(new Set(demo.customers.map(c=>c.mobileKey)).size,demo.customers.length);
assert.ok(demo.invoices.filter(i=>i.customerId).every(i=>i.customerMobileKey===demo.customers.find(c=>c.id===i.customerId).mobileKey));
assert.ok(demo.shifts.some(s=>s.status==='open')&&demo.shifts.some(s=>s.status==='closed'));
assert.ok(demo.invoices.some(i=>i.payment==='نقدي')&&demo.invoices.some(i=>i.payment==='شبكة')&&demo.invoices.some(i=>i.payment==='آجل')&&demo.invoices.some(i=>i.status==='returned'));
assert.ok(demo.serviceOrders.some(o=>o.type==='تركيب')&&demo.serviceOrders.some(o=>o.type==='صيانة')&&demo.serviceOrders.some(o=>o.type==='ضمان'));
assert.ok(demo.offers.length&&demo.documents.length&&demo.employees.length>=3&&demo.expenses.length&&demo.incomes.length);
for(const col of ['branches','warehouses','products','stockMoves','customers','suppliers','invoices','purchases','expenses','incomes','serviceOrders','warranties','offers','documents','employees','attendance','leaves','shifts','messages','audit'])
  assert.ok(demo[col].every(r=>r.tenantId===C.DEMO.tenantId&&r.demo&&String(r.id).startsWith('demo_')),col);
let demo2=C.buildDemoData('2026-12-18T09:00:00Z');
assert.deepStrictEqual(demo.products.map(p=>p.id),demo2.products.map(p=>p.id));
console.log('RETAIL DEMO STORE TESTS PASSED');
