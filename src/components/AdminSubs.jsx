import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  CreditCard,
  CheckCircle2,
  Ban,
  RefreshCw,
  Gift,
  Eye,
  Hourglass,
  AlertTriangle,
  History,
  X,
} from 'lucide-react';
import { db } from '../lib/db';
import { useLiveShared } from '../lib/useLive';
import { useLang } from '../hooks/lang';
import { typeLabel, BUSINESS_STATUS } from '../hooks/constants';
import {
  subInfo,
  usePlans,
  planForType,
  activateBusiness,
  grantPeriod,
  SUB_DAYS,
} from '../hooks/subs';
import { SmartImg, Badge, Loading, Empty, Flash, useFlash, inputCls, labelCls } from '../components/UI';

const FILTERS = [
  { key: 'all', label: 'all' },
  { key: 'trial', label: 'subBadgeTrial' },
  { key: 'active', label: 'subBadgeActive' },
  { key: 'expired', label: 'subBadgeExpired' },
  { key: 'none', label: 'subBadgeNone' },
];

export default function AdminSubs() {
  const { t, money, date, num } = useLang();
  const { plans } = usePlans();
  const [flash, showFlash] = useFlash();
  const [filter, setFilter] = useState('all');
  const [grantFor, setGrantFor] = useState(null);
  const [grantDays, setGrantDays] = useState(String(SUB_DAYS));
  const [busy, setBusy] = useState('');

  const bizQ = useLiveShared('businesses', { order: '-createdAt' });
  const bizData = useMemo(() => (Array.isArray(bizQ.data) ? bizQ.data : []), [bizQ.data]);
  const trialQ = useLiveShared('trial_usage', { order: '-createdAt' });
  const trials = useMemo(() => (Array.isArray(trialQ.data) ? trialQ.data : []), [trialQ.data]);
  const payQ = useLiveShared('payments', { order: '-createdAt' });
  const payments = useMemo(() => (Array.isArray(payQ.data) ? payQ.data : []), [payQ.data]);

  const rows = useMemo(
    () => bizData.map((biz) => ({ biz, sub: subInfo(biz, plans) })),
    [bizData, plans]
  );

  const counts = useMemo(() => {
    const c = { trial: 0, active: 0, expired: 0, none: 0, pendingPay: 0 };
    rows.forEach((r) => {
      c[r.sub.status] = (c[r.sub.status] || 0) + 1;
    });
    c.pendingPay = payments.filter((p) => p.status === 'pending').length;
    return c;
  }, [rows, payments]);

  const shown = filter === 'all' ? rows : rows.filter((r) => r.sub.status === filter);

  const act = async (key, fn, msg) => {
    setBusy(key);
    try {
      await fn();
      if (msg) showFlash(msg);
    } catch {
      showFlash(t('error'));
    } finally {
      setBusy('');
    }
  };

  const activate = (biz, override) =>
    act(
      biz.id,
      async () => {
        const res = await activateBusiness(biz, plans, { override });
        if (res.trialGranted) showFlash(t('trialGrantedMsg'));
        else if (res.reason === 'duplicate')
          showFlash(`${t('trialBlockedMsg')} — ${t('activateAnyway')}`);
        else if (res.reason === 'trial-used') showFlash(t('trialAlreadyUsed'));
        else showFlash(t('providerActivated'));
      }
    );

  const suspend = (biz) =>
    act(biz.id, () => db.updateShared('businesses', biz.id, { status: 'suspended' }), t('providerSuspendedMsg'));

  const grant = (biz, source) => {
    const days = Number(grantDays) || SUB_DAYS;
    const plan = planForType(plans, biz.type);
    act(biz.id, () => grantPeriod(biz, plan, days, source), t('subGranted'));
    setGrantFor(null);
  };

  return (
    <div>
      <div className="mb-3 grid grid-cols-2 gap-2 md:grid-cols-4">
        <Mini label={t('subStatsTrial')} value={num(counts.trial)} tone="amber" />
        <Mini label={t('subStatsActive')} value={num(counts.active)} tone="green" />
        <Mini label={t('subStatsExpired')} value={num(counts.expired)} tone="red" />
        <Mini label={t('subStatsPendingPay')} value={num(counts.pendingPay)} tone="primary" />
      </div>

      <div className="mb-3 flex gap-1.5 overflow-x-auto pb-1">
        {FILTERS.map((f) => (
          <button
            key={f.key}
            onClick={() => setFilter(f.key)}
            className={`shrink-0 rounded-full px-3 py-1.5 text-[11.5px] font-bold transition ${
              filter === f.key ? 'bg-primary text-white' : 'bg-white text-stone-600'
            }`}
          >
            {t(f.label)}
          </button>
        ))}
      </div>

      {bizQ.loading ? (
        <Loading label={t('loading')} />
      ) : shown.length === 0 ? (
        <Empty icon={CreditCard} title={t('noProvidersAdmin')} />
      ) : (
        <div className="space-y-2">
          {shown.map(({ biz, sub }) => (
            <div key={biz.id} className="rounded-2xl bg-white p-3 sand-shadow">
              <div className="flex flex-wrap items-center gap-3">
                <SmartImg src={biz.logo} alt="" icon={CreditCard} className="h-10 w-10 shrink-0 rounded-xl" />
                <div className="min-w-0 flex-1">
                  <Link to={`/providers/${biz.id}`} className="block truncate text-[13.5px] font-bold text-stone-900">
                    {biz.name}
                  </Link>
                  <p className="truncate text-[11.5px] text-stone-500">
                    {t(typeLabel(biz.type))} · {money(sub.plan.price)} ·{' '}
                    {sub.endsAt ? t('subEndsOn', { d: date(new Date(sub.endsAt).toISOString()) }) : t('subNone')}
                  </p>
                </div>
                <Badge
                  tone={sub.status === 'trial' ? 'amber' : sub.status === 'active' ? 'green' : sub.status === 'expired' ? 'red' : 'neutral'}
                >
                  {t(
                    sub.status === 'trial'
                      ? 'subBadgeTrial'
                      : sub.status === 'active'
                      ? 'subBadgeActive'
                      : sub.status === 'expired'
                      ? 'subBadgeExpired'
                      : 'subBadgeNone'
                  )}
                </Badge>
                <Badge tone={biz.status === 'active' ? 'green' : biz.status === 'suspended' ? 'red' : 'amber'}>
                  {t(BUSINESS_STATUS[biz.status] || 'pendingReview')}
                </Badge>
              </div>

              {sub.daysLeft != null && sub.activeSub ? (
                <p className="mt-1.5 text-[11px] font-semibold text-stone-500">
                  {sub.status === 'trial'
                    ? t('subTrialLeft', { n: sub.daysLeft })
                    : t('subLeft', { n: sub.daysLeft })}
                </p>
              ) : null}

              {biz.status === 'active' && sub.blocked ? (
                <p className="mt-1.5 flex items-center gap-1 rounded-lg bg-amber-50 px-2.5 py-1.5 text-[11px] font-bold text-amber-800">
                  <AlertTriangle className="h-3.5 w-3.5" />
                  {t('subHiddenPublic')}
                  {sub.sub && sub.sub.blockedBy ? ` · ${t('trialAlreadyUsed')}` : ''}
                </p>
              ) : null}

              <div className="mt-2 flex flex-wrap gap-1.5">
                {biz.status !== 'active' ? (
                  <>
                    <MiniBtn
                      icon={CheckCircle2}
                      onClick={() => activate(biz, false)}
                      disabled={busy === biz.id || sub.activeSub}
                    >
                      {t('activateNoTrial')}
                    </MiniBtn>
                    <MiniBtn icon={Gift} onClick={() => activate(biz, true)} disabled={busy === biz.id}>
                      {t('activateAnyway')}
                    </MiniBtn>
                  </>
                ) : (
                  <MiniBtn icon={Ban} danger onClick={() => suspend(biz)} disabled={busy === biz.id}>
                    {t('suspendProvider')}
                  </MiniBtn>
                )}
                <MiniBtn
                  icon={RefreshCw}
                  onClick={() => {
                    setGrantFor({ biz, source: 'manual' });
                    setGrantDays(String(Number(sub.plan.days) || SUB_DAYS));
                  }}
                >
                  {t('renewManual')}
                </MiniBtn>
                <MiniBtn
                  icon={Gift}
                  onClick={() => {
                    setGrantFor({ biz, source: 'promo' });
                    setGrantDays(String(Number(sub.plan.days) || SUB_DAYS));
                  }}
                >
                  {t('grantPromo')}
                </MiniBtn>
                <MiniBtn icon={Eye} onClick={() => window.open(`#/business/${biz.id}/subscription`, '_self')}>
                  {t('viewSubscription')}
                </MiniBtn>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* trial history */}
      <div className="mt-6 rounded-2xl bg-white p-3.5 sand-shadow">
        <p className="mb-2 flex items-center gap-1.5 font-display text-[13.5px] font-extrabold text-stone-900">
          <History className="h-4 w-4 text-primary" />
          {t('trialHistory')}
        </p>
        {trialQ.loading ? (
          <Loading label={t('loading')} />
        ) : trials.length === 0 ? (
          <p className="rounded-xl bg-stone-50 px-3 py-3 text-[12px] text-stone-500">{t('noTrialHistory')}</p>
        ) : (
          <div className="space-y-1.5">
            {trials.map((r) => (
              <div key={r.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-stone-50 px-3 py-2">
                <div className="min-w-0">
                  <p className="truncate text-[12.5px] font-bold text-stone-800">{r.businessName || '—'}</p>
                  <p className="truncate text-[11px] text-stone-500" dir="ltr">
                    {r.key}
                  </p>
                </div>
                <div className="flex items-center gap-1.5">
                  {r.override ? <Badge tone="amber">{t('trialOverrideRow')}</Badge> : null}
                  <span className="text-[11px] font-semibold text-stone-500">
                    {t('trialUsedAt', { d: date(r.startedAt) })}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* grant days modal */}
      {grantFor ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-stone-900/45" onClick={() => setGrantFor(null)} />
          <div className="relative w-full max-w-sm rounded-2xl bg-white p-4 shadow-2xl">
            <div className="mb-2 flex items-center justify-between">
              <p className="font-display text-[14.5px] font-extrabold text-stone-900">
                {grantFor.source === 'promo' ? t('grantPromo') : t('renewManual')}
              </p>
              <button onClick={() => setGrantFor(null)} className="text-stone-400 hover:text-stone-700">
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="mb-2 truncate text-[12px] text-stone-500">{grantFor.biz.name}</p>
            <label className={labelCls}>{t('grantDays')}</label>
            <input
              type="number"
              min="1"
              value={grantDays}
              onChange={(e) => setGrantDays(e.target.value)}
              className={inputCls}
              dir="ltr"
            />
            <button
              onClick={() => grant(grantFor.biz, grantFor.source)}
              className="mt-3 w-full rounded-xl bg-primary py-2.5 text-[13px] font-bold text-white"
            >
              {t('grant')}
            </button>
          </div>
        </div>
      ) : null}

      <Flash msg={flash} />
    </div>
  );
}

function Mini({ label, value, tone }) {
  const tones = {
    amber: 'text-amber-700',
    green: 'text-emerald-700',
    red: 'text-red-600',
    primary: 'text-primary',
  };
  return (
    <div className="rounded-xl bg-white px-3 py-2.5 sand-shadow">
      <p className="text-[10.5px] font-semibold text-stone-500">{label}</p>
      <p className={`mt-0.5 font-display text-lg font-extrabold ${tones[tone] || 'text-primary'}`}>{value}</p>
    </div>
  );
}

function MiniBtn({ icon: Icon, children, onClick, danger, disabled }) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className={`inline-flex items-center gap-1 rounded-lg px-2 py-1.5 text-[11px] font-bold transition disabled:opacity-40 ${
        danger ? 'text-red-600 hover:bg-red-50' : 'text-stone-600 hover:bg-stone-100'
      }`}
    >
      <Icon className="h-3.5 w-3.5" strokeWidth={2.1} />
      {children}
    </button>
  );
}
