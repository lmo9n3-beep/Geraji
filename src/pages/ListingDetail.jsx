import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Heart,
  Phone,
  MessageCircle,
  Share2,
  Flag,
  MapPin,
  Gauge,
  Fuel,
  Cog,
  CalendarDays,
  CheckCircle2,
  Store,
  User,
  Car,
  Eye,
} from 'lucide-react';
import { db } from '../lib/db';
import { messaging } from '../lib/messaging';
import { share } from '../lib/share';
import { useLang } from '../hooks/lang';
import { useSession } from '../hooks/useSession';
import { useFavorites } from '../hooks/useFavorites';
import { OPTION_LABELS } from '../hooks/constants';
import { SmartImg, Modal, Flash, useFlash, Loading, Badge, inputCls, labelCls } from '../components/UI';
import { carTitle } from '../components/ListingCard';

const APP_URL = import.meta.env.VITE_APP_URL || window.location.origin;

export default function ListingDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { t, money, num, date } = useLang();
  const { user, signIn } = useSession();
  const { ids, toggle } = useFavorites();
  const [flash, showFlash] = useFlash();

  const [listing, setListing] = useState(null);
  const [loading, setLoading] = useState(true);
  const [active, setActive] = useState(0);
  const [reportOpen, setReportOpen] = useState(false);
  const [reason, setReason] = useState('');
  const [sending, setSending] = useState(false);
  const [sellerCount, setSellerCount] = useState(null);
  const [sellerOpen, setSellerOpen] = useState(false);
  const [sellerRows, setSellerRows] = useState([]);
  const [sellerLoading, setSellerLoading] = useState(false);
  const counted = useRef(false);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    (async () => {
      try {
        const row = await db.getShared('listings', id);
        if (!alive) return;
        setListing(row);
        setLoading(false);
        if (row) {
          const key = `ss_view_${id}`;
          const seen = (() => {
            try {
              return localStorage.getItem(key);
            } catch {
              return '1';
            }
          })();
          if (!seen && !counted.current) {
            counted.current = true;
            try {
              localStorage.setItem(key, '1');
            } catch {
              /* ignore */
            }
            db.incrementShared('listings', id, 'views').catch(() => {});
          }
          if (row.sellerId) {
            db.selectShared('listings', { sellerId: row.sellerId, status: { in: ['active', 'sold'] } })
              .then((rows) => alive && setSellerCount(rows.length))
              .catch(() => {});
          }
        }
      } catch {
        if (alive) {
          setListing(null);
          setLoading(false);
        }
      }
    })();
    return () => {
      alive = false;
    };
  }, [id]);

  if (loading) return <Loading label={t('loading')} />;

  if (!listing) {
    return (
      <div className="mx-auto max-w-md px-4 py-16 text-center">
        <Car className="mx-auto mb-3 h-10 w-10 text-stone-300" />
        <p className="font-display text-lg font-bold text-stone-800">{t('listingNotFound')}</p>
        <Link to="/browse" className="mt-4 inline-block rounded-xl bg-primary px-4 py-2.5 text-sm font-bold text-white">
          {t('browseCars')}
        </Link>
      </div>
    );
  }

  const photos = Array.isArray(listing.photos) ? listing.photos.filter(Boolean) : [];
  const unavailable = listing.status === 'paused' || listing.status === 'hidden' || listing.status === 'pending';

  const needAuth = (fn) => {
    if (!user) {
      showFlash(t('signInToContact'));
      signIn();
      return;
    }
    fn();
  };

  const call = () => {
    if (listing.phone) window.location.href = `tel:${String(listing.phone).replace(/\s/g, '')}`;
  };

  const whatsapp = () => {
    share.whatsapp(listing.phone, t('greet', { car: carTitle(listing) }));
  };

  const message = () =>
    needAuth(async () => {
      if (!listing.sellerId) return;
      if (listing.sellerId === user.id) {
        showFlash(t('sellerProfile'));
        return;
      }
      try {
        const ch = await messaging.createDM(listing.sellerId);
        navigate(`/chat/${ch.id}?listing=${listing.id}`);
      } catch {
        showFlash(t('error'));
      }
    });

  const doShare = async () => {
    const r = await share.link({
      title: carTitle(listing),
      text: `${carTitle(listing)} — ${money(listing.price)}`,
      url: `${APP_URL}/#/listing/${listing.id}`,
    });
    if (r === 'copied') showFlash(t('copied'));
  };

  const openSeller = async () => {
    if (!listing.sellerId) return;
    setSellerOpen(true);
    setSellerLoading(true);
    try {
      const rows = await db.selectShared('listings', {
        sellerId: listing.sellerId,
        status: { in: ['active', 'sold'] },
      });
      setSellerRows(Array.isArray(rows) ? rows : []);
    } catch {
      setSellerRows([]);
    } finally {
      setSellerLoading(false);
    }
  };

  const submitReport = async () => {
    if (!reason.trim()) return;
    setSending(true);
    try {
      await db.insertShared('reports', {
        kind: 'listing',
        listingId: listing.id,
        listingTitle: carTitle(listing),
        reason: reason.trim(),
        reporterId: user ? user.id : null,
        handled: false,
      });
      setReportOpen(false);
      setReason('');
      showFlash(t('reportSent'));
    } catch {
      showFlash(t('error'));
    } finally {
      setSending(false);
    }
  };

  const specs = [
    { icon: CalendarDays, label: t('year'), value: listing.year },
    { icon: Gauge, label: t('mileage'), value: `${num(listing.mileage)} ${t('km')}` },
    { icon: Fuel, label: t('fuel'), value: t(OPTION_LABELS[listing.fuel] || 'fuel_petrol') },
    { icon: Cog, label: t('transmission'), value: t(OPTION_LABELS[listing.transmission] || 'trans_manual') },
    { icon: CheckCircle2, label: t('condition'), value: t(OPTION_LABELS[listing.condition] || 'cond_used') },
    { icon: Car, label: t('drivetrain'), value: t(OPTION_LABELS[listing.drivetrain] || 'drive_2') },
  ];

  return (
    <div className="mx-auto w-full max-w-5xl px-4 py-4 md:px-8 md:py-6">
      <button
        onClick={() => (window.history.length > 1 ? navigate(-1) : navigate('/browse'))}
        className="mb-3 inline-flex items-center gap-1.5 text-[13px] font-bold text-stone-500 transition hover:text-stone-800"
      >
        <ArrowLeft className="h-4 w-4 rtl:rotate-180" />
        {t('back')}
      </button>

      {unavailable ? (
        <div className="mb-3 rounded-xl bg-amber-50 px-4 py-3 text-[13px] font-semibold text-amber-800">
          {t('listingPaused')}
        </div>
      ) : null}

      <div className="md:grid md:grid-cols-[1.15fr_1fr] md:gap-7">
        {/* gallery */}
        <div>
          <div className="relative overflow-hidden rounded-2xl bg-stone-100">
            <SmartImg
              src={photos[active]}
              alt={carTitle(listing)}
              icon={Car}
              className="aspect-[4/3] w-full"
            />
            <div className="absolute start-3 top-3 flex gap-1.5">
              {listing.status === 'sold' ? <Badge tone="red">{t('soldBadge')}</Badge> : null}
              {listing.condition === 'new' ? <Badge tone="green">{t('cond_new')}</Badge> : null}
            </div>
            {photos.length > 1 ? (
              <div className="absolute bottom-3 left-1/2 flex -translate-x-1/2 gap-1.5 rounded-full bg-black/35 px-2 py-1 backdrop-blur">
                {photos.map((p, i) => (
                  <span
                    key={i}
                    className={`h-1.5 w-1.5 rounded-full ${i === active ? 'bg-white' : 'bg-white/45'}`}
                  />
                ))}
              </div>
            ) : null}
          </div>
          {photos.length > 1 ? (
            <div className="mt-2 flex gap-2 overflow-x-auto pb-1">
              {photos.map((p, i) => (
                <button
                  key={i}
                  onClick={() => setActive(i)}
                  className={`shrink-0 overflow-hidden rounded-xl ring-2 transition ${
                    i === active ? 'ring-primary' : 'ring-transparent'
                  }`}
                >
                  <SmartImg src={p} alt="" icon={Car} className="h-16 w-20" />
                </button>
              ))}
            </div>
          ) : null}

          {listing.video ? (
            <video
              src={listing.video}
              controls
              playsInline
              className="mt-3 w-full rounded-2xl bg-black"
            />
          ) : null}
        </div>

        {/* info */}
        <div className="mt-4 md:mt-0">
          <h1 className="font-display text-[22px] font-extrabold leading-tight text-stone-900 md:text-2xl">
            {carTitle(listing)}
          </h1>
          <p className="mt-1 font-display text-[26px] font-extrabold text-primary">{money(listing.price)}</p>

          <div className="mt-2 flex flex-wrap items-center gap-3 text-[11.5px] font-semibold text-stone-400">
            <span className="inline-flex items-center gap-1">
              <Eye className="h-3.5 w-3.5" /> {num(listing.views || 0)} {t('views')}
            </span>
            <span className="inline-flex items-center gap-1">
              <CalendarDays className="h-3.5 w-3.5" /> {date(listing.createdAt)}
            </span>
            {listing.sellerType === 'dealer' ? (
              <Badge tone="outline">
                <Store className="h-3 w-3" /> {t('seller_dealer')}
              </Badge>
            ) : (
              <Badge tone="outline">
                <User className="h-3 w-3" /> {t('seller_personal')}
              </Badge>
            )}
          </div>

          {/* actions */}
          <div className="mt-4 grid grid-cols-3 gap-2">
            <button
              onClick={call}
              disabled={!listing.phone}
              className="flex flex-col items-center gap-1 rounded-xl bg-primary py-3 text-[11.5px] font-bold text-white transition active:scale-95 disabled:opacity-40"
            >
              <Phone className="h-5 w-5" strokeWidth={2.2} />
              {t('callSeller')}
            </button>
            <button
              onClick={whatsapp}
              className="flex flex-col items-center gap-1 rounded-xl bg-[#25D366] py-3 text-[11.5px] font-bold text-white transition active:scale-95"
            >
              <MessageCircle className="h-5 w-5" strokeWidth={2.2} />
              {t('whatsappSeller')}
            </button>
            <button
              onClick={message}
              className="flex flex-col items-center gap-1 rounded-xl bg-stone-900 py-3 text-[11.5px] font-bold text-white transition active:scale-95"
            >
              <MessageCircle className="h-5 w-5" strokeWidth={2.2} />
              {t('messageSeller')}
            </button>
          </div>

          <div className="mt-2 flex gap-2">
            <button
              onClick={() => needAuth(() => toggle(listing.id))}
              className={`flex flex-1 items-center justify-center gap-1.5 rounded-xl border py-2.5 text-[12.5px] font-bold transition ${
                ids.has(listing.id)
                  ? 'border-secondary/40 bg-secondary/10 text-secondary'
                  : 'border-stone-200 text-stone-600 hover:bg-stone-50'
              }`}
            >
              <Heart className={`h-4 w-4 ${ids.has(listing.id) ? 'fill-secondary' : ''}`} />
              {t(ids.has(listing.id) ? 'removeFav' : 'addFav')}
            </button>
            <button
              onClick={doShare}
              className="flex items-center justify-center gap-1.5 rounded-xl border border-stone-200 px-3 py-2.5 text-[12.5px] font-bold text-stone-600 transition hover:bg-stone-50"
            >
              <Share2 className="h-4 w-4" />
              {t('share')}
            </button>
            <button
              onClick={() => needAuth(() => setReportOpen(true))}
              className="flex items-center justify-center gap-1.5 rounded-xl border border-stone-200 px-3 py-2.5 text-[12.5px] font-bold text-stone-600 transition hover:bg-stone-50"
            >
              <Flag className="h-4 w-4" />
            </button>
          </div>

          {/* specs */}
          <div className="mt-5 rounded-2xl bg-white p-4 sand-shadow">
            <p className="mb-3 font-display text-sm font-extrabold text-stone-800">{t('details')}</p>
            <div className="grid grid-cols-2 gap-y-3 gap-x-2">
              {specs.map((s) => (
                <div key={s.label} className="flex items-center gap-2">
                  <s.icon className="h-4 w-4 shrink-0 text-primary/70" strokeWidth={1.9} />
                  <div className="min-w-0">
                    <p className="text-[10.5px] font-semibold text-stone-400">{s.label}</p>
                    <p className="truncate text-[13px] font-bold text-stone-800">{s.value}</p>
                  </div>
                </div>
              ))}
            </div>
            {listing.description ? (
              <div className="mt-4 border-t border-stone-100 pt-3">
                <p className="mb-1 text-[10.5px] font-semibold text-stone-400">{t('description')}</p>
                <p className="whitespace-pre-line text-[13.5px] leading-relaxed text-stone-700">
                  {listing.description}
                </p>
              </div>
            ) : null}
          </div>

          {/* seller */}
          <button
            onClick={openSeller}
            className="mt-3 flex w-full items-center gap-3 rounded-2xl bg-white p-4 text-start sand-shadow transition hover:bg-stone-50"
          >
            <span className="flex h-11 w-11 items-center justify-center rounded-full bg-primary/10 font-display text-base font-extrabold text-primary">
              {(listing.sellerName || '?').charAt(0).toUpperCase()}
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate font-display text-[14px] font-bold text-stone-900">
                {listing.sellerName || t('sellerProfile')}
              </p>
              <p className="text-[11.5px] text-stone-500">
                {sellerCount === null ? '…' : `${sellerCount} ${t('activeAds')}`}
              </p>
            </div>
            {listing.sellerType === 'dealer' ? (
              <Badge tone="green">
                <Store className="h-3 w-3" /> {t('seller_dealer')}
              </Badge>
            ) : null}
          </button>
        </div>
      </div>

      <Modal open={sellerOpen} onClose={() => setSellerOpen(false)} title={t('sellerProfile')} wide>
        <div className="space-y-2 pb-2">
          <div className="mb-3 flex items-center gap-3">
            <span className="flex h-11 w-11 items-center justify-center rounded-full bg-primary/10 font-display text-base font-extrabold text-primary">
              {(listing.sellerName || '?').charAt(0).toUpperCase()}
            </span>
            <div>
              <p className="font-display text-[14.5px] font-bold text-stone-900">
                {listing.sellerName || t('sellerProfile')}
              </p>
              <p className="text-[11.5px] text-stone-500">
                {sellerRows.length} {t('activeAds')}
              </p>
            </div>
          </div>
          {sellerLoading ? (
            <Loading label={t('loading')} />
          ) : (
            sellerRows.map((l) => <ListingRow key={l.id} listing={l} onClose={() => setSellerOpen(false)} />)
          )}
        </div>
      </Modal>

      <Modal open={reportOpen} onClose={() => setReportOpen(false)} title={t('reportListing')}>
        <label className={labelCls}>{t('reportReason')}</label>
        <textarea
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          rows={4}
          placeholder={t('reportPh')}
          className={inputCls}
        />
        <button
          onClick={submitReport}
          disabled={sending || !reason.trim()}
          className="mt-4 w-full rounded-xl bg-secondary py-3 text-sm font-bold text-white disabled:opacity-50"
        >
          {sending ? t('loading') : t('reportSubmit')}
        </button>
      </Modal>

      <Flash msg={flash} />
    </div>
  );
}

function ListingRow({ listing, onClose }) {
  const { money } = useLang();
  return (
    <Link
      to={`/listing/${listing.id}`}
      onClick={onClose}
      className="flex items-center gap-2.5 rounded-xl border border-stone-200 p-2 transition hover:bg-stone-50"
    >
      <SmartImg src={(listing.photos || [])[0]} alt="" icon={Car} className="h-14 w-20 shrink-0 rounded-lg" />
      <div className="min-w-0 flex-1">
        <p className="truncate text-[12.5px] font-bold text-stone-900">{carTitle(listing)}</p>
        <p className="text-[12px] font-extrabold text-primary">{money(listing.price)}</p>
      </div>
    </Link>
  );
}
