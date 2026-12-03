import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  MapPin,
  Phone,
  MessageCircle,
  Share2,
  Flag,
  Heart,
  Star,
  Clock,
  Wrench,
  Car as CarIcon,
  BadgeCheck,
  ShieldCheck,
  Lock,
  Upload,
  Pencil,
  Compass,
  Building2,
  CheckCircle2,
  XCircle,
} from 'lucide-react';
import { db } from '../lib/db';
import { storage } from '../lib/storage';
import { messaging } from '../lib/messaging';
import { share } from '../lib/share';
import { useLiveShared } from '../lib/useLive';
import { useLang } from '../hooks/lang';
import { useSession } from '../hooks/useSession';
import { useBizFavorites } from '../hooks/useBizFavorites';
import { useServiceCats } from '../hooks/serviceCats';
import { subInfo, usePlans } from '../hooks/subs';
import { useReviews } from '../hooks/requests';
import { ReviewList, ReplyBox } from '../components/Reviews';
import ListingCard from '../components/ListingCard';
import {
  BUSINESS_STATUS,
  VERIF_STATUS,
  VERIFICATION_KINDS,
  WILAYAS,
  typeLabel,
  groupOfType,
  wilayaLabel,
} from '../hooks/constants';
import {
  SmartImg,
  Badge,
  Loading,
  Modal,
  Flash,
  useFlash,
  inputCls,
  Spinner,
} from '../components/UI';

const APP_URL = import.meta.env.VITE_APP_URL || window.location.origin;

