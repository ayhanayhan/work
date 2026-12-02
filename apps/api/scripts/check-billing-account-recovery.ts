import assert from 'node:assert/strict';
import {BillingAccountService} from '../src/billing/billing-account.service';
import {calculateRestriction,DEFAULT_RESTRICTION_SETTINGS as defaults,tenantRestriction,validateRestrictionSettings} from '../src/common/subscription-restriction';
import type {PrismaService} from '../src/prisma/prisma.service';

// Read-only unit/contract checks; no real database or provider credentials.
async function run(){
  const now=new Date('2026-12-03T00:00:00.000Z');
  const later=new Date('2026-12-08T00:00:00.000Z');
  const expiring=calculateRestriction({tenantStatus:'TRIAL',trialEndsAt:later,now},defaults);
  assert.equal(expiring.kind,'trial');
  assert.equal(expiring.warning,true);
  assert.equal(expiring.daysRemaining,5);
  assert.equal(expiring.restricted,false);
  assert.equal(calculateRestriction({tenantStatus:'TRIAL',trialEndsAt:now,now},defaults).restricted,true);
  const withGrace={...defaults,trial:{...defaults.trial,graceDays:2}};
  assert.equal(calculateRestriction({tenantStatus:'TRIAL',trialEndsAt:now,now},withGrace).graceActive,true);
  assert.equal(calculateRestriction({tenantStatus:'TRIAL',trialEndsAt:now,now},withGrace).restricted,false);
  assert.equal(calculateRestriction({tenantStatus:'SUSPENDED',subscriptionStatus:'ACTIVE',currentPeriodEnd:later,now},defaults).reason,'manual');
  assert.equal(calculateRestriction({tenantStatus:'ACTIVE',subscriptionStatus:'CANCELLED',currentPeriodEnd:later,now},defaults).restricted,true);
  assert.throws(()=>validateRestrictionSettings({...defaults,trial:{...defaults.trial,graceDays:-1}}));
  assert.deepEqual(validateRestrictionSettings(defaults),defaults);
  const id='tenant-a';
  const plan={id:'plan-a',name:'Test',code:'TEST',monthlyPrice:25,yearlyPrice:null,currency:'TRY',maxProducts:10,maxStaff:3,maxOrdersPerMonth:100};
  const subscription={id:'sub-a',status:'ACTIVE',plan,currentPeriodEnd:later};
  const calls:string[]=[];
  const db={
    tenant:{findUnique:async(q:any)=>{assert.equal(q.where.id,id);calls.push('tenant');return {id,name:'Test store',status:'ACTIVE',settings:{platform:{expirySupportEnabled:false}}};}},
    subscription:{findFirst:async(q:any)=>{assert.equal(q.where.tenantId,id);calls.push('subscription');return subscription;}},
    planPayment:{findMany:async(q:any)=>{assert.equal(q.where.tenantId,id);assert.equal(q.take,50);assert.equal(q.select.token,undefined);calls.push('payments');return [{id:'pay-a',plan,billing:'MONTHLY',amount:25,subtotal:30,discountTotal:5,currency:'TRY',status:'PAID',provider:'IYZICO',couponCode:'TEST'}];}},
    billingInvoice:{findMany:async(q:any)=>{assert.equal(q.where.tenantId,id);assert.equal(q.take,50);calls.push('invoices');return [{id:'invoice-a',invoiceNumber:'TEST-1',total:25,currency:'TRY',status:'ISSUED'}];}},
    product:{count:async(q:any)=>{assert.equal(q.where.storeId,id);calls.push('products');return 2;}},
    order:{count:async(q:any)=>{assert.equal(q.where.storeId,id);assert.ok(q.where.createdAt.gte instanceof Date);calls.push('orders');return 7;}},
    membership:{count:async(q:any)=>{assert.equal(q.where.tenantId,id);calls.push('staff');return 1;}},
    platformSetting:{findUnique:async(q:any)=>{assert.equal(q.where.key,'subscription_restrictions');return {value:defaults};}},
  };
  const api=new BillingAccountService(db as unknown as PrismaService);
  const out=await api.accountSummary(id);
  assert.equal(calls.length,7);
  assert.equal(out.tenant.name,'Test store');
  assert.equal(out.subscription?.status,'ACTIVE');
  assert.deepEqual(out.usage.products,{used:2,limit:10});
  assert.deepEqual(out.usage.ordersThisMonth,{used:7,limit:100});
  assert.equal(out.paymentHistory[0].discountTotal,5);
  assert.equal(out.invoices[0].total,25);
  const restriction=await tenantRestriction(db as unknown as PrismaService,id);
  assert.equal(restriction.supportEnabled,false);
  const unavailable={...db,billingInvoice:{findMany:async()=>{throw new Error('invoice query failed');}}};
  await assert.rejects(new BillingAccountService(unavailable as unknown as PrismaService).accountSummary(id),/invoice query failed/);
  const absent={...db,tenant:{findUnique:async()=>null}};
  await assert.rejects(new BillingAccountService(absent as unknown as PrismaService).accountSummary(id),/Mağaza bulunamadı/);
  console.log('Billing account contract / tenant-scoped query / restriction unit checks PASS (mock database only)');
}
run().catch(error=>{console.error(error);process.exitCode=1;});
