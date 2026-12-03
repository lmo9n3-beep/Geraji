import { useMemo, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  CreditCard,
  Clock,
  AlertTriangle,
  Upload,
  ArrowLeft,
  CheckCircle2,
  XCircle,
  Hourglass,
  Building2,
  ShieldCheck,
  LogIn,
} from 'lucide-react';
import { db } from '../lib/db';
import { storage } from '../lib/storage';
import { useLiveShared } from '../lib/useLive';
import { useLang } from '../hooks/lang';
import { useSession } from '../hooks/useSession';
import { typeLabel } from '../hooks/constants';
import {
  subInfo,
  usePlans,
  usePaymentInfo,
  STAFF_GROUP,
  TRIAL_WARN_DAYS,
  SUB_DAYS,
} from '../hooks/subs';
import {
  SmartImg,
  Badge,
  Loading,
  Flash,
  useFlash,
  inputCls,
  labelCls,
  Spinner,
} from '../components/UI';

const STATUS_TONE = { trial: 'amber', active: 'green', expired: 'red', none: 'neutral' };
const STATUS_LABEL = {
  trial: 'subBadgeTrial',
  active: 'subBadgeActive',
  expired: 'subBadgeExpired',
  none: 'subBadgeNone',
};
const PAY_TONE = { pending: 'amber', approved: 'green', rejected: 'red' };
const PAY_LABEL = { pending: 'payPending', approved: 'payApproved', rejected: 'payRejected' };