export default function BusinessProfile() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { t, money, num, lang } = useLang();
  const { user, signIn } = useSession();
  const { ids, toggle } = useBizFavorites();
  const { byKey } = useServiceCats();
  const { plans } = usePlans();
  const [flash, showFlash] = useFlash();

  const bizQ = useLiveShared('businesses', { filters: { id }, limit: 5 });
  const biz = useMemo(() => {
    const rows = Array.isArray(bizQ.data) ? bizQ.data : [];
    return rows.find((r) => r.id === id) || null;
  }, [bizQ.data, id]);

  const svcQ = useLiveShared('services', { filters: { businessId: id }, order: '-createdAt' });
  const services = useMemo(() => {
    const rows = Array.isArray(svcQ.data) ? svcQ.data : [];
    return rows.filter((s) => s.status !== 'paused' || s.ownerId === (user && user.id));
  }, [svcQ.data, user]);

  const listQ = useLiveShared('listings', { filters: { businessId: id }, order: '-createdAt' });
  const listings = useMemo(
    () => (Array.isArray(listQ.data) ? listQ.data : []).filter((l) => l.status === 'active' || l.status === 'sold'),
    [listQ.data]
  );

  const verifQ = useLiveShared('verifications', { filters: { businessId: id }, order: '-createdAt' });
  const verifs = useMemo(() => (Array.isArray(verifQ.data) ? verifQ.data : []), [verifQ.data]);

  const [reportOpen, setReportOpen] = useState(false);
  const [reason, setReason] = useState('');
  const [docKind, setDocKind] = useState(null);
  const [docUploading, setDocUploading] = useState(false);
  const [replyFor, setReplyFor] = useState(null);
  const { rows: reviews, rating: reviewRating, count: reviewCount } = useReviews(id);
  const fileRef = useRef(null);
  const counted = useRef(false);

  const isMine = !!user && !!biz && biz.ownerId === user.id;
  const sub = subInfo(biz, plans);
  const visible = !!biz && (isMine || (biz.status === 'active' && sub.publicOk));

  useEffect(() => {
    if (!visible || counted.current || !biz) return;
    counted.current = true;
    db.incrementShared('businesses', biz.id, 'views').catch(() => {});
  }, [visible, biz && biz.id]);

  if (bizQ.loading) return <Loading label={t('loading')} />;

  if (!visible) {
    return (
      <div className="mx-auto max-w-md px-4 py-16 text-center">
        <Building2 className="mx-auto mb-3 h-10 w-10 text-stone-300" />
        <p className="font-display text-lg font-bold text-stone-800">{t('providerNotFound')}</p>
        <Link to="/directory/mechanics" className="mt-4 inline-block rounded-xl bg-primary px-4 py-2.5 text-sm font-bold text-white">
          {t('directory')}
        </Link>
      </div>
    );
  }

  const areas = Array.isArray(biz.coverageWilayas) ? biz.coverageWilayas : [];
  const extraAreas = Array.isArray(biz.coverageAreas) ? biz.coverageAreas : [];
  const specialties = Array.isArray(biz.specialties) ? biz.specialties : [];
  const photos = Array.isArray(biz.photos) ? biz.photos.filter(Boolean) : [];
  const badges = biz.badges || {};

  const catLabel = (key) => {
    const row = byKey(key);
    if (!row) return '';
    const ar = row.nameAr || row.nameFr || '';
    const fr = row.nameFr || row.nameAr || '';
    return lang === 'ar' ? ar : fr;
  };

  const needAuth = (fn) => {
    if (!user) {
      showFlash(t('signInToContact'));
      signIn();
      return;
    }
    fn();
  };

  const call = () => {
    if (biz.phone) window.location.href = `tel:${String(biz.phone).replace(/\s/g, '')}`;
  };

  const wa = () =>
    share.whatsapp(biz.whatsapp || biz.phone, `${t('contactProvider')} — ${biz.name}`);

  const message = () =>
    needAuth(async () => {
      if (!biz.ownerId) return;
      if (isMine) return showFlash(t('myProfile'));
      try {
        const ch = await messaging.createDM(biz.ownerId);
        navigate(`/chat/${ch.id}`);
      } catch {
        showFlash(t('error'));
      }
    });

  const doShare = async () => {
    const r = await share.link({
      title: biz.name,
      text: `${biz.name} — ${t(typeLabel(biz.type))}`,
      url: `${APP_URL}/#/providers/${biz.id}`,
    });
    if (r === 'copied') showFlash(t('copied'));
  };

  const onFav = async () => {
    if (!user) {
      showFlash(t('signInToSave'));
      signIn();
      return;
    }
    await toggle(biz.id);
  };

  const submitReport = async () => {
    if (!reason.trim()) return;
    try {
      await db.insertShared('reports', {
        kind: 'business',
        businessId: biz.id,
        businessName: biz.name,
        reason: reason.trim(),
        reporterId: user ? user.id : null,
        handled: false,
      });
      setReportOpen(false);
      setReason('');
      showFlash(t('reportSent'));
    } catch {
      showFlash(t('error'));
    }
  };

  const latestByKind = (kind) => verifs.find((v) => v.kind === kind) || null;

  const startVerification = (kind) => {
    if (kind === 'phone') {
      requestDoc(kind, null);
      return;
    }
    setDocKind(kind);
    if (fileRef.current) fileRef.current.click();
  };

  const onPickDoc = async (e) => {
    const file = (e.target.files || [])[0];
    e.target.value = '';
    if (!file || !docKind) return;
    setDocUploading(true);
    try {
      const { url } = await storage.upload(file, file.name, { private: true });
      if (url) await requestDoc(docKind, url);
    } catch {
      showFlash(t('error'));
    } finally {
      setDocUploading(false);
      setDocKind(null);
    }
  };

  const requestDoc = async (kind, docUrl) => {
    try {
      await db.insertShared(
        'verifications',
        {
          businessId: biz.id,
          businessName: biz.name,
          ownerId: biz.ownerId,
          kind,
          status: 'pending',
          docUrl: docUrl || '',
          note: '',
          submittedAt: new Date().toISOString(),
        },
        undefined,
        { groupId: 'key:verification', visibleTo: 'creator-and-admin' }
      );
      showFlash(t('docSent'));
    } catch {
      showFlash(t('error'));
    }
  };

  const vState = (kind) => {
    if (kind === 'approved') return { on: !!badges.approved, canRequest: false };
    const row = latestByKind(kind);
    return {
      on: !!badges[kind],
      row,
      canRequest: !badges[kind] && (!row || row.status === 'rejected'),
      pending: row && row.status === 'pending',
    };
  };

  return (
    <div className="mx-auto w-full max-w-5xl px-4 py-4 md:px-8 md:py-6">
      <button
        onClick={() => (window.history.length > 1 ? navigate(-1) : navigate('/directory/mechanics'))}
        className="mb-3 inline-flex items-center gap-1.5 text-[13px] font-bold text-stone-500 transition hover:text-stone-800"
      >
        <ArrowLeft className="h-4 w-4 rtl:rotate-180" />
        {t('back')}
      </button>

      {biz.status !== 'active' ? (
        <div className="mb-3 rounded-xl bg-amber-50 px-4 py-3 text-[12.5px] font-semibold text-amber-800">
          {biz.status === 'suspended' ? t('profileSuspended') : t('pendingBody')}
        </div>
      ) : null}

      {isMine && sub.blocked ? (
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-amber-50 px-4 py-3">
          <p className="text-[12.5px] font-semibold text-amber-800">{t('subHiddenPublic')}</p>
          <Link
            to={`/business/${biz.id}/subscription`}
            className="rounded-lg bg-amber-900 px-3 py-1.5 text-[11.5px] font-bold text-white"
          >
            {t('subPayNow')}
          </Link>
        </div>
      ) : null}

      <div className="md:grid md:grid-cols-[1fr_320px] md:gap-6">
        <div className="min-w-0">
          {/* identity card */}
          <div className="relative overflow-hidden rounded-3xl bg-primary p-5 text-white shadow-lg shadow-primary/20">
            <div className="pattern-lattice absolute inset-0" />
            <div className="relative flex items-start gap-3.5">
              <SmartImg
                src={biz.logo || photos[0]}
                alt={biz.name}
                icon={Wrench}
                className="h-16 w-16 shrink-0 rounded-2xl ring-2 ring-white/30"
              />
              <div className="min-w-0 flex-1">
                <h1 className="font-display text-xl font-extrabold leading-tight">{biz.name}</h1>
                <p className="mt-0.5 text-[12.5px] font-semibold text-white/80">{t(typeLabel(biz.type))}</p>
                <div className="mt-2 flex flex-wrap items-center gap-1.5">
                  {badges.phone ? <HeadBadge icon={Phone} label={t('vPhone')} /> : null}
                  {badges.identity ? <HeadBadge icon={BadgeCheck} label={t('vIdentity')} /> : null}
                  {badges.business ? <HeadBadge icon={ShieldCheck} label={t('vBusiness')} /> : null}
                  {badges.approved ? <HeadBadge icon={Star} label={t('vApproved')} /> : null}
                </div>
              </div>
            </div>

            <div className="relative mt-4 flex flex-wrap items-center gap-2">
              <button
                onClick={() => needAuth(call)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-white px-3.5 py-2 text-[12.5px] font-bold text-primary"
              >
                <Phone className="h-4 w-4" />
                {t('callSeller')}
              </button>
              <button
                onClick={() => needAuth(wa)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 px-3.5 py-2 text-[12.5px] font-bold text-white"
              >
                <MessageCircle className="h-4 w-4" />
                {t('whatsappSeller')}
              </button>
              <button
                onClick={message}
                className="inline-flex items-center gap-1.5 rounded-xl bg-white/15 px-3.5 py-2 text-[12.5px] font-bold backdrop-blur"
              >
                <MessageCircle className="h-4 w-4" />
                {t('sendMessage')}
              </button>
              {!isMine && biz.status === 'active' ? (
                <>
                  <Link
                    to={`/requests/new?type=booking&biz=${biz.id}`}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-white/15 px-3 py-2 text-[12.5px] font-bold backdrop-blur"
                  >
                    <Clock className="h-4 w-4" />
                    {t('req_booking')}
                  </Link>
                  <Link
                    to={`/requests/new?type=inquiry&biz=${biz.id}`}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-white/15 px-3 py-2 text-[12.5px] font-bold backdrop-blur"
                  >
                    <Wrench className="h-4 w-4" />
                    {t('req_inquiry')}
                  </Link>
                </>
              ) : null}
              <button
                onClick={onFav}
                className="inline-flex items-center gap-1.5 rounded-xl bg-white/15 px-3 py-2 text-[12.5px] font-bold backdrop-blur"
                aria-label={t(ids.has(biz.id) ? 'removeFav' : 'addFav')}
              >
                <Heart className={`h-4 w-4 ${ids.has(biz.id) ? 'fill-secondary text-secondary' : ''}`} />
              </button>
              <button
                onClick={doShare}
                className="inline-flex items-center gap-1.5 rounded-xl bg-white/15 px-3 py-2 text-[12.5px] font-bold backdrop-blur"
                aria-label={t('share')}
              >
                <Share2 className="h-4 w-4" />
              </button>
              <button
                onClick={() => needAuth(() => setReportOpen(true))}
                className="inline-flex items-center gap-1.5 rounded-xl bg-white/15 px-3 py-2 text-[12.5px] font-bold backdrop-blur"
                aria-label={t('reportProvider')}
              >
                <Flag className="h-4 w-4" />
              </button>
              {isMine ? (
                <Link
                  to={`/business/${biz.id}`}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-secondary px-3.5 py-2 text-[12.5px] font-bold text-white"
                >
                  <Pencil className="h-4 w-4" />
                  {t('editListing')}
                </Link>
              ) : null}
            </div>
          </div>

          {/* about */}
          {biz.description ? (
            <Section title={t('description')}>
              <p className="whitespace-pre-line text-[13.5px] leading-relaxed text-stone-700">{biz.description}</p>
            </Section>
          ) : null}

          {biz.experience ? (
            <Section title={t('experience')}>
              <p className="text-[13.5px] text-stone-700">{biz.experience}</p>
            </Section>
          ) : null}

          {specialties.length ? (
            <Section title={t('specialties')}>
              <div className="flex flex-wrap gap-1.5">
                {specialties.map((k) => (
                  <span
                    key={k}
                    className="rounded-full bg-primary/10 px-2.5 py-1 text-[11.5px] font-bold text-primary"
                  >
                    {catLabel(k) || k}
                  </span>
                ))}
              </div>
            </Section>
          ) : null}

          {photos.length ? (
            <Section title={t('workPhotos')}>
              <div className="grid grid-cols-3 gap-2">
                {photos.map((p, i) => (
                  <SmartImg key={i} src={p} alt="" icon={Wrench} className="aspect-square w-full rounded-xl" />
                ))}
              </div>
            </Section>
          ) : null}

          {/* services */}
          <Section
            title={t('servicesTitle')}
            action={
              isMine ? (
                <Link
                  to={`/business/${biz.id}/service/new`}
                  className="rounded-lg bg-primary px-2.5 py-1.5 text-[11.5px] font-bold text-white"
                >
                  {t('addService')}
                </Link>
              ) : null
            }
          >
            {services.length === 0 ? (
              <p className="text-[12.5px] text-stone-500">{t('noServices')}</p>
            ) : (
              <div className="space-y-2">
                {services.map((s) => (
                  <div key={s.id} className="flex items-start gap-3 rounded-xl border border-stone-100 p-3">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-secondary/10 text-secondary">
                      <Wrench className="h-4 w-4" strokeWidth={2.1} />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="text-[13px] font-bold text-stone-900">{s.title}</p>
                      <p className="text-[11.5px] text-stone-500">
                        {catLabel(s.categoryKey)}
                      </p>
                      {s.description ? (
                        <p className="mt-1 line-clamp-2 text-[12px] text-stone-600">{s.description}</p>
                      ) : null}
                    </div>
                    <div className="shrink-0 text-end">
                      <p className="text-[12.5px] font-extrabold text-primary">
                        {s.price ? money(s.price) : t('priceOnRequest')}
                      </p>
                      {isMine ? (
                        <Link
                          to={`/business/${biz.id}/service/${s.id}`}
                          className="mt-1 inline-block text-[11px] font-bold text-stone-500"
                        >
                          {t('editListing')}
                        </Link>
                      ) : null}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Section>

          {/* dealership listings */}
          {listings.length ? (
            <Section title={t('businessListings')}>
              <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
                {listings.map((l) => (
                  <ListingCard key={l.id} listing={l} />
                ))}
              </div>
            </Section>
          ) : null}

          <Section title={`${t('reviewsTitle')}${reviewCount ? ` (${reviewCount})` : ''}`}>
            <ReviewList
              reviews={reviews}
              rating={reviewRating}
              count={reviewCount}
              isOwner={isMine}
              onReply={(r) => setReplyFor(r)}
            />
          </Section>
        </div>

        {/* side column */}
        <div className="mt-4 space-y-3 md:mt-0">
          <div className="rounded-2xl bg-white p-4 sand-shadow">
            <InfoRow icon={MapPin} label={t('addressLabel')} value={biz.address || '—'} />
            <InfoRow
              icon={Compass}
              label={t('coverage')}
              value={areas.map((w) => t(wilayaLabel(w))).join(' · ') || '—'}
            />
            {extraAreas.length ? (
              <InfoRow icon={MapPin} label={t('servedAreas')} value={extraAreas.join(' · ')} />
            ) : null}
            <InfoRow icon={Clock} label={t('hoursLabel')} value={biz.hours || '—'} />
            {biz.lat && biz.lng ? (
              <a
                href={`https://www.google.com/maps?q=${biz.lat},${biz.lng}`}
                target="_blank"
                rel="noreferrer"
                className="mt-2 inline-flex items-center gap-1.5 rounded-lg bg-primary/10 px-2.5 py-1.5 text-[11.5px] font-bold text-primary"
              >
                <Compass className="h-3.5 w-3.5" />
                {t('openMaps')}
              </a>
            ) : null}
            {biz.views ? (
              <p className="mt-2 text-[11px] font-semibold text-stone-400">
                {num(biz.views)} {t('statViews')}
              </p>
            ) : null}
          </div>

          {/* verification panel */}
          {isMine ? (
            <div className="rounded-2xl bg-white p-4 sand-shadow">
              <div className="mb-1 flex items-center gap-1.5">
                <ShieldCheck className="h-4 w-4 text-primary" />
                <p className="font-display text-[13.5px] font-extrabold text-stone-900">
                  {t('verificationTitle')}
                </p>
              </div>
              <p className="mb-3 text-[11px] leading-snug text-stone-500">{t('privacyNote')}</p>

              <div className="space-y-2">
                {VERIFICATION_KINDS.map((k) => {
                  const st = vState(k.key);
                  return (
                    <div key={k.key} className="rounded-xl border border-stone-100 p-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 text-[12px] font-bold text-stone-800">
                          {st.on ? (
                            <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                          ) : (
                            <Lock className="h-3.5 w-3.5 text-stone-300" />
                          )}
                          {t(k.label)}
                        </span>
                        {st.on ? (
                          <span className="text-[10.5px] font-bold text-emerald-700">{t('verifiedLabel')}</span>
                        ) : st.pending ? (
                          <span className="text-[10.5px] font-bold text-amber-700">{t('verifPendingRow')}</span>
                        ) : st.canRequest ? (
                          <button
                            onClick={() => startVerification(k.key)}
                            className="inline-flex items-center gap-1 rounded-lg bg-primary px-2 py-1 text-[10.5px] font-bold text-white"
                          >
                            <Upload className="h-3 w-3" />
                            {st.row ? t('requestAgain') : t('requestPhoneVerify')}
                          </button>
                        ) : null}
                      </div>
                      <p className="mt-1 text-[10.5px] leading-snug text-stone-500">{t(k.desc)}</p>
                      {st.row && st.row.status === 'rejected' && st.row.note ? (
                        <p className="mt-1 flex items-start gap-1 text-[10.5px] font-semibold text-red-600">
                          <XCircle className="mt-0.5 h-3 w-3 shrink-0" />
                          {st.row.note}
                        </p>
                      ) : null}
                    </div>
                  );
                })}
              </div>
              <input ref={fileRef} type="file" accept="image/*" hidden onChange={onPickDoc} />
              {docUploading ? (
                <p className="mt-2 inline-flex items-center gap-1.5 text-[11px] font-bold text-stone-500">
                  <Spinner className="h-3.5 w-3.5" /> {t('uploading')}
                </p>
              ) : null}
            </div>
          ) : null}

          <div className="rounded-2xl bg-white p-4 sand-shadow">
            <button
              onClick={() => needAuth(() => setReportOpen(true))}
              className="inline-flex items-center gap-1.5 text-[12px] font-bold text-stone-500 hover:text-red-600"
            >
              <Flag className="h-3.5 w-3.5" />
              {t('reportProvider')}
            </button>
          </div>
        </div>
      </div>

      <Modal open={reportOpen} onClose={() => setReportOpen(false)} title={t('reportProvider')}>
        <textarea
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          rows={4}
          placeholder={t('reportPh')}
          className={inputCls}
        />
        <button
          onClick={submitReport}
          disabled={!reason.trim()}
          className="mt-4 w-full rounded-xl bg-secondary py-3 text-sm font-bold text-white disabled:opacity-50"
        >
          {t('reportSubmit')}
        </button>
      </Modal>

      {replyFor ? (
        <Modal open={!!replyFor} onClose={() => setReplyFor(null)} title={t('replyToReview')}>
          <p className="mb-2 rounded-xl bg-stone-100 px-3 py-2 text-[12px] text-stone-600">{replyFor.text || '—'}</p>
          <ReplyBox review={replyFor} biz={biz} onDone={() => setReplyFor(null)} />
        </Modal>
      ) : null}

      <Flash msg={flash} />
    </div>
  );
}

function Section({ title, action, children }) {
  return (
    <section className="mt-4 rounded-2xl bg-white p-4 sand-shadow">
      <div className="mb-2.5 flex items-center justify-between gap-2">
        <h2 className="font-display text-[14px] font-extrabold text-stone-900">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}

function InfoRow({ icon: Icon, label, value }) {
  return (
    <div className="flex items-start gap-2 py-1.5">
      <Icon className="mt-0.5 h-3.5 w-3.5 shrink-0 text-stone-400" strokeWidth={2} />
      <div className="min-w-0">
        <p className="text-[10.5px] font-bold uppercase tracking-wide text-stone-400">{label}</p>
        <p className="text-[12.5px] font-semibold text-stone-700">{value}</p>
      </div>
    </div>
  );
}

function HeadBadge({ icon: Icon, label }) {
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-white/20 px-2 py-0.5 text-[10px] font-bold backdrop-blur">
      <Icon className="h-3 w-3" strokeWidth={2.4} />
      {label}
    </span>
  );
}
