import { useMemo } from 'react';
import { db } from '../lib/db';
import { useLiveShared } from '../lib/useLive';

// ── subscription constants ───────────────────────────────────
export const STAFF_GROUP = 'key:staff';
export const SUB_DAYS = 30;
export const TRIAL_DAYS = 30;
export const TRIAL_WARN_DAYS = 3;
export const DAY_MS = 86400000;

export const PLAN_FALLBACK = { price: 0, days: SUB_DAYS, trialDays: TRIAL_DAYS, required: true };

export const normPhone = (v) => String(v == null ? '' : v).replace(/[^0-9]/g, '');
export const normDoc = (v) => String(v == null ? '' : v).toLowerCase().replace(/[^a-z0-9]/g, '');

// keys a business is identified by when checking for a repeated free trial
export function businessIdentity(biz) {
  if (!biz) return [];
  const keys = [];
  const phone = normPhone(biz.phone || biz.whatsapp);
  if (phone.length >= 6) keys.push('phone:' + phone);
  ['regNumber', 'idNumber'].forEach((f) => {
    const v = normDoc(biz[f]);
    if (v.length >= 4) keys.push('doc:' + v);
  });
  return keys;
}

export function planForType(plans, type) {
  const list = Array.isArray(plans) ? plans : [];
  const row = list.find((p) => p && p.key === type);
  if (!row) return { key: type, ...PLAN_FALLBACK };
  return { ...PLAN_FALLBACK, ...row };
}

const toTs = (v) => {
  if (!v) return 0;
  const t = new Date(v).getTime();
  return isNaN(t) ? 0 : t;
};

// effective subscription state, computed from the stored dates
export function subInfo(biz, plans) {
  const now = Date.now();
  const sub = (biz && biz.subscription) || {};
  const plan = planForType(plans, sub.planKey || (biz && biz.type));
  const required = plan.required !== false;
  const trialEnd = toTs(sub.trialEnd);
  const periodEnd = toTs(sub.periodEnd);

  let status = 'none';
  let endsAt = null;
  if (sub.status === 'trial' && trialEnd) {
    status = trialEnd > now ? 'trial' : 'expired';
    endsAt = trialEnd;
  } else if (sub.status === 'active' && periodEnd) {
    status = periodEnd > now ? 'active' : 'expired';
    endsAt = periodEnd;
  } else if (sub.status === 'expired') {
    status = 'expired';
  }

  const daysLeft = endsAt ? Math.max(0, Math.ceil((endsAt - now) / DAY_MS)) : null;
  const activeSub = status === 'trial' || status === 'active';
  // a profile that was never enrolled in billing (created before subscriptions) keeps working
  const neverEnrolled = !sub.status || sub.status === 'none';
  const blocked = required && !activeSub && !neverEnrolled;
  const publicOk = !!biz && biz.status === 'active' && (activeSub || !required || neverEnrolled);

  return {
    status,
    endsAt,
    daysLeft,
    plan,
    required,
    activeSub,
    blocked,
    neverEnrolled,
    publicOk,
    sub,
    trialEnd,
    periodEnd,
    everTrial: !!sub.trialStart,
  };
}

export function isBizPublic(biz, plans) {
  return subInfo(biz, plans).publicOk;
}

// add a paid/promotional period on top of whatever is left
export async function grantPeriod(biz, plan, days, source = 'manual') {
  const cur = (biz && biz.subscription) || {};
  const d = Number(days) || SUB_DAYS;
  const curEnd = toTs(cur.periodEnd);
  const base = curEnd && curEnd > Date.now() ? curEnd : Date.now();
  const end = new Date(base + d * DAY_MS);
  const subscription = {
    ...cur,
    status: 'active',
    planKey: plan.key || cur.planKey || (biz && biz.type),
    price: Number(plan.price) || 0,
    days: d,
    periodStart: new Date(base).toISOString(),
    periodEnd: end.toISOString(),
    source,
    updatedAt: new Date().toISOString(),
  };
  return db.updateShared('businesses', biz.id, { subscription });
}

