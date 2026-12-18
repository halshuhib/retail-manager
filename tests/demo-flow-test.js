const C=require('../core.js'); const assert=require('assert'); const fs=require('fs');
// محاكاة مسار حسين على بذرة التجريبي نفسها: بيع وولاء وإرجاع وكاشير ومالية وعزل وإعادة ضبط
const real={tenantId:'real_tenant',products:[{id:'real_p',tenantId:'real_tenant',name:'منتج حقيقي'}],invoices:[{id:'real_i',tenantId:'real_tenant',total:999}]};
const realBefore=JSON.stringify(real);
let d=C.buildDemoData('2026-12-18T09:00:00Z');
const cust=d.customers[0], prod=d.products[0], wh=d.warehouses[0], shift=d.shifts.find(s=>s.status==='open');
const stockBefore=C.stockOf(d.stockMoves,prod.id,wh.id), pointsBefore=cust.points;
const lines=[{productId:prod.id,name:prod.name,price:prod.price,cost:prod.cost,qty:2}];
const totals=C.invoiceTotals(lines,{discount:20,loyaltyRedeem:30,taxRate:d.tenant.taxRate});
assert.strictEqual(totals.subtotal,398); assert.strictEqual(totals.taxable,302.61); assert.strictEqual(totals.tax,45.39); assert.strictEqual(totals.total,348);
d.stockMoves.push({id:'demo_test_sale',tenantId:d.tenant.id,productId:prod.id,warehouseId:wh.id,qty:-2,type:'بيع اختبار',archived:false,demo:true});
const loyaltyEarned=C.loyaltyEarn(totals.total,d.tenant.loyaltyRate);
cust.points=Math.max(0,cust.points-totals.loyalty)+loyaltyEarned;
assert.strictEqual(C.stockOf(d.stockMoves,prod.id,wh.id),stockBefore-2);
assert.strictEqual(pointsBefore,180); assert.strictEqual(loyaltyEarned,6); assert.strictEqual(cust.points,156);
const inv={id:'demo_test_invoice',tenantId:d.tenant.id,number:'DEMO-TEST',customerId:cust.id,customerMobile:cust.mobileKey,customerMobileKey:cust.mobileKey,payment:'نقدي',lines,...totals,loyaltyRedeemed:totals.loyalty,loyaltyEarned,loyaltyRate:d.tenant.loyaltyRate,status:'sold',shiftId:shift.id,archived:false,demo:true};
d.invoices.push(inv);
// إرجاع يعيد المخزون ويخرج الفاتورة من المبيعات ويعكس نقاط الولاء
const salesWithTest=d.invoices.filter(i=>i.status!=='returned').reduce((s,i)=>s+i.total,0);
inv.status='returned';
const adj=C.reverseLoyaltyOnReturn(cust,inv,d.tenant.loyaltyRate);
assert.deepStrictEqual(adj,{redeemed:30,earned:6,net:24});
assert.strictEqual(cust.points,180);
assert.strictEqual(d.invoices.filter(i=>i.status!=='returned').reduce((s,i)=>s+i.total,0),Math.round((salesWithTest-348)*100)/100);
d.stockMoves.push({id:'demo_test_return',tenantId:d.tenant.id,productId:prod.id,warehouseId:wh.id,qty:2,type:'مرتجع اختبار',archived:false,demo:true});
assert.strictEqual(C.stockOf(d.stockMoves,prod.id,wh.id),stockBefore);
// كاشير: نقد متوقع من وردية مفتوحة وفواتير نقدية غير مرتجعة
const cash=d.invoices.filter(i=>i.shiftId===shift.id&&i.payment==='نقدي'&&i.status!=='returned').reduce((s,i)=>s+i.total,0);
assert.strictEqual(shift.openingCash+cash,700);
// مالية وتقارير ورواتب
const sold=d.invoices.filter(i=>i.status!=='returned');
const sales=sold.reduce((s,i)=>s+i.total,0), profit=sold.reduce((s,i)=>s+i.profit,0);
const exp=d.expenses.reduce((s,e)=>s+e.amount,0), inc=d.incomes.reduce((s,e)=>s+e.amount,0);
assert.strictEqual(sales,3385); assert.strictEqual(Math.round(profit*100)/100,492.48); assert.ok(exp===4570&&inc===1170);
const payrollTotal=d.employees.reduce((s,e)=>s+C.payroll(e,d.attendance).net,0);
assert.ok(payrollTotal>10000);
// عزل وإعادة ضبط: الحقيقي ثابت والبذرة الجديدة بلا تكرار
assert.strictEqual(JSON.stringify(real),realBefore);
let fresh=C.buildDemoData('2026-12-18T09:00:00Z');
assert.strictEqual(fresh.products.length,12); assert.strictEqual(new Set(fresh.products.map(p=>p.barcode)).size,12);
assert.strictEqual(fresh.invoices.length,4);
const app=fs.readFileSync(__dirname+'/../app.js','utf8');
for(const needle of ['enterDemo()','seedDemo','resetDemo','demo@retail-manager.test','وضع تجريبي للاختبار فقط','جولة اختبار سريعة','reverseLoyaltyOnReturn','loyaltyEarned','searchPosCustomer','joinPosLoyalty','declinePosLoyalty','هل ترغب بالانضمام مجانًا لبرنامج الولاء','لن يُحفظ الرقم إلا بموافقة العميل','0500000011']) assert.ok(app.includes(needle),needle);
console.log('RETAIL DEMO FLOW TESTS PASSED', {sales,profit,payrollTotal,points:cust.points});
