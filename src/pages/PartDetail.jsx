import { useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Cog,
  Phone,
  MessageCircle,
  Share2,
  Flag,
  Send,
  Check,
  PackageCheck,
} from 'lucide-react';
import { db } from '../lib/db';
import { messaging } from '../lib/messaging';
import { share } from '../lib/share';
import { useLiveShared } from '../lib/useLive';
import { useLang } from '../hooks/lang';
import { useSession } from '../hooks/useSession';
import { usePlans } from '../hooks/subs';
import { createRequest } from '../hooks/requests';
import { isBizPublic } from '../hooks/subs';
import { PART_CATEGORIES, CONDITIONS, ENGINE_TYPES, QUOTE_DAYS } from '../hooks/constants';
import { SmartImg, Badge, Loading, Modal, Flash, useFlash, inputCls, labelCls } from '../components/UI';

const APP_URL = import.meta.env.VITE_APP_URL || window.location.origin;
const optLabel = (list, value) => (list.find((x) => x.value === value) || {}).label;

export default function PartDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { t, money, date } = useLang();
  const { user, profile, signIn } = useSession();
  const { plans } = usePlans();
  const [flash, showFlash] = useFlash();
  const [quoteOpen, setQuoteOpen] = useState(false);
  const [picked, setPicked] = useState([]);
  const [sending, setSending] = useState(false);

  const partQ = useLiveShared('parts', { filters: { id }, limit: 5 });
  const part = useMemo(() => {
    const rows = Array.isArray(partQ.data) ? partQ.data : [];
    return rows.find((r) => r.id === id) || null;
  }, [partQ.data, id]);

  const bizQ = useLiveShared('businesses', { order: '-createdAt' });
  const shops = useMemo(
    () =>
      (Array.isArray(bizQ.data) ? bizQ.data : []).filter(
        (b) => b.type === 'parts' && b.status === 'active' && isBizPublic(b, plans) && (!user || b.ownerId !== user.id)
      ),
    [bizQ.data, plans, user]
  );

  if (partQ.loading) return <Loading label={t('loading')} />;
  if (!part) {
    return (
      <div className="mx-auto max-w-md px-4 py-16 text-center">
        <Cog className="mx-auto mb-3 h-10 w-10 text-stone-300" />
        <p className="font-display text-lg font-bold text-stone-800">{t('partNotFound')}</p>
        <Link to="/parts" className="mt-4 inline-block rounded-xl bg-primary px-4 py-2.5 text-sm font-bold text-white">
          {t('partsTitle')}
        </Link>
      </div>
    );
  }

  const photos = (Array.isArray(part.photos) ? part.photos : []).filter(Boolean);
  const isMine = !!user && part.ownerId === user.id;
  const phone = part.phone || '';

  const needAuth = (fn) => {
    if (!user) {
      showFlash(t('signInToContact'));
      signIn();
      return;
    }
    fn();
  };

  const call = () => {
    if (phone) window.location.href = `tel:${String(phone).replace(/\s/g, '')}`;
  };

  const wa = () => share.whatsapp(phone, `${part.name} — ${money(part.price)}`);

  const message = () =>
    needAuth(async () => {
      if (!part.ownerId) return;
      try {
        const ch = await messaging.createDM(part.ownerId);
        navigate(`/chat/${ch.id}`);
      } catch {
        showFlash(t('error'));
      }
    });

  const doShare = async () => {
    const r = await share.link({
      title: part.name,
      text: `${part.name} — ${money(part.price)}`,
      url: `${APP_URL}/#/part/${part.id}`,
    });
    if (r === 'copied') showFlash(t('copied'));
  };

  const report = () =>
    needAuth(async () => {
      const reason = window.prompt(t('reportPh'), '');
      if (!reason || !reason.trim()) return;
      try {
        await db.insertShared('reports', {
          kind: 'part',
          partId: part.id,
          partName: part.name,
          reason: reason.trim(),
          reporterId: user.id,
          handled: false,
          createdAt: new Date().toISOString(),
        });
        showFlash(t('reportSent'));
      } catch {
        showFlash(t('error'));
      }
    });

  const toggleShop = (bizId) =>
    setPicked((p) => (p.includes(bizId) ? p.filter((x) => x !== bizId) : [...p, bizId]));

  const sendQuoteRequest = () =>
    needAuth(async () => {
      if (!picked.length) return showFlash(t('pickShopsFirst'));
      setSending(true);
      try {
        const chosen = shops.filter((b) => picked.includes(b.id));
        const req = await createRequest({
          type: 'part',
          customerId: user.id,
          customerName: (profile && profile.displayName) || user.email || '',
          customerPhone: (profile && profile.phone) || '',
          partId: part.id,
          partName: part.name,
          partBrand: part.brand || '',
          partNumber: part.partNumber || '',
          makeName: part.makeName || '',
          model: part.model || '',
          years: part.years || '',
          quantity: 1,
          invitedBusinessIds: chosen.map((b) => b.id),
          invitedNames: chosen.map((b) => b.name),
          description: '',
          quoteDays: QUOTE_DAYS,
        });
        setQuoteOpen(false);
        setPicked([]);
        showFlash(t('priceRequestSent'));
        navigate(`/requests/${req.id}`);
      } catch {
        showFlash(t('error'));
      } finally {
        setSending(false);
      }
    });

  const specs = [
    [t('partCategory'), optLabel(PART_CATEGORIES, part.categoryKey) ? t(optLabel(PART_CATEGORIES, part.categoryKey)) : ''],
    [t('partBrand'), part.brand],
    [t('compatibleWith'), [part.makeName, part.model].filter(Boolean).join(' ')],
    [t('partYears'), part.years],
    [t('engineType'), optLabel(ENGINE_TYPES, part.engineType) ? t(optLabel(ENGINE_TYPES, part.engineType)) : ''],
    [t('partNumber'), part.partNumber],
    [t('partConditionLabel'), t(optLabel(CONDITIONS, part.condition) || 'cond_used')],
    [t('quantity'), part.quantity != null ? String(part.quantity) : ''],
  ].filter(([, v]) => v);

  return (
    <div className="mx-auto w-full max-w-5xl px-4 py-4 md:px-8 md:py-6">
      <button onClick={() => navigate(-1)} className="mb-3 inline-flex items-center gap-1.5 text-[13px] font-bold text-stone-500">
        <ArrowLeft className="h-4 w-4 rtl:rotate-180" />
        {t('back')}
      </button>

      <div className="md:grid md:grid-cols-[1fr_320px] md:gap-6">
        <div className="min-w-0">
          <SmartImg src={photos[0]} alt={part.name} icon={Cog} className="aspect-[4/3] w-full rounded-2xl" />
          {photos.length > 1 ? (
            <div className="mt-2 flex gap-2 overflow-x-auto">
              {photos.slice(1).map((p, i) => (
                <SmartImg key={i} src={p} alt="" className="h-20 w-24 shrink-0 rounded-xl" />
              ))}
            </div>
          ) : null}

          <div className="mt-4 rounded-2xl bg-white p-4 sand-shadow">
            <div className="flex items-start justify-between gap-2">
              <h1 className="font-display text-lg font-extrabold text-stone-900">{part.name}</h1>
              <Badge tone={part.condition === 'new' ? 'green' : 'amber'}>
                {t(optLabel(CONDITIONS, part.condition) || 'cond_used')}
              </Badge>
            </div>
            <p className="mt-1 text-xl font-extrabold text-primary">{money(part.price)}</p>
            <p className="mt-1 text-[11.5px] font-semibold text-stone-400">
              {part.sellerName || '—'} · {date(part.createdAt)}
            </p>

            {part.description ? (
              <p className="mt-3 whitespace-pre-line text-[13.5px] leading-relaxed text-stone-700">{part.description}</p>
            ) : null}

            <div className="mt-4 grid grid-cols-2 gap-x-4 gap-y-2.5">
              {specs.map(([k, v]) => (
                <div key={k}>
                  <p className="text-[10.5px] font-bold uppercase tracking-wide text-stone-400">{k}</p>
                  <p className="text-[12.5px] font-semibold text-stone-800">{v}</p>
                </div>
              ))}
            </div>
          </div>

          <div className="mt-3 rounded-2xl bg-amber-50 p-4">
            <p className="mb-1 inline-flex items-center gap-1.5 text-[12.5px] font-bold text-amber-900">
              <PackageCheck className="h-4 w-4" />
              {t('askCompatibility')}
            </p>
            <p className="text-[11.5px] leading-snug text-amber-800">{t('compatibilityNote')}</p>
          </div>
        </div>

        <div className="mt-4 space-y-3 md:mt-0">
          <div className="rounded-2xl bg-white p-4 sand-shadow">
            <p className="mb-2 text-[11px] font-bold uppercase tracking-wide text-stone-400">{t('soldBy')}</p>
            <p className="text-[13.5px] font-bold text-stone-900">{part.sellerName || '—'}</p>
            {part.businessId ? (
              <Link
                to={`/providers/${part.businessId}`}
                className="mt-1 inline-block text-[11.5px] font-bold text-primary"
              >
                {t('viewProfile')}
              </Link>
            ) : null}

            <div className="mt-3 space-y-2">
              <button onClick={() => needAuth(call)} className="flex w-full items-center justify-center gap-2 rounded-xl bg-primary py-2.5 text-[13px] font-bold text-white">
                <Phone className="h-4 w-4" />
                {t('callSeller')}
              </button>
              <button onClick={() => needAuth(wa)} className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-500 py-2.5 text-[13px] font-bold text-white">
                <MessageCircle className="h-4 w-4" />
                {t('whatsappSeller')}
              </button>
              <button onClick={message} className="flex w-full items-center justify-center gap-2 rounded-xl border border-stone-200 py-2.5 text-[13px] font-bold text-stone-700">
                <Send className="h-4 w-4" />
                {t('messageSeller')}
              </button>
              <button
                onClick={() => needAuth(() => setQuoteOpen(true))}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-stone-900 py-2.5 text-[13px] font-bold text-white"
              >
                <Cog className="h-4 w-4" />
                {t('requestPrice')}
              </button>
              <div className="flex gap-2">
                <button onClick={doShare} className="flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-stone-200 py-2 text-[12px] font-bold text-stone-600">
                  <Share2 className="h-4 w-4" />
                  {t('share')}
                </button>
                <button onClick={report} className="flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-stone-200 py-2 text-[12px] font-bold text-stone-600 hover:text-red-600">
                  <Flag className="h-4 w-4" />
                  {t('report')}
                </button>
              </div>
              {isMine ? (
                <Link
                  to={`/parts/${part.id}/edit`}
                  className="block rounded-xl bg-secondary py-2.5 text-center text-[13px] font-bold text-white"
                >
                  {t('editPart')}
                </Link>
              ) : null}
            </div>
          </div>
        </div>
      </div>

      <Modal open={quoteOpen} onClose={() => setQuoteOpen(false)} title={t('requestPriceTitle')}>
        <p className="mb-3 text-[12px] leading-snug text-stone-500">{t('requestPriceHint', { n: QUOTE_DAYS })}</p>
        {shops.length === 0 ? (
          <p className="rounded-xl bg-stone-100 px-3 py-3 text-[12.5px] text-stone-600">{t('noPartShops')}</p>
        ) : (
          <div className="space-y-1.5">
            {shops.map((b) => {
              const on = picked.includes(b.id);
              return (
                <button
                  key={b.id}
                  onClick={() => toggleShop(b.id)}
                  className={`flex w-full items-center gap-2.5 rounded-xl border px-3 py-2.5 text-start transition ${
                    on ? 'border-primary bg-primary/5' : 'border-stone-200'
                  }`}
                >
                  <span
                    className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md border ${
                      on ? 'border-primary bg-primary text-white' : 'border-stone-300'
                    }`}
                  >
                    {on ? <Check className="h-3.5 w-3.5" /> : null}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[13px] font-bold text-stone-800">{b.name}</span>
                    <span className="block truncate text-[11px] text-stone-500">{b.phone || ''}</span>
                  </span>
                </button>
              );
            })}
          </div>
        )}
        <label className={`${labelCls} mt-3`}>{t('quantity')}</label>
        <input value="1" readOnly className={inputCls} dir="ltr" />
        <button
          onClick={sendQuoteRequest}
          disabled={sending || !shops.length}
          className="mt-4 w-full rounded-xl bg-primary py-3 text-sm font-bold text-white disabled:opacity-50"
        >
          {sending ? t('loading') : t('shopsSelected', { n: picked.length })}
        </button>
      </Modal>

      <Flash msg={flash} />
    </div>
  );
}
