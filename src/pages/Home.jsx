import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Search,
  Car,
  Truck,
  Bike,
  Cog,
  KeyRound,
  Wrench,
  Building2,
  Sparkles,
  ChevronRight,
  Siren,
} from 'lucide-react';
import { useLiveShared } from '../lib/useLive';
import { useLang } from '../hooks/lang';
import { CATEGORIES } from '../hooks/constants';
import ListingCard from '../components/ListingCard';
import ModeBar from '../components/ModeBar';
import { useFavorites } from '../hooks/useFavorites';
import { useHiddenBusinessIds } from '../hooks/subs';
import { useSession } from '../hooks/useSession';
import { Empty, Modal, Flash, useFlash, Loading } from '../components/UI';

const ICONS = { Car, Truck, Bike, Cog, KeyRound, Wrench, Building2, Sparkles };

const HERO =
  'https://api.whacka.app/storage/v1/object/public/app-images/projects/a3a6f574-2efa-4cdd-bd83-4ea212aafb09/gen-63ec6ca9-1796291663038.webp';

export default function HomePage() {
  const { t } = useLang();
  const navigate = useNavigate();
  const { user, signIn } = useSession();
  const { ids, toggle } = useFavorites();
  const hiddenBiz = useHiddenBusinessIds();
  const [q, setQ] = useState('');
  const [soonOpen, setSoonOpen] = useState(false);
  const [flash, showFlash] = useFlash();

  const { data, loading } = useLiveShared('listings', {
    filters: { status: { in: ['active', 'sold'] } },
    order: '-createdAt',
    limit: 8,
  });

  const rows = (Array.isArray(data) ? data : []).filter(
    (l) =>
      l.status !== 'hidden' &&
      l.status !== 'paused' &&
      (!l.expiresAt || new Date(l.expiresAt).getTime() > Date.now() || l.status === 'sold') &&
      !(l.businessId && hiddenBiz.has(l.businessId))
  );

  const submit = (e) => {
    e.preventDefault();
    navigate(q.trim() ? `/search?q=${encodeURIComponent(q.trim())}` : '/search');
  };

  const onToggleFav = async (id) => {
    if (!user) {
      showFlash(t('signInToSave'));
      signIn();
      return;
    }
    await toggle(id);
  };

  return (
    <div className="mx-auto w-full max-w-6xl pb-6">
      {/* hero */}
      <section className="relative overflow-hidden rounded-b-[2rem] md:mt-4 md:rounded-[2rem]">
        <img src={HERO} alt="" className="absolute inset-0 h-full w-full object-cover" />
        <div className="absolute inset-0 bg-gradient-to-b from-primary/105 via-primary/70 to-primary/90" />
        <div className="pattern-lattice absolute inset-0" />
        <div className="relative px-5 pb-6 pt-8 md:px-10 md:pb-10 md:pt-12">
          <p className="mb-1 text-[11px] font-bold uppercase tracking-[0.18em] text-white/60">
            {t('tagline')}
          </p>
          <h1 className="max-w-lg font-display text-[26px] font-extrabold leading-tight text-white md:text-4xl">
            {t('heroTitle')}
          </h1>
          <p className="mt-1.5 max-w-md text-[13.5px] text-white/75 md:text-[15px]">{t('heroSub')}</p>

          <form
            onSubmit={submit}
            className="mt-5 flex items-center gap-2 rounded-2xl bg-white p-1.5 shadow-lg shadow-black/20 md:max-w-xl"
          >
            <Search className="ms-2 h-5 w-5 shrink-0 text-stone-400" strokeWidth={2.2} />
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder={t('searchPlaceholder')}
              className="min-w-0 flex-1 bg-transparent py-2 text-[15px] text-stone-900 outline-none placeholder:text-stone-400"
            />
            <button
              type="submit"
              className="shrink-0 rounded-xl bg-primary px-4 py-2 text-[13.5px] font-bold text-white transition hover:brightness-110"
            >
              {t('search')}
            </button>
          </form>
        </div>
      </section>

      <div className="px-4 md:px-8">
        {/* emergency */}
        <button
          onClick={() => navigate('/requests/new?type=roadside')}
          className="mt-4 flex w-full items-center gap-3 rounded-2xl bg-secondary p-3.5 text-start text-white shadow-lg shadow-secondary/25 transition hover:brightness-105 active:scale-[0.99] md:mt-6"
        >
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white/20">
            <Siren className="h-6 w-6" strokeWidth={2.2} />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block font-display text-[15px] font-extrabold">{t('emergency')}</span>
            <span className="block text-[12px] text-white/85">{t('roadsideQuick')}</span>
          </span>
          <ChevronRight className="h-5 w-5 shrink-0 text-white/70 rtl:rotate-180" />
        </button>

        {/* personal / business mode */}
        <div className="md:hidden">
          <ModeBar />
        </div>

        {/* categories */}
        <section className="mt-6">
          <h2 className="mb-3 font-display text-[17px] font-extrabold text-stone-900">{t('categories')}</h2>
          <div className="grid grid-cols-4 gap-2.5 md:grid-cols-8">
            {CATEGORIES.map((c) => {
              const Icon = ICONS[c.icon] || Car;
              const live = !!c.to;
              const inner = (
                <>
                  <span
                    className={`flex h-11 w-11 items-center justify-center rounded-2xl ${
                      live ? 'bg-primary text-white' : 'bg-stone-100 text-stone-400'
                    }`}
                  >
                    <Icon className="h-[22px] w-[22px]" strokeWidth={2} />
                  </span>
                  <span
                    className={`mt-2 block text-center text-[11.5px] font-bold leading-tight ${
                      live ? 'text-stone-800' : 'text-stone-400'
                    }`}
                  >
                    {t(c.label)}
                  </span>
                  {!live ? (
                    <span className="mt-0.5 block text-center text-[9px] font-semibold text-stone-300">
                      {t('comingSoon')}
                    </span>
                  ) : null}
                </>
              );
              return live ? (
                <Link
                  key={c.key}
                  to={c.to}
                  className="rise flex flex-col items-center rounded-2xl bg-white p-2.5 sand-shadow transition hover:-translate-y-0.5"
                >
                  {inner}
                </Link>
              ) : (
                <button
                  key={c.key}
                  onClick={() => setSoonOpen(true)}
                  className="flex flex-col items-center rounded-2xl bg-white/60 p-2.5"
                >
                  {inner}
                </button>
              );
            })}
          </div>
        </section>

        {/* recent */}
        <section className="mt-7">
          <div className="mb-3 flex items-end justify-between gap-3">
            <h2 className="font-display text-[17px] font-extrabold text-stone-900">{t('recent')}</h2>
            <Link to="/browse" className="inline-flex items-center gap-0.5 text-[12.5px] font-bold text-primary">
              {t('viewAll')}
              <ChevronRight className="h-4 w-4 rtl:rotate-180" />
            </Link>
          </div>

          {loading ? (
            <Loading label={t('loading')} />
          ) : rows.length === 0 ? (
            <Empty
              icon={Car}
              title={t('emptyHome')}
              hint={t('sellSub')}
              action={
                <Link to="/sell" className="rounded-xl bg-secondary px-4 py-2.5 text-[13px] font-bold text-white">
                  {t('emptyHomeCta')}
                </Link>
              }
            />
          ) : (
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              {rows.map((l, i) => (
                <div key={l.id} className="rise" style={{ animationDelay: `${Math.min(i, 6) * 45}ms` }}>
                  <ListingCard listing={l} favorited={ids.has(l.id)} onToggleFav={onToggleFav} />
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      <Modal open={soonOpen} onClose={() => setSoonOpen(false)} title={t('comingSoon')}>
        <div className="pb-2 text-center">
          <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-secondary/10 text-secondary">
            <Siren className="h-7 w-7" strokeWidth={1.8} />
          </div>
          <p className="text-sm text-stone-600">{t('emergencySoon')}</p>
          <button
            onClick={() => setSoonOpen(false)}
            className="mt-5 w-full rounded-xl bg-stone-900 py-3 text-sm font-bold text-white"
          >
            {t('close')}
          </button>
        </div>
      </Modal>

      <Flash msg={flash} />
    </div>
  );
}
