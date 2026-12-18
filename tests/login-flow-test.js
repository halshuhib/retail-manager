const assert=require('assert'), fs=require('fs');
const C=require('../core.js');
const d=C.buildDemoData('2026-12-18T10:00:00Z');
const owner=d.users.find(u=>u.role==='store_owner');
assert.strictEqual(C.canSubscriptionLogin(owner,d.tenant),true);
for(const u of d.users.filter(u=>u.id!==owner.id)){
  assert.strictEqual(C.canSubscriptionLogin(u,d.tenant),false,u.role+' must not enter subscription');
  assert.strictEqual(C.canSystemLogin(u,d.tenant.id),true,u.role+' enters system after subscription');
  assert.strictEqual(C.canSystemLogin(u,'other_tenant'),false);
}
assert.strictEqual(C.canSystemLogin(owner,d.tenant.id),true);
assert.strictEqual(C.canSubscriptionLogin({...owner,archived:true},d.tenant),false);
assert.strictEqual(C.canSystemLogin({...d.users[3],archived:true},d.tenant.id),false);
for(const role of Object.keys(C.ROLES)){
  assert.ok(!C.tabsForRole(role).includes('upgrade'),role+' no upgrade in system');
  assert.ok(!C.tabsForRole(role).includes('support'),role+' no support in system');
}
const app=fs.readFileSync(__dirname+'/../app.js','utf8');
for(const needle of [
  'دخول اشتراك مالك المتجر','الموظفون لا يدخلون من هنا','function viewSubscription()',
  'function viewSystemLogin()','هذا حساب موظف داخل النظام، وليس حساب اشتراك مالك المتجر',
  "session={kind:'subscription'","session={kind:'system'","function switchSystemUser()",
  'بيانات المنشأة والضريبة تُدار من حساب اشتراك مالك المتجر فقط',
  'الترقية والتجديد من حساب اشتراك مالك المتجر فقط','الدعم من حساب اشتراك مالك المتجر فقط',
  'حساب الاشتراك مقفل','كلمة مرور مالك المتجر','subscriptionLocked:true',"kind:'systemGate'"
]) assert.ok(app.includes(needle),needle);
console.log('RETAIL TWO-STAGE LOGIN TESTS PASSED');

// Full local UI flow: subscription owner first, then every specialist in system.
const vm=require('vm'); const els=new Map(), store=new Map();
const el=sel=>{ if(!els.has(sel)) els.set(sel,{innerHTML:'',textContent:'',value:'',style:{},dataset:{},disabled:false,showModal(){},close(){}}); return els.get(sel); };
const ctx={console,setTimeout,clearTimeout,TextEncoder,crypto:require('crypto').webcrypto,Blob,Response,DecompressionStream,DOMParser:class{},URL,location:{reload(){}}};
ctx.window=ctx; ctx.globalThis=ctx; ctx.scrollTo=()=>{}; ctx.open=()=>({document:{write(){},close(){}}});
ctx.localStorage={getItem:k=>store.has(k)?store.get(k):null,setItem:(k,v)=>store.set(k,String(v)),removeItem:k=>store.delete(k)};
ctx.document={body:{dataset:{}},querySelector:el}; vm.createContext(ctx);
const run=code=>vm.runInContext(code,ctx);
for(const f of ['core.js','template-data.js','app.js']) run(fs.readFileSync(__dirname+'/../'+f,'utf8'));
(async()=>{
  await run('enterDemo()');
  assert.strictEqual(run('session.kind'),'subscription');
  assert.strictEqual(run('me()'),null,'subscription alone grants no daily system identity');
  assert.ok(el('#app').innerHTML.includes('دخول نظام المتجر'));
  // Employee rejected at subscription gate.
  run("go('login')"); el('#l_email').value='cashier@retail-manager.test'; el('#l_pass').value='Demo1234';
  await run('doLogin({disabled:false,textContent:""})');
  assert.strictEqual(run('session.kind'),'subscription'); // unchanged demo subscription, not cashier
  assert.strictEqual(run('subscriptionUser().email'),'demo@retail-manager.test');
  // Each role enters system; subscription locks immediately, switching needs no owner password.
  const roles=[
    ['demo@retail-manager.test','store_owner'],['chief@retail-manager.test','chief_accountant'],
    ['accountant@retail-manager.test','accountant'],['cashier@retail-manager.test','cashier'],
    ['technician@retail-manager.test','technician']];
  for(let i=0;i<roles.length;i++){
    const [email,role]=roles[i];
    if(i===0) run("go('systemLogin')");
    else {
      run('switchSystemUser()'); el('#dy').onclick();
      assert.strictEqual(run('session.kind'),'systemGate','switch keeps a locked system gate');
      assert.strictEqual(run('session.subscriptionLocked'),true);
      assert.strictEqual(run('subscriptionTenant()'),null,'switch does not unlock subscription');
      assert.ok(el('#app').innerHTML.includes('حساب الاشتراك مقفل'));
    }
    el('#s_email').value=email; el('#s_pass').value='Demo1234';
    await run('doSystemLogin({disabled:false,textContent:""})');
    assert.strictEqual(run('me().role'),role,email);
    assert.strictEqual(run('session.subscriptionLocked'),true,role+' locks subscription');
    assert.strictEqual(run('subscriptionUnlocked()'),false);
    assert.strictEqual(run('subscriptionTenant()'),null,role+' cannot open subscription tenant');
    assert.ok(el('#topnav').innerHTML.includes('حساب الاشتراك 🔒'));
    // Direct attempt to open subscription lands on owner-password lock, with no entity/upgrade/support forms.
    run("go('subscription')");
    assert.ok(el('#app').innerHTML.includes('حساب الاشتراك مقفل 🔒'),role+' sees lock');
    assert.ok(!el('#app').innerHTML.includes('id="est_vat"'),role+' cannot edit VAT');
    assert.ok(!el('#app').innerHTML.includes('id="up_coupon"'),role+' cannot upgrade');
    assert.ok(!el('#app').innerHTML.includes('id="sup_body"'),role+' cannot use support');
    run("go('app')");
  }
  // Wrong owner password keeps technician session and lock; correct owner password unlocks and exits system.
  run("go('subscriptionUnlock')"); el('#unlock_pass').value='Wrong123';
  await run('doSubscriptionUnlock({disabled:false,textContent:""})');
  assert.strictEqual(run('session.kind'),'system');
  assert.strictEqual(run('me().role'),'technician');
  assert.strictEqual(run('subscriptionTenant()'),null);
  el('#unlock_pass').value='Demo1234';
  await run('doSubscriptionUnlock({disabled:false,textContent:""})');
  assert.strictEqual(run('session.kind'),'subscription');
  assert.strictEqual(run('me()'),null,'unlock exits specialist system session');
  assert.ok(run('subscriptionTenant()'),'owner password unlocks subscription');
  assert.ok(el('#app').innerHTML.includes('بيانات المنشأة'));
  console.log('RETAIL TWO-STAGE UI FLOW TESTS PASSED');
})().catch(e=>{console.error(e);process.exit(1)});
