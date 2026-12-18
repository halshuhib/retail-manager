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
  function invoiceTotals(lines, opt) {
    opt = opt || {};
    const subtotal = R2(lines.reduce((s, l) => s + (Number(l.qty) || 0) * (Number(l.price) || 0), 0));
    const cost = R2(lines.reduce((s, l) => s + (Number(l.qty) || 0) * (Number(l.cost) || 0), 0));
    const discount = R2(Math.min(subtotal, Math.max(0, Number(opt.discount) || 0)));
    const loyalty = R2(Math.min(subtotal - discount, Math.max(0, Number(opt.loyaltyRedeem) || 0)));
    const taxable = R2(subtotal - discount - loyalty);
    const taxRate = Math.max(0, Number(opt.taxRate) || 0);
    const tax = R2(taxable * taxRate / 100);
    return { subtotal, cost, discount, loyalty, taxable, taxRate, tax, total: R2(taxable + tax), profit: R2(taxable - cost) };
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
  function tenantRows(rows, tenantId) { return (rows || []).filter(r => r.tenantId === tenantId); }
  function margin(price, cost) { price = Number(price) || 0; cost = Number(cost) || 0; return { profit: R2(price - cost), pct: price ? R2((price - cost) / price * 100) : 0 }; }
  function validMobile(m) { const d = String(m || '').replace(/[\s-]/g, '').replace(/[٠-٩]/g, c => '٠١٢٣٤٥٦٧٨٩'.indexOf(c)); return /^(\+9665\d{8}|05\d{8})$/.test(d); }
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
  const api = { csvCell, parseCsv, planLimit, R2, uid, PLANS, plan, invoiceTotals, stockOf, payroll, expiryStatus, applyCoupon, loyaltyEarn, tenantRows, margin, trialStatus, validMobile, validPassword, VERSION: '1.2.0' };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else g.RetailCore = api;
})(typeof window !== 'undefined' ? window : globalThis);