export default function Subscription() {
  const { id } = useParams();
  const { t, money, date, num, lang } = useLang();
  const { user, isOwner, signIn } = useSession();
  const { plans } = usePlans();
  const { info } = usePaymentInfo();
  const [flash, showFlash] = useFlash();

  const bizQ = useLiveShared('businesses', { filters: { id }, limit: 5 });
  const biz = useMemo(() => {
    const rows = Array.isArray(bizQ.data) ? bizQ.data : [];
    return rows.find((r) => r.id === id) || null;
  }, [bizQ.data, id]);

  const payQ = useLiveShared('payments', { filters: { businessId: id }, order: '-createdAt' });
  const payments = useMemo(() => (Array.isArray(payQ.data) ? payQ.data : []), [payQ.data]);

  const [open, setOpen] = useState(false);
  const [method, setMethod] = useState('');
  const [ref, setRef] = useState('');
  const [receipt, setReceipt] = useState('');
  const [uploading, setUploading] = useState(false);
  const [sending, setSending] = useState(false);
  const fileRef = useRef(null);

  if (bizQ.loading) return <Loading label={t('loading')} />;

  if (!user) {
    return (
      <div className="mx-auto max-w-md px-4 py-16 text-center">
        <CreditCard className="mx-auto mb-3 h-10 w-10 text-stone-300" />
        <p className="font-display text-lg font-bold text-stone-800">{t('signInPrompt')}</p>
        <button onClick={signIn} className="mt-4 inline-flex items-center gap-2 rounded-xl bg-primary px-5 py-2.5 text-sm font-bold text-white">
          <LogIn className="h-4 w-4" />
          {t('signIn')}
        </button>
      </div>
    );
  }

  if (!biz || (biz.ownerId !== user.id && !isOwner)) {
    return (
      <div className="mx-auto max-w-md px-4 py-16 text-center">
        <ShieldCheck className="mx-auto mb-3 h-10 w-10 text-stone-300" />
        <p className="font-display text-lg font-bold text-stone-800">{t('subLockedOwnerHint')}</p>
        <Link to="/business" className="mt-4 inline-block rounded-xl bg-primary px-4 py-2.5 text-sm font-bold text-white">
          {t('myBusinesses')}
        </Link>
      </div>
    );
  }

  const sub = subInfo(biz, plans);
  const plan = sub.plan;
  const methods = Array.isArray(info && info.methods) ? info.methods.filter((m) => m && m.name) : [];
  const pendingPayment = payments.find((p) => p.status === 'pending');
  const amount = Number(plan.price) || 0;
  const days = Number(plan.days) || SUB_DAYS;

  const onPickReceipt = async (e) => {
    const file = (e.target.files || [])[0];
    e.target.value = '';
    if (!file) return;
    setUploading(true);
    try {
      const { url } = await storage.upload(file, file.name);
      if (url) setReceipt(url);
    } catch {
      showFlash(t('error'));
    } finally {
      setUploading(false);
    }
  };

  const submit = async () => {
    if (!ref.trim() && !receipt) {
      showFlash(t('payNeedsRef'));
      return;
    }
    setSending(true);
    try {
      await db.insertShared(
        'payments',
        {
          businessId: biz.id,
          businessName: biz.name || '',
          ownerId: biz.ownerId || user.id,
          planKey: plan.key,
          planName: typeLabel(biz.type),
          amount,
          days,
          method: method || '',
          ref: ref.trim(),
          receiptUrl: receipt,
          status: 'pending',
          submittedAt: new Date().toISOString(),
        },
        undefined,
        { groupId: STAFF_GROUP, visibleTo: 'creator-and-admin' }
      );
      showFlash(t('paySubmitted'));
      setOpen(false);
      setRef('');
      setReceipt('');
      setMethod('');
    } catch {
      showFlash(t('error'));
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-5 md:px-8">
      <Link
        to="/business"
        className="mb-3 inline-flex items-center gap-1.5 text-[13px] font-bold text-stone-500 transition hover:text-stone-800"
      >
        <ArrowLeft className="h-4 w-4 rtl:rotate-180" />
        {t('myBusinesses')}
      </Link>

      <div className="flex items-center gap-2">
        <CreditCard className="h-5 w-5 text-primary" />
        <h1 className="font-display text-xl font-extrabold text-stone-900 md:text-2xl">{t('subTitle')}</h1>
      </div>

      {/* business + status */}
      <div className="mt-4 overflow-hidden rounded-3xl bg-primary p-5 text-white shadow-lg shadow-primary/20">
        <div className="relative flex items-start gap-3">
          <SmartImg
            src={biz.logo}
            alt={biz.name}
            icon={Building2}
            className="h-14 w-14 shrink-0 rounded-2xl ring-2 ring-white/25"
          />
          <div className="min-w-0 flex-1">
            <p className="truncate font-display text-[17px] font-extrabold leading-tight">{biz.name}</p>
            <p className="text-[12px] font-semibold text-white/75">{t(typeLabel(biz.type))}</p>
          </div>
          <span className="shrink-0 rounded-full bg-white/20 px-2.5 py-1 text-[11px] font-bold">
            {t(STATUS_LABEL[sub.status] || 'subBadgeNone')}
          </span>
        </div>

        <div className="relative mt-4 grid grid-cols-3 gap-2">
          <Cell label={t('subPlan')} value={`${num(amount)} ${t('currency')}`} />
          <Cell
            label={t('subDuration')}
            value={t('subDays', { n: sub.status === 'trial' ? Number(plan.trialDays) || 30 : days })}
          />
          <Cell
            label={t('subStatusLabel')}
            value={sub.daysLeft == null ? '—' : t('subDays', { n: sub.daysLeft })}
          />
        </div>

        <p className="relative mt-3 flex items-center gap-1.5 text-[12px] text-white/85">
          <Clock className="h-3.5 w-3.5" />
          {sub.endsAt
            ? `${sub.activeSub ? (sub.status === 'trial' ? t('subTrialOn') : t('subActiveOn')) : t('subEnded')} · ${t('subEndsOn', { d: date(new Date(sub.endsAt).toISOString()) })}`
            : t('subNoneBody')}
        </p>
      </div>

      {/* hidden notice */}
      {sub.blocked ? (
        <div className="mt-3 rounded-2xl border border-amber-200 bg-amber-50 p-4">
          <p className="flex items-center gap-1.5 text-[13px] font-bold text-amber-900">
            <AlertTriangle className="h-4 w-4" />
            {t('subHiddenPublic')}
          </p>
          <p className="mt-1 text-[12px] leading-snug text-amber-800">{t('subFrozenNote')}</p>
        </div>
      ) : null}

      {sub.status === 'trial' && sub.daysLeft != null && sub.daysLeft <= TRIAL_WARN_DAYS ? (
        <p className="mt-3 flex items-center gap-1.5 rounded-xl bg-stone-100 px-3.5 py-2.5 text-[12px] font-semibold text-stone-700">
          <Hourglass className="h-4 w-4" />
          {t('subTrialLeft', { n: sub.daysLeft })}
        </p>
      ) : null}

      {pendingPayment ? (
        <p className="mt-3 flex items-center gap-1.5 rounded-xl bg-amber-100 px-3.5 py-2.5 text-[12px] font-bold text-amber-900">
          <Hourglass className="h-4 w-4" />
          {t('payPendingWarn')} · {date(pendingPayment.submittedAt || pendingPayment.createdAt)}
        </p>
      ) : null}

      {/* plan + pay */}
      <div className="mt-4 rounded-2xl bg-white p-4 sand-shadow">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[11px] font-bold uppercase tracking-wide text-stone-400">{t('subPlan')}</p>
            <p className="mt-0.5 font-display text-[15px] font-extrabold text-stone-900">
              {t(typeLabel(biz.type))}
            </p>
            <p className="mt-0.5 text-[12.5px] font-semibold text-primary">
              {plan.required === false
                ? t('planOptional')
                : `${money(amount)} / ${t('subDays', { n: days })}`}
            </p>
          </div>
          <button
            onClick={() => setOpen((v) => !v)}
            disabled={!!pendingPayment}
            className="shrink-0 rounded-xl bg-secondary px-4 py-2.5 text-[12.5px] font-bold text-white shadow-sm transition hover:brightness-110 disabled:opacity-50"
          >
            {t('subPayNow')}
          </button>
        </div>

        {open ? (
          <div className="mt-4 border-t border-stone-100 pt-4">
            <p className="mb-2 text-[13px] font-bold text-stone-800">{t('payInfoTitle')}</p>
            {methods.length ? (
              <div className="space-y-1.5">
                {methods.map((m, i) => (
                  <div key={i} className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-stone-50 px-3 py-2">
                    <span className="text-[12.5px] font-bold text-stone-800">{m.name}</span>
                    <span className="text-[12px] font-semibold text-stone-600" dir="ltr">
                      {[m.number, m.holder].filter(Boolean).join(' · ')}
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <p className="rounded-xl bg-stone-50 px-3 py-2.5 text-[12px] text-stone-600">{t('payInfoNone')}</p>
            )}
            {info && (info.noteAr || info.noteFr) ? (
              <p className="mt-2 rounded-xl bg-stone-50 px-3 py-2 text-[12px] leading-snug text-stone-600">
                {t('payInfoNote')}: {(lang === 'ar' ? info.noteAr : info.noteFr) || info.noteFr || info.noteAr}
              </p>
            ) : null}

            <p className="mt-3 flex items-start gap-1.5 text-[11.5px] font-semibold text-amber-800">
              <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              {t('payOutsideWarn')}
            </p>

            <div className="mt-3">
              <label className={labelCls}>{t('payMethod')}</label>
              <div className="flex flex-wrap gap-1.5">
                {[...methods.map((m) => m.name), t('otherMethod')].map((name) => (
                  <button
                    key={name}
                    onClick={() => setMethod(method === name ? '' : name)}
                    className={`rounded-full border px-2.5 py-1.5 text-[11.5px] font-bold transition ${
                      method === name ? 'border-primary bg-primary text-white' : 'border-stone-200 text-stone-600'
                    }`}
                  >
                    {name}
                  </button>
                ))}
              </div>
            </div>

            <div className="mt-3">
              <label className={labelCls}>{t('payRef')}</label>
              <input
                value={ref}
                onChange={(e) => setRef(e.target.value)}
                className={inputCls}
                placeholder={t('payRefPh')}
                dir="ltr"
              />
            </div>

            <div className="mt-3">
              <label className={labelCls}>{t('payReceipt')}</label>
              <div className="flex items-center gap-3">
                <button
                  onClick={() => fileRef.current && fileRef.current.click()}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-stone-200 px-3 py-2 text-[12px] font-bold text-stone-700"
                >
                  {uploading ? <Spinner className="h-4 w-4" /> : <Upload className="h-4 w-4" />}
                  {t('payReceiptAdd')}
                </button>
                {receipt ? <SmartImg src={receipt} alt="" icon={Upload} className="h-14 w-14 rounded-xl" /> : null}
              </div>
              <input ref={fileRef} type="file" accept="image/*" hidden onChange={onPickReceipt} />
            </div>

            <button
              onClick={submit}
              disabled={sending || uploading}
              className="mt-4 w-full rounded-xl bg-secondary py-3 text-[13.5px] font-extrabold text-white shadow-lg shadow-secondary/25 disabled:opacity-60"
            >
              {sending ? t('loading') : t('paySubmit')}
            </button>
          </div>
        ) : null}

        <div className="mt-4 grid gap-2 border-t border-stone-100 pt-3 sm:grid-cols-2">
          {[1, 2, 3, 4].map((n) => (
            <p key={n} className="flex items-start gap-1.5 text-[11.5px] leading-snug text-stone-500">
              <span className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-primary/10 text-[9px] font-extrabold text-primary">
                {n}
              </span>
              {t(`subStep${n}`)}
            </p>
          ))}
        </div>
      </div>

      {/* payment history */}
      <div className="mt-4 rounded-2xl bg-white p-4 sand-shadow">
        <p className="mb-2 flex items-center gap-1.5 font-display text-[14px] font-extrabold text-stone-900">
          <CreditCard className="h-4 w-4 text-primary" />
          {t('payHistory')}
        </p>
        {payments.length === 0 ? (
          <p className="rounded-xl bg-stone-50 px-3 py-3 text-[12px] text-stone-500">{t('noPayments')}</p>
        ) : (
          <div className="space-y-2">
            {payments.map((p) => (
              <div key={p.id} className="rounded-xl border border-stone-100 px-3 py-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-[12.5px] font-bold text-stone-800">
                    {money(p.amount)} · {t('subDays', { n: Number(p.days) || days })}
                  </p>
                  <Badge tone={PAY_TONE[p.status] || 'neutral'}>{t(PAY_LABEL[p.status] || 'payPending')}</Badge>
                </div>
                <p className="mt-0.5 text-[11px] text-stone-500">
                  {[p.method, p.ref].filter(Boolean).join(' · ')}
                  {p.submittedAt ? ` — ${date(p.submittedAt)}` : ''}
                </p>
                {p.status === 'rejected' && p.note ? (
                  <p className="mt-1 flex items-start gap-1 text-[11.5px] font-semibold text-red-700">
                    <XCircle className="mt-0.5 h-3 w-3 shrink-0" />
                    {t('payRejectedNote')}: {p.note}
                  </p>
                ) : null}
                {p.status === 'approved' ? (
                  <p className="mt-1 flex items-center gap-1 text-[11.5px] font-semibold text-emerald-700">
                    <CheckCircle2 className="h-3 w-3" />
                    {date(p.decidedAt)}
                  </p>
                ) : null}
                {p.receiptUrl ? (
                  <a
                    href={p.receiptUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="mt-1 inline-block text-[11px] font-bold text-primary underline"
                  >
                    {t('viewDoc')}
                  </a>
                ) : null}
              </div>
            ))}
          </div>
        )}
      </div>

      <Flash msg={flash} />
    </div>
  );
}

function Cell({ label, value }) {
  return (
    <div className="rounded-xl bg-white/15 px-2.5 py-2 backdrop-blur">
      <p className="text-[9.5px] font-bold uppercase tracking-wide text-white/60">{label}</p>
      <p className="mt-0.5 truncate text-[12.5px] font-extrabold">{value}</p>
    </div>
  );
}
