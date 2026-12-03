import { useMemo, useState } from 'react';
import { useNavigate, useParams, Link } from 'react-router-dom';
import {
  ArrowLeft,
  Check,
  X,
  Truck,
  MapPin,
  Phone,
  MessageCircle,
  Star,
  Wallet,
  Clock,
  AlertTriangle,
} from 'lucide-react';
import { messaging } from '../lib/messaging';
import { useLiveShared } from '../lib/useLive';
import { useLang } from '../hooks/lang';
import { useSession } from '../hooks/useSession';
import { useBusiness } from '../hooks/business';
import {
  acceptRequest,
  updateRequest,
  submitQuote,
  recordPayment,
  isOpenJob,
  isBroadcast,
} from '../hooks/requests';
import { REQUEST_TYPES, REQ_STATUS_LABEL, REQ_TONE, ROADSIDE_PROBLEMS, SERVICE_MODES } from '../hooks/constants';
import { Badge, Loading, Modal, Flash, useFlash, inputCls, labelCls, Empty } from '../components/UI';
import { ReviewForm } from '../components/Reviews';

const optLabel = (list, value) => {
  const row = list.find((x) => x.value === value);
  return row ? row.label : '';
};

export default function RequestDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { t, money, date } = useLang();
  const { user } = useSession();
  const { businesses } = useBusiness();
  const [flash, showFlash] = useFlash();
  const [busy, setBusy] = useState(false);
  const [payOpen, setPayOpen] = useState(false);
  const [offerOpen, setOfferOpen] = useState(false);
  const [cancelOpen, setCancelOpen] = useState(false);
  const [cancelNote, setCancelNote] = useState('');
  const [priceDraft, setPriceDraft] = useState('');
  const [pay, setPay] = useState({ amount: '', method: 'cash', reference: '' });
  const [offer, setOffer] = useState({ available: true, price: '', condition: 'used', delivery: '', note: '' });
  const [reviewOpen, setReviewOpen] = useState(false);

  const reqQ = useLiveShared('requests', { filters: { id }, limit: 5 });
  const req = useMemo(() => {
    const rows = Array.isArray(reqQ.data) ? reqQ.data : [];
    return rows.find((r) => r.id === id) || null;
  }, [reqQ.data, id]);

  const quoteQ = useLiveShared('quotes', { filters: { requestId: id }, order: '-createdAt' });
  const quotes = useMemo(() => (Array.isArray(quoteQ.data) ? quoteQ.data : []), [quoteQ.data]);

  const payQ = useLiveShared('request_payments', { filters: { requestId: id }, order: '-createdAt' });
  const payments = useMemo(() => (Array.isArray(payQ.data) ? payQ.data : []), [payQ.data]);

  const reviewQ = useLiveShared('reviews', { filters: { requestId: id }, order: '-createdAt' });
  const review = useMemo(
    () => (Array.isArray(reviewQ.data) ? reviewQ.data : []).find((r) => !r.hidden) || null,
    [reviewQ.data]
  );

  if (reqQ.loading) return <Loading label={t('loading')} />;
  if (!req) {
    return (
      <div className="mx-auto max-w-md px-4 py-16 text-center">
        <AlertTriangle className="mx-auto mb-3 h-10 w-10 text-stone-300" />
        <p className="font-display text-lg font-bold text-stone-800">{t('requestNotFound')}</p>
        <Link to="/requests" className="mt-4 inline-block rounded-xl bg-primary px-4 py-2.5 text-sm font-bold text-white">
          {t('requestsTitle')}
        </Link>
      </div>
    );
  }

  const isCustomer = !!user && req.customerId === user.id;
  const myBiz = businesses.filter((b) => b.status === 'active');
  const myBizIds = myBiz.map((b) => b.id);
  const isProvider = !!user && (req.providerOwnerId === user.id || myBizIds.includes(req.providerId));
  const invitedIds = Array.isArray(req.invitedBusinessIds) ? req.invitedBusinessIds : [];
  const candidateBiz = myBiz.find((b) => invitedIds.includes(b.id) || (req.type === 'roadside' && isOpenJob(req))) || null;
  const myQuote = quotes.find((q) => myBizIds.includes(q.businessId)) || null;
  const typeRow = REQUEST_TYPES.find((x) => x.type === req.type) || REQUEST_TYPES.find((x) => x.value === req.type) || REQUEST_TYPES[0];
  const history = Array.isArray(req.history) ? req.history : [];
  const expired = req.quotesExpireAt && new Date(req.quotesExpireAt).getTime() < Date.now();

  const run = async (fn, msg) => {
    setBusy(true);
    try {
      await fn();
      if (msg) showFlash(msg);
    } catch (e) {
      const code = e && e.code;
      if (code === 'EXPECT_FAILED') showFlash(t('jobTakenMsg'));
      else showFlash(t('error'));
    } finally {
      setBusy(false);
    }
  };

  const setStatus = (status, extra) =>
    run(
      () => updateRequest(req, { status, ...(extra || {}) }, { id: user.id, name: req.customerName }),
      t('requestUpdated')
    );

  const accept = () =>
    run(async () => {
      if (!candidateBiz) throw new Error('NO_BUSINESS');
      await acceptRequest(req, candidateBiz, user);
      showFlash(t('requestUpdated'));
    });

  const contact = async (ownerId) => {
    if (!ownerId) return showFlash(t('error'));
    try {
      const ch = await messaging.createDM(ownerId);
      navigate(`/chat/${ch.id}`);
    } catch {
      showFlash(t('error'));
    }
  };

  const sendOffer = () =>
    run(async () => {
      if (!candidateBiz) throw new Error('NO_BUSINESS');
      if (myQuote) throw new Error('ALREADY');
      await submitQuote(req, candidateBiz, offer, user);
      setOfferOpen(false);
      showFlash(t('offerSent'));
    }, null);

  const addPayment = () =>
    run(async () => {
      if (!pay.amount) throw new Error('NO_AMOUNT');
      await recordPayment(req, user, { ...pay, payerName: req.customerName, payeeName: req.providerName });
      setPayOpen(false);
      setPay({ amount: '', method: 'cash', reference: '' });
      showFlash(t('paymentRecordedMsg'));
    });

  const statusBadge = <Badge tone={REQ_TONE[req.status] || 'neutral'}>{t(REQ_STATUS_LABEL[req.status] || 'reqStNew')}</Badge>;

  return (
    <div className="mx-auto w-full max-w-4xl px-4 py-4 pb-24 md:px-8 md:py-6">
      <button onClick={() => navigate(-1)} className="mb-3 inline-flex items-center gap-1.5 text-[13px] font-bold text-stone-500">
        <ArrowLeft className="h-4 w-4 rtl:rotate-180" />
        {t('back')}
      </button>

      <div className="rounded-2xl bg-white p-4 sand-shadow">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="font-mono text-[11px] font-bold text-stone-400">{req.number}</p>
            <h1 className="font-display text-lg font-extrabold text-stone-900">{t(typeRow.label)}</h1>
            <p className="text-[11.5px] text-stone-500">{date(req.createdAt)}</p>
          </div>
          {statusBadge}
        </div>

        <div className="mt-3 grid gap-2 sm:grid-cols-2">
          {req.partName ? (
            <Field label={t('partDetails')} value={`${req.partName}${req.partBrand ? ` · ${req.partBrand}` : ''}`} />
          ) : null}
          {req.problem ? <Field label={t('problemType')} value={t(optLabel(ROADSIDE_PROBLEMS, req.problem) || 'rs_towing')} /> : null}
          {req.serviceMode ? <Field label={t('serviceMode')} value={t(optLabel(SERVICE_MODES, req.serviceMode) || 'modeGarage')} /> : null}
          {req.vehicle && (req.vehicle.make || req.vehicle.model) ? (
            <Field label={t('vehicleInfo')} value={[req.vehicle.make, req.vehicle.model, req.vehicle.year].filter(Boolean).join(' ')} />
          ) : null}
          {req.slotAt ? <Field label={t('preferredSlot')} value={new Date(req.slotAt).toLocaleString()} /> : null}
          {req.providerName ? <Field label={t('providerInfo')} value={req.providerName} /> : null}
          {req.locationLabel || req.location ? (
            <Field label={t('locationLabel')} value={req.locationLabel || `${req.location.lat.toFixed(3)}, ${req.location.lng.toFixed(3)}`} />
          ) : null}
          {req.destination ? <Field label={t('towingDestination')} value={req.destination} /> : null}
          {req.price ? <Field label={t('providerPrice')} value={money(req.price)} /> : null}
        </div>

        {req.description ? (
          <p className="mt-3 whitespace-pre-line text-[13px] leading-relaxed text-stone-700">{req.description}</p>
        ) : null}

        {req.location ? (
          <a
            href={`https://www.google.com/maps?q=${req.location.lat},${req.location.lng}`}
            target="_blank"
            rel="noreferrer"
            className="mt-3 inline-flex items-center gap-1.5 rounded-lg bg-primary/10 px-2.5 py-1.5 text-[11.5px] font-bold text-primary"
          >
            <MapPin className="h-3.5 w-3.5" />
            {t('openMaps')}
          </a>
        ) : null}

        {/* actions */}
        <div className="mt-4 flex flex-wrap gap-2">
          {isProvider ? (
            <>
              {req.status === 'accepted' ? (
                <ActionBtn icon={Truck} onClick={() => setStatus('on_way')} disabled={busy}>{t('onWay')}</ActionBtn>
              ) : null}
              {['accepted', 'on_way'].includes(req.status) ? (
                <ActionBtn icon={MapPin} onClick={() => setStatus('arrived')} disabled={busy}>{t('markArrived')}</ActionBtn>
              ) : null}
              {['arrived', 'accepted', 'on_way'].includes(req.status) ? (
                <ActionBtn icon={Check} onClick={() => setStatus('in_progress')} disabled={busy}>{t('startWork')}</ActionBtn>
              ) : null}
              {req.status === 'in_progress' ? (
                <ActionBtn
                  icon={Check}
                  onClick={() =>
                    run(
                      () =>
                        updateRequest(
                          req,
                          { status: 'completed', price: Number(priceDraft) || Number(req.price) || 0, completedAt: new Date().toISOString(), note: '' },
                          { id: user.id, name: req.providerName }
                        ),
                      t('requestUpdated')
                    )
                  }
                  disabled={busy}
                >
                  {t('markComplete')}
                </ActionBtn>
              ) : null}
              {req.customerPhone ? (
                <>
                  <a
                    href={`tel:${String(req.customerPhone).replace(/\s/g, '')}`}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-stone-200 px-3 py-2 text-[12px] font-bold text-stone-700"
                  >
                    <Phone className="h-3.5 w-3.5" />
                    {t('callSeller')}
                  </a>
                  <button
                    onClick={() => contact(req.customerId)}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-stone-200 px-3 py-2 text-[12px] font-bold text-stone-700"
                  >
                    <MessageCircle className="h-3.5 w-3.5" />
                    {t('messageSeller')}
                  </button>
                </>
              ) : null}
            </>
          ) : null}

          {!isProvider && candidateBiz && !req.providerId && isOpenJob(req) ? (
            <ActionBtn icon={Check} onClick={accept} disabled={busy}>{t('acceptJob')}</ActionBtn>
          ) : null}

          {isProvider && req.status === 'in_progress' ? (
            <input
              value={priceDraft}
              onChange={(e) => setPriceDraft(e.target.value)}
              inputMode="numeric"
              placeholder={t('providerPrice')}
              className="w-40 rounded-xl border border-stone-200 px-3 py-2 text-[12px]"
            />
          ) : null}

          {isCustomer && ['new', 'waiting', 'accepted', 'on_way', 'arrived'].includes(req.status) ? (
            <>
              <button
                onClick={() => setCancelOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-stone-200 px-3 py-2 text-[12px] font-bold text-stone-600"
              >
                <X className="h-3.5 w-3.5" />
                {t('cancelReq')}
              </button>
              <button
                onClick={() => setPayOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-stone-200 px-3 py-2 text-[12px] font-bold text-stone-600"
              >
                <Wallet className="h-3.5 w-3.5" />
                {t('recordPaymentTitle')}
              </button>
            </>
          ) : null}

          {isCustomer && req.status === 'completed' && !req.customerConfirmed ? (
            <ActionBtn
              icon={Check}
              onClick={() =>
                run(
                  () => updateRequest(req, { customerConfirmed: true, confirmedAt: new Date().toISOString() }, { id: user.id }),
                  t('customerConfirmedMsg')
                )
              }
              disabled={busy}
            >
              {t('confirmDone')}
            </ActionBtn>
          ) : null}

          {isCustomer && req.status === 'completed' && req.customerConfirmed && !review && req.providerId ? (
            <ActionBtn icon={Star} onClick={() => setReviewOpen(true)} disabled={busy}>{t('leaveReview')}</ActionBtn>
          ) : null}

          {candidateBiz && req.type === 'part' && !myQuote && !expired && req.status !== 'cancelled' ? (
            <ActionBtn icon={Wallet} onClick={() => setOfferOpen(true)} disabled={busy}>{t('sendOffer')}</ActionBtn>
          ) : null}
          {req.type === 'part' && expired ? <Badge tone="neutral">{t('quotesExpired')}</Badge> : null}
        </div>
      </div>

      {/* offers */}
      {req.type === 'part' ? (
        <div className="mt-3 rounded-2xl bg-white p-4 sand-shadow">
          <p className="mb-2 font-display text-[14px] font-extrabold text-stone-900">{t('quotesTitle')}</p>
          {quotes.length === 0 ? (
            <p className="text-[12.5px] text-stone-500">{t('noQuotes')}</p>
          ) : (
            <div className="space-y-2">
              {quotes.map((q) => (
                <div key={q.id} className="rounded-xl border border-stone-100 p-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate text-[13px] font-bold text-stone-900">{q.businessName}</p>
                      <Badge tone={q.available ? 'green' : 'red'}>{t(q.available ? 'quoteAvailable' : 'quoteNotAvailable')}</Badge>
                    </div>
                    <p className="shrink-0 text-[13.5px] font-extrabold text-primary">{q.price ? money(q.price) : '—'}</p>
                  </div>
                  {q.delivery || q.note ? (
                    <p className="mt-1.5 text-[12px] leading-snug text-stone-600">
                      {[q.delivery, q.note].filter(Boolean).join(' · ')}
                    </p>
                  ) : null}
                  {isCustomer ? (
                    <button
                      onClick={() => contact(q.ownerId)}
                      className="mt-2 inline-flex items-center gap-1.5 rounded-lg bg-primary px-3 py-1.5 text-[11.5px] font-bold text-white"
                    >
                      <MessageCircle className="h-3.5 w-3.5" />
                      {t('contactShop')}
                    </button>
                  ) : null}
                </div>
              ))}
            </div>
          )}
          {!isCustomer && myQuote ? (
            <p className="mt-2 text-[11.5px] font-bold text-emerald-700">{t('yourOffer')}: {money(myQuote.price)}</p>
          ) : null}
        </div>
      ) : null}

      {/* review */}
      {reviewOpen && isCustomer ? (
        <div className="mt-3">
          <ReviewForm req={req} businessId={req.providerId} onDone={() => setReviewOpen(false)} />
        </div>
      ) : null}
      {review ? (
        <div className="mt-3 rounded-2xl bg-white p-4 sand-shadow">
          <p className="mb-1 font-display text-[14px] font-extrabold text-stone-900">{t('reviewsTitle')}</p>
          <p className="text-[12.5px] text-stone-600">
            {t('reviewOverall')}: {review.stars && review.stars.overall}
          </p>
          {review.text ? <p className="mt-1 text-[12.5px] text-stone-700">{review.text}</p> : null}
          <Link to={`/providers/${req.providerId}`} className="mt-1.5 inline-block text-[11.5px] font-bold text-primary">
            {t('viewProfile')}
          </Link>
        </div>
      ) : null}

      {/* payments */}
      <div className="mt-3 rounded-2xl bg-white p-4 sand-shadow">
        <p className="mb-1 font-display text-[14px] font-extrabold text-stone-900">{t('paymentsHistory')}</p>
        <p className="mb-2 text-[10.5px] leading-snug text-stone-400">{t('recordedByUsers')}</p>
        {payments.length === 0 ? (
          <p className="text-[12.5px] text-stone-500">{t('paymentsEmpty')}</p>
        ) : (
          <div className="space-y-1.5">
            {payments.map((p) => (
              <div key={p.id} className="flex items-center justify-between gap-2 rounded-xl border border-stone-100 px-3 py-2">
                <div className="min-w-0">
                  <p className="text-[12.5px] font-bold text-stone-800">
                    {money(p.amount)} · {t(p.method === 'cash' ? 'payCash' : 'payTransfer')}
                  </p>
                  <p className="truncate text-[10.5px] text-stone-400">
                    {p.reference || ''} {p.createdAt ? date(p.createdAt) : ''}
                  </p>
                </div>
                <Badge tone={p.status === 'confirmed' ? 'green' : 'amber'}>
                  {p.status === 'confirmed' ? t('markConfirmed') : t('recordedByUsers').split('—')[0]}
                </Badge>
              </div>
            ))}
          </div>
        )}
        {!isCustomer && isProvider ? (
          <button
            onClick={() => setPayOpen(true)}
            className="mt-2 inline-flex items-center gap-1.5 rounded-lg border border-stone-200 px-3 py-1.5 text-[11.5px] font-bold text-stone-600"
          >
            <Wallet className="h-3.5 w-3.5" />
            {t('recordPaymentBtn')}
          </button>
        ) : null}
      </div>

      {/* timeline */}
      <div className="mt-3 rounded-2xl bg-white p-4 sand-shadow">
        <p className="mb-2 font-display text-[14px] font-extrabold text-stone-900">{t('timeline')}</p>
        <ol className="relative space-y-2.5 ps-4">
          <span className="absolute inset-y-1 start-1 w-px bg-stone-200" />
          {history.slice().reverse().map((h, i) => (
            <li key={i} className="relative">
              <span className="absolute -start-3.5 top-1 h-2 w-2 rounded-full bg-primary ring-2 ring-white" />
              <p className="text-[12.5px] font-bold text-stone-800">{t(REQ_STATUS_LABEL[h.status] || 'reqStNew')}</p>
              <p className="text-[10.5px] text-stone-400">
                {h.at ? new Date(h.at).toLocaleString() : ''} {h.byName ? `· ${h.byName}` : ''}
              </p>
              {h.note ? <p className="text-[11.5px] text-stone-600">{h.note}</p> : null}
            </li>
          ))}
        </ol>
      </div>

      {/* modals */}
      <Modal open={cancelOpen} onClose={() => setCancelOpen(false)} title={t('cancelReq')}>
        <textarea value={cancelNote} onChange={(e) => setCancelNote(e.target.value)} rows={3} placeholder={t('cancelReasonPh')} className={inputCls} />
        <button
          onClick={() =>
            run(async () => {
              await updateRequest(req, { status: 'cancelled', note: cancelNote, cancelledBy: 'customer' }, { id: user.id, name: req.customerName });
              setCancelOpen(false);
              showFlash(t('requestUpdated'));
            })
          }
          className="mt-3 w-full rounded-xl bg-secondary py-3 text-sm font-bold text-white"
        >
          {t('cancelReq')}
        </button>
      </Modal>

      <Modal open={payOpen} onClose={() => setPayOpen(false)} title={t('recordPaymentTitle')}>
        <label className={labelCls}>{t('payAmount')}</label>
        <input value={pay.amount} onChange={(e) => setPay({ ...pay, amount: e.target.value })} inputMode="numeric" className={inputCls} />
        <label className={`${labelCls} mt-3`}>{t('payMethod')}</label>
        <select value={pay.method} onChange={(e) => setPay({ ...pay, method: e.target.value })} className={inputCls}>
          <option value="cash">{t('payCash')}</option>
          <option value="transfer">{t('payTransfer')}</option>
        </select>
        <label className={`${labelCls} mt-3`}>{t('payReference')}</label>
        <input value={pay.reference} onChange={(e) => setPay({ ...pay, reference: e.target.value })} className={inputCls} dir="ltr" />
        <p className="mt-2 text-[10.5px] leading-snug text-stone-400">{t('recordedByUsers')}</p>
        <button onClick={addPayment} className="mt-3 w-full rounded-xl bg-primary py-3 text-sm font-bold text-white">
          {t('recordPaymentBtn')}
        </button>
      </Modal>

      <Modal open={offerOpen} onClose={() => setOfferOpen(false)} title={t('sendOffer')}>
        <label className={labelCls}>{t('quoteAvailable')}</label>
        <select
          value={offer.available ? 'yes' : 'no'}
          onChange={(e) => setOffer({ ...offer, available: e.target.value === 'yes' })}
          className={inputCls}
        >
          <option value="yes">{t('quoteAvailable')}</option>
          <option value="no">{t('quoteNotAvailable')}</option>
        </select>
        <label className={`${labelCls} mt-3`}>{t('quotePrice')}</label>
        <input value={offer.price} onChange={(e) => setOffer({ ...offer, price: e.target.value })} inputMode="numeric" className={inputCls} />
        <label className={`${labelCls} mt-3`}>{t('quoteCondition')}</label>
        <select value={offer.condition} onChange={(e) => setOffer({ ...offer, condition: e.target.value })} className={inputCls}>
          <option value="new">{t('cond_new')}</option>
          <option value="used">{t('cond_used')}</option>
        </select>
        <label className={`${labelCls} mt-3`}>{t('quoteDelivery')}</label>
        <input value={offer.delivery} onChange={(e) => setOffer({ ...offer, delivery: e.target.value })} className={inputCls} />
        <label className={`${labelCls} mt-3`}>{t('quoteNote')}</label>
        <textarea value={offer.note} onChange={(e) => setOffer({ ...offer, note: e.target.value })} rows={2} className={inputCls} />
        <button onClick={sendOffer} disabled={busy} className="mt-3 w-full rounded-xl bg-primary py-3 text-sm font-bold text-white disabled:opacity-60">
          {t('sendOffer')}
        </button>
      </Modal>

      <Flash msg={flash} />
    </div>
  );
}

function Field({ label, value }) {
  if (!value) return null;
  return (
    <div>
      <p className="text-[10.5px] font-bold uppercase tracking-wide text-stone-400">{label}</p>
      <p className="text-[12.5px] font-semibold text-stone-800">{value}</p>
    </div>
  );
}

function ActionBtn({ icon: Icon, children, onClick, disabled }) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-3.5 py-2 text-[12px] font-bold text-white disabled:opacity-60"
    >
      <Icon className="h-3.5 w-3.5" />
      {children}
    </button>
  );
}
