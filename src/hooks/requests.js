import { useMemo } from 'react';
import { db } from '../lib/db';
import { useLiveShared } from '../lib/useLive';
import { social } from '../lib/social';
import { QUOTE_DAYS } from './constants';

export const JOBS_GROUP = 'key:jobs';

const nowISO = () => new Date().toISOString();

export function reqNumber() {
  const s = Math.random().toString(36).slice(2, 6).toUpperCase();
  return `SS-${s}${String(new Date().getMonth() + 1).padStart(2, '0')}`;
}

export function isOpenJob(req) {
  return req && (req.status === 'new' || req.status === 'waiting');
}

export function isBroadcast(req) {
  return !!req && (req.type === 'roadside' || (req.type === 'part' && !req.providerId));
}

export function historyEntry(status, by, byName, note) {
  return { at: nowISO(), status, by: by || '', byName: byName || '', note: note || '' };
}

// Providers need to be in the jobs group to see broadcast requests. Best effort:
// a group that does not exist yet simply skips, and is joined on a later visit.
export async function joinJobsGroup() {
  try {
    await social.joinGroup(JOBS_GROUP);
  } catch {
    /* not a member yet / group not created — retried on next visit */
  }
}

/**
 * Create a request. Targeted requests (repair, booking, inspection, inquiry)
 * are readable by the chosen provider + the customer + admins only; broadcast
 * requests (roadside, part quotes) go to the jobs group.
 */
export async function createRequest(row) {
  const broadcast = row.type === 'roadside' || (row.type === 'part' && !row.providerId);
  const data = {
    number: reqNumber(),
    status: broadcast ? 'waiting' : 'new',
    customerConfirmed: false,
    reviewed: false,
    photos: [],
    ...row,
    history: [historyEntry(broadcast ? 'waiting' : 'new', row.customerId, row.customerName, '')],
    createdAt: nowISO(),
    updatedAt: nowISO(),
  };
  if (row.type === 'part') {
    const days = Number(row.quoteDays) || QUOTE_DAYS;
    data.quotesExpireAt = new Date(Date.now() + days * 86400000).toISOString();
  }

  let opts;
  if (broadcast) {
    await joinJobsGroup();
    opts = { groupId: JOBS_GROUP, visibleTo: 'group', writableBy: 'members' };
  } else if (row.providerOwnerId) {
    opts = { visibleTo: `user:${row.providerOwnerId}`, writableBy: `user:${row.providerOwnerId}` };
  } else {
    opts = { visibleTo: 'creator-and-admin' };
  }
  return db.insertShared('requests', data, undefined, opts);
}

export async function updateRequest(req, patch, actor, options = {}) {
  const nextStatus = patch.status;
  const data = { ...patch, updatedAt: nowISO() };
  if (nextStatus && nextStatus !== req.status) {
    data.history = [...(Array.isArray(req.history) ? req.history : []), historyEntry(nextStatus, actor && actor.id, actor && actor.name, patch.note || '')];
  }
  delete data.note;
  const expect = options.expect || (options.guardStatus ? { status: req.status } : undefined);
  return db.updateShared('requests', req.id, data, expect ? { expect } : undefined);
}

/** First provider to accept wins; the others get EXPECT_FAILED. */
export async function acceptRequest(req, biz, user) {
  if (!biz) throw new Error('NO_BUSINESS');
  return updateRequest(
    req,
    {
      status: 'accepted',
      providerId: biz.id,
      providerOwnerId: biz.ownerId || (user && user.id) || '',
      providerName: biz.name || '',
      acceptedAt: nowISO(),
    },
    user,
    { guardStatus: true }
  );
}

/** One price offer per shop per request. */
export async function submitQuote(req, biz, payload, user) {
  return db.insertShared(
    'quotes',
    {
      requestId: req.id,
      businessId: biz.id,
      businessName: biz.name || '',
      ownerId: (user && user.id) || '',
      available: !!payload.available,
      price: Number(payload.price) || 0,
      condition: payload.condition || '',
      delivery: payload.delivery || '',
      note: payload.note || '',
      createdAt: nowISO(),
    },
    undefined,
    { visibleTo: `user:${req.customerId}` }
  );
}

/** A payment record. Recorded by users — never presented as platform-verified. */
export async function recordPayment(req, user, payload) {
  return db.insertShared(
    'request_payments',
    {
      requestId: req.id,
      requestNumber: req.number || '',
      payerId: (user && user.id) || '',
      payerName: payload.payerName || '',
      payeeName: payload.payeeName || '',
      amount: Number(payload.amount) || 0,
      method: payload.method || 'cash',
      reference: payload.reference || '',
      status: 'recorded',
      verification: 'user_recorded',
      note: payload.note || '',
      confirmedAt: '',
      createdAt: nowISO(),
    },
    undefined,
    { visibleTo: 'public' }
  );
}

// ── reviews ──────────────────────────────────────────────────
export const starKeys = ['quality', 'punctuality', 'service', 'price', 'overall'];

export function avgOf(reviews) {
  const rows = Array.isArray(reviews) ? reviews.filter((r) => r && !r.hidden) : [];
  if (!rows.length) return null;
  const total = rows.reduce((s, r) => s + (Number(r.stars && r.stars.overall) || 0), 0);
  return Math.round((total / rows.length) * 10) / 10;
}

export async function submitReview(req, businessId, user, stars, text) {
  const overall =
    Math.round(
      (starKeys.reduce((s, k) => s + (Number(stars[k]) || 0), 0) / starKeys.length) * 10
    ) / 10;
  const ids = await db.insertShared(
    'reviews',
    {
      requestId: req.id,
      businessId,
      customerId: (user && user.id) || '',
      customerName: (user && user.displayName) || (user && user.email) || '',
      stars: { ...stars, overall },
      text: (text || '').trim(),
      reply: '',
      hidden: false,
      createdAt: nowISO(),
    },
    undefined,
    { visibleTo: 'public' }
  );
  try {
    await db.updateShared('requests', req.id, { reviewed: true }, { expect: { reviewed: false } });
  } catch {
    /* the review is in; the flag is cosmetic */
  }
  return ids;
}

export async function replyToReview(review, biz, text) {
  return db.updateShared(
    'reviews',
    review.id,
    { reply: (text || '').trim(), repliedAt: nowISO(), repliedBy: biz.id },
    { expect: { reply: '' } }
  );
}

// ── hooks ────────────────────────────────────────────────────
export function useMyRequests() {
  const q = useLiveShared('requests', { order: '-createdAt' });
  const rows = useMemo(() => (Array.isArray(q.data) ? q.data : []), [q.data]);
  return { ...q, rows };
}

export function useReviews(businessId) {
  const q = useLiveShared('reviews', { filters: { businessId: businessId || '__none__' }, order: '-createdAt' });
  const rows = useMemo(() => (Array.isArray(q.data) ? q.data : []), [q.data]);
  const visible = useMemo(() => rows.filter((r) => !r.hidden), [rows]);
  const rating = useMemo(() => avgOf(visible), [visible]);
  return { rows: visible, all: rows, rating, count: visible.length, loading: q.loading };
}
