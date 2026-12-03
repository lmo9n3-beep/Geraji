import { Link } from 'react-router-dom';
import { MapPin, BadgeCheck, Heart, Store, Wrench, ChevronRight } from 'lucide-react';
import { SmartImg, Badge } from './UI';
import { useLang } from '../hooks/lang';
import { typeLabel, wilayaLabel, BUSINESS_STATUS } from '../hooks/constants';

export function BusinessBadges({ badges, size = 'sm' }) {
  const { t } = useLang();
  const list = [
    { on: badges?.phone, label: 'vPhone' },
    { on: badges?.identity, label: 'vIdentity' },
    { on: badges?.business, label: 'vBusiness' },
    { on: badges?.approved, label: 'vApproved' },
  ];
  const on = list.filter((x) => x.on);
  if (!on.length) return null;
  return (
    <span className="flex flex-wrap items-center gap-1">
      {on.map((x) => (
        <span
          key={x.label}
          title={t(x.label)}
          className={`inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700 ${
            size === 'lg' ? 'text-[11.5px] px-2.5 py-1' : ''
          }`}
        >
          <BadgeCheck className="h-3 w-3" strokeWidth={2.4} />
          {t(x.label)}
        </span>
      ))}
    </span>
  );
}

export default function BusinessCard({ biz, distance, favorited, onToggleFav }) {
  const { t, lang, num } = useLang();
  if (!biz) return null;
  const cover = biz.logo || (Array.isArray(biz.photos) ? biz.photos[0] : null);
  const areas = Array.isArray(biz.coverageWilayas) ? biz.coverageWilayas : [];

  return (
    <Link
      to={`/providers/${biz.id}`}
      className="group relative flex flex-col overflow-hidden rounded-2xl bg-white sand-shadow transition duration-200 hover:-translate-y-0.5 hover:shadow-lg"
    >
      {onToggleFav ? (
        <button
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            onToggleFav(biz.id);
          }}
          className="absolute end-2.5 top-2.5 z-10 flex h-9 w-9 items-center justify-center rounded-full bg-white/90 shadow-sm backdrop-blur active:scale-90"
          aria-label={t(favorited ? 'removeFav' : 'addFav')}
        >
          <Heart
            className={`h-[17px] w-[17px] ${favorited ? 'fill-secondary text-secondary' : 'text-stone-500'}`}
            strokeWidth={2}
          />
        </button>
      ) : null}

      <div className="flex items-start gap-3 p-3.5">
        <SmartImg
          src={cover}
          alt={biz.name}
          icon={Wrench}
          className="h-14 w-14 shrink-0 rounded-xl"
        />
        <div className="min-w-0 flex-1">
          <p className="line-clamp-1 font-display text-[14.5px] font-extrabold text-stone-900">
            {biz.name}
          </p>
          <p className="mt-0.5 line-clamp-1 text-[11.5px] font-semibold text-primary">
            {t(typeLabel(biz.type))}
          </p>
          {biz.status !== 'active' ? (
            <span className="mt-1 inline-block">
              <Badge tone={biz.status === 'suspended' ? 'red' : 'amber'}>
                {t(BUSINESS_STATUS[biz.status] || 'pendingReview')}
              </Badge>
            </span>
          ) : null}
        </div>
      </div>

      <div className="px-3.5">
        <BusinessBadges badges={biz.badges} />
      </div>

      {areas.length || distance != null ? (
        <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 px-3.5 text-[11.5px] font-semibold text-stone-500">
          {areas.length ? (
            <span className="inline-flex items-center gap-1">
              <MapPin className="h-3.5 w-3.5" strokeWidth={1.9} />
              {areas.slice(0, 2).map((w) => t(wilayaLabel(w))).join(' · ')}
              {areas.length > 2 ? ` +${areas.length - 2}` : ''}
            </span>
          ) : null}
          {distance != null ? (
            <span className="text-primary">{t('kmAway', { n: num(distance) })}</span>
          ) : null}
        </div>
      ) : null}

      <div className="mt-auto flex items-center justify-between gap-2 border-t border-stone-100 px-3.5 py-2.5">
        <span className="inline-flex items-center gap-1.5 text-[12px] font-bold text-stone-700">
          <Store className="h-3.5 w-3.5 text-stone-400" strokeWidth={2} />
          {biz.servicesCount != null ? `${biz.servicesCount} ${t('tabServices')}` : t('viewProfile')}
        </span>
        <ChevronRight className="h-4 w-4 text-stone-300 transition group-hover:text-primary rtl:rotate-180" />
      </div>
    </Link>
  );
}