// admin activates a provider: one 30-day trial, unless the trial was already used
export async function activateBusiness(biz, plans, opts = {}) {
  const plan = planForType(plans, (biz.subscription && biz.subscription.planKey) || biz.type);
  const cur = biz.subscription || {};
  const now = new Date();
  const badges = { ...(biz.badges || {}), approved: true };

  // an unfinished trial or subscription just gets switched back on
  if (cur.status === 'trial' && toTs(cur.trialEnd) > Date.now()) {
    await db.updateShared('businesses', biz.id, { status: 'active', badges });
    return { trialGranted: false, reason: 'running-trial' };
  }
  if (cur.status === 'active' && toTs(cur.periodEnd) > Date.now()) {
    await db.updateShared('businesses', biz.id, { status: 'active', badges });
    return { trialGranted: false, reason: 'running-sub' };
  }
  // this very profile already had its trial
  if (cur.trialStart) {
    await db.updateShared('businesses', biz.id, {
      status: 'active',
      badges,
      subscription: { ...cur, status: 'expired', updatedAt: now.toISOString() },
    });
    return { trialGranted: false, reason: 'trial-used' };
  }

  const keys = businessIdentity(biz);
  let blockers = [];
  if (keys.length && !opts.override) {
    let rows = [];
    try {
      rows = await db.selectShared('trial_usage', {}, { limit: 500 });
    } catch {
      rows = [];
    }
    blockers = (Array.isArray(rows) ? rows : []).filter((r) => r && keys.includes(r.key));
  }

  if (blockers.length) {
    await db.updateShared('businesses', biz.id, {
      status: 'active',
      badges,
      subscription: {
        ...cur,
        status: 'expired',
        planKey: plan.key,
        blockedBy: blockers[0].key,
        updatedAt: now.toISOString(),
      },
    });
    return { trialGranted: false, reason: 'duplicate', blockedBy: blockers[0].key };
  }

  const trialDays = Number(plan.trialDays) || TRIAL_DAYS;
  const end = new Date(now.getTime() + trialDays * DAY_MS);
  const subscription = {
    status: 'trial',
    planKey: plan.key,
    price: Number(plan.price) || 0,
    days: trialDays,
    trialStart: now.toISOString(),
    trialEnd: end.toISOString(),
    source: opts.override ? 'trial-override' : 'trial',
    updatedAt: now.toISOString(),
  };

  for (const key of keys) {
    try {
      await db.insertShared(
        'trial_usage',
        {
          key,
          kind: key.split(':')[0],
          phone: normPhone(biz.phone),
          businessId: biz.id,
          businessName: biz.name || '',
          ownerId: biz.ownerId || '',
          startedAt: now.toISOString(),
          trialEnd: end.toISOString(),
          override: !!opts.override,
        },
        undefined,
        {}
      );
    } catch {
      /* a failed history write must not block activation */
    }
  }

  await db.updateShared('businesses', biz.id, { status: 'active', badges, subscription });
  return { trialGranted: true, trialEnd: end.toISOString() };
}

// admin approves a submitted payment → subscription starts or extends
export async function approvePayment(payment, biz, plans) {
  const plan = planForType(plans, payment.planKey || (biz && biz.type));
  const days = Number(payment.days) || Number(plan.days) || SUB_DAYS;
  const cur = (biz && biz.subscription) || {};
  const curEnd = toTs(cur.periodEnd);
  const base = curEnd && curEnd > Date.now() ? curEnd : Date.now();
  const end = new Date(base + days * DAY_MS);
  const subscription = {
    ...cur,
    status: 'active',
    planKey: payment.planKey || cur.planKey || (biz && biz.type),
    price: Number(payment.amount) || Number(plan.price) || 0,
    days,
    periodStart: new Date(base).toISOString(),
    periodEnd: end.toISOString(),
    source: 'payment',
    updatedAt: new Date().toISOString(),
  };
  const now = new Date().toISOString();
  return db.batch([
    {
      action: 'updateShared',
      collection: 'payments',
      id: payment.id,
      data: { status: 'approved', decidedAt: now },
      expect: { status: 'pending' },
    },
    { action: 'updateShared', collection: 'businesses', id: biz.id, data: { subscription } },
  ]);
}

export async function rejectPayment(payment, note) {
  return db.updateShared(
    'payments',
    payment.id,
    { status: 'rejected', note: note || '', decidedAt: new Date().toISOString() },
    { expect: { status: 'pending' } }
  );
}

// ── hooks ────────────────────────────────────────────────────
export function usePlans() {
  const { data, loading } = useLiveShared('subscription_plans', { order: 'key' });
  const plans = useMemo(() => (Array.isArray(data) ? data : []), [data]);
  return { plans, loading };
}

export function usePaymentInfo() {
  const { data, loading } = useLiveShared('settings', {
    filters: { name: 'payment-info' },
    limit: 1,
  });
  const row = Array.isArray(data) && data.length ? data[0] : null;
  return { info: row, loading };
}

// ids of businesses whose profile must not surface publicly (expired / not active)
export function useHiddenBusinessIds() {
  const { plans } = usePlans();
  const { data } = useLiveShared('businesses', { order: 'createdAt' });
  return useMemo(() => {
    const set = new Set();
    (Array.isArray(data) ? data : []).forEach((b) => {
      if (!isBizPublic(b, plans)) set.add(b.id);
    });
    return set;
  }, [data, plans]);
}
