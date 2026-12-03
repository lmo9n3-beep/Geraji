import { useMemo, useState } from 'react';
import { Wallet, CheckCircle2, XCircle, ExternalLink, Hourglass } from 'lucide-react';
import { useLiveShared } from '../lib/useLive';
import { useLang } from '../hooks/lang';
import { approvePayment, rejectPayment, usePlans } from '../hooks/subs';
import { SmartImg, Badge, Loading, Empty, Flash, useFlash, inputCls, labelCls } from '../components/UI';

const TONE = { pending: 'amber', approved: 'green', rejected: 'red' };
const LABEL = { pending: 'payPending', approved: 'payApproved', rejected: 'payRejected' };

export default function AdminPayments() {
  const { t, money, date } = useLang();
  const { plans } = usePlans();
  const [flash, showFlash] = useFlash();
  const [rejectFor, setRejectFor] = useState(null);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState('');

  const payQ = useLiveShared('payments', { order: '-createdAt' });
  const payments = useMemo(() => (Array.isArray(payQ.data) ? payQ.data : []), [payQ.data]);

  const bizQ = useLiveShared('businesses', { order: '-createdAt' });
  const businesses = useMemo(() => (Array.isArray(bizQ.data) ? bizQ.data : []), [bizQ.data]);
  const bizById = useMemo(() => {
    const map = {};
    businesses.forEach((b) => {
      map[b.id] = b;
    });
    return map;
  }, [businesses]);

  const pending = payments.filter((p) => p.status === 'pending');
  const decided = payments.filter((p) => p.status !== 'pending');

  const approve = async (payment) => {
    const biz = bizById[payment.businessId];
    if (!biz) return showFlash(t('error'));
    setBusy(payment.id);
    try {
      await approvePayment(payment, biz, plans);
      showFlash(t('payApprovedMsg'));
    } catch (e) {
      showFlash(e && e.code === 'EXPECT_FAILED' ? t('payAlreadyDecided') : t('error'));
    } finally {
      setBusy('');
    }
  };

  const reject = async () => {
    const payment = rejectFor;
    setRejectFor(null);
    if (!payment) return;
    setBusy(payment.id);
    try {
      await rejectPayment(payment, note.trim());
      showFlash(t('payRejectedMsg'));
      setNote('');
    } catch (e) {
      showFlash(e && e.code === 'EXPECT_FAILED' ? t('payAlreadyDecided') : t('error'));
    } finally {
      setBusy('');
    }
  };

  const row = (p, withActions) => (
    <div key={p.id} className="rounded-2xl bg-white p-3 sand-shadow">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0 flex-1">
          <p className="truncate text-[13.5px] font-bold text-stone-900">{p.businessName || '—'}</p>
          <p className="text-[11.5px] text-stone-500">
            {p.planName || p.planKey} · {money(p.amount)} · {t('subDays', { n: Number(p.days) || 0 })}
          </p>
          <p className="mt-0.5 text-[11px] text-stone-400">
            {[p.method, p.ref].filter(Boolean).join(' · ')}
            {p.submittedAt || p.createdAt ? ` — ${date(p.submittedAt || p.createdAt)}` : ''}
          </p>
          {p.note ? (
            <p className="mt-1 text-[11.5px] font-semibold text-red-700">
              {t('payRejectedNote')}: {p.note}
            </p>
          ) : null}
        </div>
        <Badge tone={TONE[p.status] || 'neutral'}>{t(LABEL[p.status] || 'payPending')}</Badge>
      </div>

      <div className="mt-2 flex flex-wrap items-center gap-1.5">
        {p.receiptUrl ? (
          <a
            href={p.receiptUrl}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 rounded-lg bg-stone-100 px-2 py-1.5 text-[11px] font-bold text-stone-700"
          >
            <ExternalLink className="h-3.5 w-3.5" />
            {t('payReceipt')}
          </a>
        ) : null}
        {p.receiptUrl ? (
          <SmartImg src={p.receiptUrl} alt="" icon={Wallet} className="h-10 w-10 rounded-lg" />
        ) : null}
        {withActions ? (
          <>
            <button
              onClick={() => approve(p)}
              disabled={busy === p.id}
              className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1.5 text-[11px] font-bold text-white disabled:opacity-50"
            >
              <CheckCircle2 className="h-3.5 w-3.5" />
              {t('approvePay')}
            </button>
            <button
              onClick={() => {
                setRejectFor(p);
                setNote('');
              }}
              disabled={busy === p.id}
              className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-[11px] font-bold text-red-600 hover:bg-red-50 disabled:opacity-50"
            >
              <XCircle className="h-3.5 w-3.5" />
              {t('rejectPay')}
            </button>
          </>
        ) : null}
      </div>
    </div>
  );

  return (
    <div>
      <p className="mb-2 flex items-center gap-1.5 font-display text-[14px] font-extrabold text-stone-900">
        <Hourglass className="h-4 w-4 text-primary" />
        {t('pendingPayQueue')}
        {pending.length ? (
          <span className="rounded-full bg-secondary px-1.5 text-[10px] text-white">{pending.length}</span>
        ) : null}
      </p>

      {payQ.loading ? (
        <Loading label={t('loading')} />
      ) : pending.length === 0 ? (
        <Empty icon={Wallet} title={t('noPendingPay')} />
      ) : (
        <div className="space-y-2">{pending.map((p) => row(p, true))}</div>
      )}

      <p className="mb-2 mt-6 font-display text-[14px] font-extrabold text-stone-900">{t('payHistory')}</p>
      {decided.length === 0 ? (
        <p className="rounded-xl bg-stone-50 px-3 py-3 text-[12px] text-stone-500">{t('noPayments')}</p>
      ) : (
        <div className="space-y-2">{decided.map((p) => row(p, false))}</div>
      )}

      {rejectFor ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-stone-900/45" onClick={() => setRejectFor(null)} />
          <div className="relative w-full max-w-sm rounded-2xl bg-white p-4 shadow-2xl">
            <p className="mb-2 font-display text-[14.5px] font-extrabold text-stone-900">{t('rejectPay')}</p>
            <label className={labelCls}>{t('rejectReason')}</label>
            <textarea value={note} onChange={(e) => setNote(e.target.value)} rows={3} className={inputCls} />
            <div className="mt-3 flex gap-2">
              <button
                onClick={() => setRejectFor(null)}
                className="flex-1 rounded-xl border border-stone-200 py-2.5 text-[12.5px] font-bold text-stone-600"
              >
                {t('cancel')}
              </button>
              <button
                onClick={reject}
                disabled={!note.trim()}
                className="flex-1 rounded-xl bg-red-600 py-2.5 text-[12.5px] font-bold text-white disabled:opacity-50"
              >
                {t('rejectPay')}
              </button>
            </div>
          </div>
        </div>
      ) : null}

      <Flash msg={flash} />
    </div>
  );
}
