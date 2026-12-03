import { Link } from 'react-router-dom';
import { Heart, Gauge, Fuel, Cog, Car } from 'lucide-react';
import { SmartImg, Badge } from './UI';
import { useLang } from '../hooks/lang';
import { OPTION_LABELS } from '../hooks/constants';

export function carTitle(l) {
  if (!l) return '';
  return [l.make, l.model, l.year].filter(Boolean).join(' ');
}

export default function ListingCard({ listing, favorited, onToggleFav, horizontal }) {
  const { t, money, num } = useLang();
  const photo = (listing.photos && listing.photos[0]) || null;
  const isSold = listing.status === 'sold';

  const heart = onToggleFav ? (
    <button
      type="button"
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        onToggleFav(listing.id);
      }}
      className="absolute end-2.5 top-2.5 z-10 flex h-9 w-9 items-center justify-center rounded-full bg-white/90 shadow-sm backdrop-blur transition active:scale-90"
      aria-label={t(favorited ? 'removeFav' : 'addFav')}
    >
      <Heart
        className={`h-[18px] w-[18px] ${favorited ? 'fill-secondary text-secondary' : 'text-stone-500'}`}
        strokeWidth={2}
      />
    </button>
  ) : null;

  const specs = (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[12px] text-stone-500">
      <span className="inline-flex items-center gap-1">
        <Gauge className="h-3.5 w-3.5" strokeWidth={1.8} />
        {num(listing.mileage)} {t('km')}
      </span>
      <span className="inline-flex items-center gap-1">
        <Fuel className="h-3.5 w-3.5" strokeWidth={1.8} />
        {t(OPTION_LABELS[listing.fuel] || 'fuel_petrol')}
      </span>
      <span className="inline-flex items-center gap-1">
        <Cog className="h-3.5 w-3.5" strokeWidth={1.8} />
        {t(OPTION_LABELS[listing.transmission] || 'trans_manual')}
      </span>
    </div>
  );

  if (horizontal) {
    return (
      <Link
        to={`/listing/${listing.id}`}
        className="group relative flex gap-3 rounded-2xl bg-white p-2.5 sand-shadow transition hover:shadow-md"
      >
        <div className="relative">
          <SmartImg
            src={photo}
            alt={carTitle(listing)}
            icon={Car}
            className="h-[86px] w-[112px] shrink-0 rounded-xl"
          />
        </div>
        <div className="min-w-0 flex-1 py-0.5 pe-8">
          <p className="truncate font-display text-[15px] font-bold text-stone-900">
            {carTitle(listing)}
          </p>
          <p className="mt-0.5 font-display text-[15px] font-extrabold text-primary">
            {money(listing.price)}
          </p>
          <div className="mt-1">{specs}</div>
          {isSold ? <div className="mt-1"><Badge tone="red">{t('soldBadge')}</Badge></div> : null}
          {listing.businessId ? (
            <div className="mt-1"><Badge tone="primary">{listing.businessName || t('dealershipLabel')}</Badge></div>
          ) : null}
        </div>
        {heart}
      </Link>
    );
  }

  return (
    <Link
      to={`/listing/${listing.id}`}
      className="group relative flex flex-col overflow-hidden rounded-2xl bg-white sand-shadow transition duration-200 hover:-translate-y-0.5 hover:shadow-lg"
    >
      {heart}
      <div className="relative aspect-[4/3] w-full overflow-hidden">
        <SmartImg
          src={photo}
          alt={carTitle(listing)}
          icon={Car}
          className="h-full w-full"
          imgClassName="transition duration-500 group-hover:scale-[1.04]"
        />
        <div className="absolute start-2.5 top-2.5 flex flex-wrap gap-1.5">
          {listing.condition === 'new' ? <Badge tone="green">{t('cond_new')}</Badge> : null}
          {isSold ? <Badge tone="red">{t('soldBadge')}</Badge> : null}
          {listing.businessId ? <Badge tone="primary">{t('dealershipLabel')}</Badge> : null}
        </div>
      </div>
      <div className="flex flex-1 flex-col gap-1 p-3">
        <p className="line-clamp-1 font-display text-[15px] font-bold text-stone-900">
          {carTitle(listing)}
        </p>
        <p className="font-display text-base font-extrabold text-primary">{money(listing.price)}</p>
        <div className="mt-auto pt-1.5">{specs}</div>
      </div>
    </Link>
  );
}
