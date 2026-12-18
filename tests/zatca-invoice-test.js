const C=require('../core.js');
const I=require('../invoice.js');
const assert=require('assert');
const fs=require('fs');

// لا رقم ضريبي = لا ضريبة، حتى لو حاولت الإعدادات القديمة فرض 15%
assert.deepStrictEqual(
  (({registered,mandatory,rate})=>({registered,mandatory,rate}))(C.taxStatus({vatNumber:'',taxRate:15})),
  {registered:false,mandatory:false,rate:0});
assert.strictEqual(C.effectiveTaxRate({vatNumber:'123',taxRate:15}),0);
let noVatTotals=C.invoiceTotals([{qty:2,price:100,cost:60}],{taxRate:C.effectiveTaxRate({vatNumber:'',taxRate:15})});
assert.strictEqual(noVatTotals.tax,0); assert.strictEqual(noVatTotals.total,200);

// رقم ضريبي صحيح = ضريبة إجبارية 15%، حتى لو حاولت الإعدادات إيقافها بصفر
assert.deepStrictEqual(
  (({registered,mandatory,rate})=>({registered,mandatory,rate}))(C.taxStatus({vatNumber:'300000000000003',taxRate:0})),
  {registered:true,mandatory:true,rate:15});
assert.strictEqual(C.validVatNumber('٣٠٠٠٠٠٠٠٠٠٠٠٠٠٣'),true);
assert.strictEqual(C.validVatNumber('300000000000004'),false);
let vatTotals=C.invoiceTotals([{qty:2,price:100,cost:60}],{taxRate:C.effectiveTaxRate({vatNumber:'300000000000003',taxRate:0})});
assert.strictEqual(vatTotals.taxable,173.91); assert.strictEqual(vatTotals.tax,26.09); assert.strictEqual(vatTotals.total,200);

const demo=C.buildDemoData('2026-12-18T09:00:00Z');
const inv=demo.invoices[0];
const model=C.simplifiedInvoiceModel(demo.tenant,inv,demo.branches[0]);
assert.strictEqual(model.title,'فاتورة ضريبية مبسطة');
assert.strictEqual(model.complete,true);
assert.strictEqual(model.taxRegistered,true);
assert.strictEqual(model.taxRate,15);
assert.ok(model.qrPayload);
assert.deepStrictEqual(C.decodeZatcaTlv(model.qrPayload),{
  '1':'متجر تجريبي — للاختبار فقط',
  '2':'300000000000003',
  '3':'2026-12-17T09:00:00Z',
  '4':'307.00',
  '5':'40.04'
});
const matrix=I.qrMatrix(model.qrPayload);
assert.ok(matrix.length>=21&&matrix.every(row=>row.length===matrix.length));
const html=I.invoiceDocument(model);
for(const needle of ['فاتورة ضريبية مبسطة','رقم السجل التجاري','الرقم الضريبي','المبلغ الخاضع لضريبة القيمة المضافة','ضريبة القيمة المضافة المستخرجة (15%)','سعر الوحدة شامل الضريبة','المجموع شامل الضريبة قبل الخصم','الإجمالي شامل الضريبة','طباعة / حفظ PDF','مشاركة','لا يعني هذا اعتمادًا أو ربطًا رسميًا'])
  assert.ok(html.includes(needle),needle);
assert.ok(html.includes('<svg class="qr"'));

// غير المسجل: فاتورة بيع، لا ضريبة ولا QR ولا عنوان ضريبي
const noVatTenant={...demo.tenant,vatNumber:'',taxRate:15};
const noVatInvoice={...inv,sellerVatNumber:'',taxRate:15,tax:40.04,total:307};
const noVatModel=C.simplifiedInvoiceModel(noVatTenant,noVatInvoice,demo.branches[0]);
assert.strictEqual(noVatModel.title,'فاتورة بيع');
assert.strictEqual(noVatModel.taxRegistered,false);
assert.strictEqual(noVatModel.taxRate,0);
assert.strictEqual(noVatModel.tax,0);
assert.strictEqual(noVatModel.qrPayload,'');
const noVatHtml=I.invoiceDocument(noVatModel);
assert.ok(noVatHtml.includes('لا تُستخدم ضريبة القيمة المضافة'));
assert.ok(!noVatHtml.includes('<svg class="qr"'));
assert.ok(!noVatHtml.includes('المبلغ الخاضع لضريبة القيمة المضافة'));

// مرتجع مرتبط بالأصلية كإشعار دائن مبسط للمسجل
const returned={...inv,status:'returned',returnNumber:'CN-1001',returnedAt:'2026-12-18T10:00:00Z'};
const credit=C.simplifiedInvoiceModel(demo.tenant,returned,demo.branches[0]);
assert.strictEqual(credit.title,'إشعار دائن مبسط');
assert.strictEqual(credit.number,'CN-1001');
assert.strictEqual(credit.originalNumber,inv.number);
assert.ok(I.invoiceDocument(credit).includes('مرتبط بالفاتورة الأصلية'));

// تحذير بيانات إلزامية ناقصة للمسجل
const incomplete=C.simplifiedInvoiceModel({...demo.tenant,address:'',commercialRegister:''},{...inv,sellerAddress:'',sellerCommercialRegister:''},null);
assert.strictEqual(incomplete.complete,false);
assert.ok(incomplete.missing.some(x=>x.includes('عنوان المنشأة')));
assert.ok(incomplete.missing.some(x=>x.includes('سجل تجاري')));

const app=fs.readFileSync(__dirname+'/../app.js','utf8');
for(const needle of ['C.taxStatus','لا يوجد زر تفعيل يدوي','الرقم الضريبي غير صحيح','sellerVatNumber:seller.vatNumber','returnNumber','printInvoice','shareInvoice','pos_paid'])
  assert.ok(app.includes(needle),needle);
assert.ok(!app.includes('id="tax_rate"'),'لا حقل يدوي لتفعيل/إيقاف الضريبة');
console.log('ALL ZATCA SIMPLIFIED INVOICE TESTS PASSED');
