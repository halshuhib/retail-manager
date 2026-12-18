const C=require('../core.js'); const assert=require('assert');
// فاتورة: بيع وخصم ونقاط وضريبة وربح
let t=C.invoiceTotals([{qty:2,price:100,cost:60},{qty:1,price:50,cost:30}],{discount:25,loyaltyRedeem:10,taxRate:15});
assert.strictEqual(t.subtotal,250); assert.strictEqual(t.taxable,215); assert.strictEqual(t.tax,32.25);
assert.strictEqual(t.total,247.25); assert.strictEqual(t.profit,65);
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
assert.strictEqual(C.loyaltyEarn(247.25,1),2);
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
assert.strictEqual(C.VERSION,'1.3.0');
console.log('ALL RETAIL CORE TESTS PASSED');
// قالب Excel الحقيقي مضمّن وقابل للاستيراد XLSX
const fs=require('fs'), vm=require('vm'), ctx={window:{}}; vm.createContext(ctx);
vm.runInContext(fs.readFileSync(__dirname+'/../template-data.js','utf8'),ctx);
const xlsx=Buffer.from(ctx.window.RETAIL_PRODUCTS_TEMPLATE_XLSX_B64,'base64');
assert.strictEqual(xlsx.slice(0,2).toString(),'PK'); assert.ok(xlsx.length<512*1024);
const app=fs.readFileSync(__dirname+'/../app.js','utf8');
assert.ok(app.includes('parseXlsxProducts')&&app.includes('قالب-منتجات-متجري-20-منتج.xlsx')&&!app.includes('قالب-منتجات-متجري.csv'));
console.log('RETAIL XLSX TEMPLATE TESTS PASSED');
