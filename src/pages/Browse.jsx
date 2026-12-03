import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { SlidersHorizontal, Search, X, Car } from 'lucide-react';
import { db } from '../lib/db';
import { useLang } from '../hooks/lang';
import { useCatalog } from '../hooks/useCatalog';
import { useHiddenBusinessIds } from '../hooks/subs';
import { FUELS, TRANSMISSIONS, CONDITIONS, DRIVETRAINS } from '../hooks/constants';
import ListingCard from '../components/ListingCard';
import { useFavorites } from '../hooks/useFavorites';
import { useSession } from '../hooks/useSession';
import { Empty, Loading, Modal, Flash, useFlash, inputCls, labelCls } from '../components/UI';

const EMPTY = {
  q: '',
  make: '',
  model: '',
  fuel: '',
  transmission: '',
  condition: '',
  drivetrain: '',
  priceMin: '',
  priceMax: '',
  yearMin: '',
  yearMax: '',
  sort: 'new',
};

export default function Browse() {
  const { t } = useLang();
  const [params] = useSearchParams();
  const { user, signIn } = useSession();
  const { ids, toggle } = useFavorites();
  const { makes, modelsFor } = useCatalog();
  const hiddenBiz = useHiddenBusinessIds();
  const [flash, showFlash] = useFlash();

  const [f, setF] = useState({ ...EMPTY, q: params.get('q') || '', make: params.get('make') || '' });
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [sheet, setSheet] = useState(false);

  const [qInput, setQInput] = useState(params.get('q') || '');

  useEffect(() => {
    const q = params.get('q');
    if (q !== null) {
      setF((prev) => ({ ...prev, q }));
      setQInput(q);
    }
  }, [params]);

  useEffect(() => {
    const id = window.setTimeout(() => {
      setF((prev) => (prev.q === qInput ? prev : { ...prev, q: qInput }));
    }, 450);
    return () => window.clearTimeout(id);
  }, [qInput]);

  const set = (k, v) => setF((prev) => ({ ...prev, [k]: v, ...(k === 'make' ? { model: '' } : {}) }));

  const activeCount = useMemo(
    () =>
      ['make', 'model', 'fuel', 'transmission', 'condition', 'drivetrain', 'priceMin', 'priceMax', 'yearMin', 'yearMax'].filter(
        (k) => f[k] !== ''
      ).length,
    [f]
  );

  useEffect(() => {
    let alive = true;
    setLoading(true);
    const run = async () => {
      try {
        const filter = { status: { in: ['active', 'sold'] } };
        if (f.make) filter.make = f.make;
        if (f.model) filter.model = f.model;
        if (f.fuel) filter.fuel = f.fuel;
        if (f.transmission) filter.transmission = f.transmission;
        if (f.condition) filter.condition = f.condition;
        if (f.drivetrain) filter.drivetrain = f.drivetrain;
        const price = {};
        if (f.priceMin) price.gte = Number(f.priceMin);
        if (f.priceMax) price.lte = Number(f.priceMax);
        if (Object.keys(price).length) filter.price = price;
        const year = {};
        if (f.yearMin) year.gte = Number(f.yearMin);
        if (f.yearMax) year.lte = Number(f.yearMax);
        if (Object.keys(year).length) filter.year = year;

        const order = f.sort === 'priceAsc' ? 'price' : f.sort === 'priceDesc' ? '-price' : '-createdAt';

        let list;
        if (f.q.trim()) {
          list = await db.searchShared('listings', f.q.trim(), { limit: 300 });
          list = list.filter((l) => {
            if (l.status !== 'active' && l.status !== 'sold') return false;
            if (f.make && l.make !== f.make) return false;
            if (f.model && l.model !== f.model) return false;
            if (f.fuel && l.fuel !== f.fuel) return false;
            if (f.transmission && l.transmission !== f.transmission) return false;
            if (f.condition && l.condition !== f.condition) return false;
            if (f.drivetrain && String(l.drivetrain) !== f.drivetrain) return false;
            if (f.priceMin && Number(l.price) < Number(f.priceMin)) return false;
            if (f.priceMax && Number(l.price) > Number(f.priceMax)) return false;
            if (f.yearMin && Number(l.year) < Number(f.yearMin)) return false;
            if (f.yearMax && Number(l.year) > Number(f.yearMax)) return false;
            return true;
          });
          list.sort((a, b) => {
            if (order === 'price') return Number(a.price) - Number(b.price);
            if (order === '-price') return Number(b.price) - Number(a.price);
            return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
          });
        } else {
          list = await db.selectShared('listings', filter, { order });
        }
        const visible = (Array.isArray(list) ? list : []).filter(
          (l) =>
            (!l.expiresAt || new Date(l.expiresAt).getTime() > Date.now() || l.status === 'sold') &&
            !(l.businessId && hiddenBiz.has(l.businessId))
        );
        if (alive) setRows(visible);
      } catch {
        if (alive) setRows([]);
      } finally {
        if (alive) setLoading(false);
      }
    };
    run();
    return () => {
      alive = false;
    };
  }, [f.make, f.model, f.fuel, f.transmission, f.condition, f.drivetrain, f.priceMin, f.priceMax, f.yearMin, f.yearMax, f.sort, f.q, hiddenBiz]);

  const onToggleFav = async (id) => {
    if (!user) {
      showFlash(t('signInToSave'));
      signIn();
      return;
    }
    await toggle(id);
  };

  const FiltersBody = (
    <div className="space-y-4">
      <div>
        <label className={labelCls}>{t('search')}</label>
        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400 start-3" />
          <input
            value={qInput}
            onChange={(e) => setQInput(e.target.value)}
            placeholder={t('searchPlaceholder')}
            className={`${inputCls} ps-9`}
          />
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className={labelCls}>{t('make')}</label>
          <select value={f.make} onChange={(e) => set('make', e.target.value)} className={inputCls}>
            <option value="">{t('anyMake')}</option>
            {makes.map((m) => (
              <option key={m.id || m.name} value={m.name}>
                {m.name}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className={labelCls}>{t('model')}</label>
          <select value={f.model} onChange={(e) => set('model', e.target.value)} className={inputCls} disabled={!f.make}>
            <option value="">{t('anyModel')}</option>
            {modelsFor(f.make).map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className={labelCls}>{t('price')}</label>
          <div className="flex items-center gap-1.5">
            <input
              type="number"
              inputMode="numeric"
              value={f.priceMin}
              onChange={(e) => set('priceMin', e.target.value)}
              placeholder={t('priceFrom')}
              className={inputCls}
            />
            <span className="text-stone-300">—</span>
            <input
              type="number"
              inputMode="numeric"
              value={f.priceMax}
              onChange={(e) => set('priceMax', e.target.value)}
              placeholder={t('priceTo')}
              className={inputCls}
            />
          </div>
        </div>
        <div>
          <label className={labelCls}>{t('year')}</label>
          <div className="flex items-center gap-1.5">
            <input
              type="number"
              inputMode="numeric"
              value={f.yearMin}
              onChange={(e) => set('yearMin', e.target.value)}
              placeholder={t('yearFrom')}
              className={inputCls}
            />
            <span className="text-stone-300">—</span>
            <input
              type="number"
              inputMode="numeric"
              value={f.yearMax}
              onChange={(e) => set('yearMax', e.target.value)}
              placeholder={t('yearTo')}
              className={inputCls}
            />
          </div>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className={labelCls}>{t('fuel')}</label>
          <select value={f.fuel} onChange={(e) => set('fuel', e.target.value)} className={inputCls}>
            <option value="">{t('any')}</option>
            {FUELS.map((o) => (
              <option key={o.value} value={o.value}>
                {t(o.label)}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className={labelCls}>{t('transmission')}</label>
          <select value={f.transmission} onChange={(e) => set('transmission', e.target.value)} className={inputCls}>
            <option value="">{t('any')}</option>
            {TRANSMISSIONS.map((o) => (
              <option key={o.value} value={o.value}>
                {t(o.label)}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className={labelCls}>{t('condition')}</label>
          <select value={f.condition} onChange={(e) => set('condition', e.target.value)} className={inputCls}>
            <option value="">{t('any')}</option>
            {CONDITIONS.map((o) => (
              <option key={o.value} value={o.value}>
                {t(o.label)}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className={labelCls}>{t('drivetrain')}</label>
          <select value={f.drivetrain} onChange={(e) => set('drivetrain', e.target.value)} className={inputCls}>
            <option value="">{t('any')}</option>
            {DRIVETRAINS.map((o) => (
              <option key={o.value} value={o.value}>
                {t(o.label)}
              </option>
            ))}
          </select>
        </div>
      </div>

      <button
        onClick={() => setF((prev) => ({ ...EMPTY, q: prev.q }))}
        className="w-full rounded-xl border border-stone-200 py-2.5 text-[13px] font-bold text-stone-600 transition hover:bg-stone-50"
      >
        {t('reset')}
      </button>
    </div>
  );

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-4 md:px-8 md:py-6">
      <div className="mb-4 flex items-center justify-between gap-3">
        <h1 className="font-display text-xl font-extrabold text-stone-900 md:text-2xl">{t('browseTitle')}</h1>
        <div className="flex items-center gap-2">
          <select
            value={f.sort}
            onChange={(e) => set('sort', e.target.value)}
            className="rounded-xl border border-stone-200 bg-white px-3 py-2 text-[12.5px] font-semibold text-stone-700 outline-none"
          >
            <option value="new">{t('sortNew')}</option>
            <option value="priceAsc">{t('sortPriceAsc')}</option>
            <option value="priceDesc">{t('sortPriceDesc')}</option>
          </select>
          <button
            onClick={() => setSheet(true)}
            className="relative flex items-center gap-1.5 rounded-xl bg-primary px-3.5 py-2 text-[12.5px] font-bold text-white md:hidden"
          >
            <SlidersHorizontal className="h-4 w-4" strokeWidth={2.2} />
            {t('filters')}
            {activeCount ? (
              <span className="absolute -end-1 -top-1 flex h-5 w-5 items-center justify-center rounded-full bg-secondary text-[10px] font-extrabold text-white">
                {activeCount}
              </span>
            ) : null}
          </button>
        </div>
      </div>

      <div className="md:grid md:grid-cols-[270px_1fr] md:gap-7">
        <aside className="hidden md:block">
          <div className="sticky top-4 rounded-2xl bg-white p-4 sand-shadow">
            <p className="mb-3 font-display text-sm font-extrabold text-stone-800">{t('filters')}</p>
            {FiltersBody}
          </div>
        </aside>

        <div>
          <p className="mb-3 text-[12.5px] font-semibold text-stone-500">
            {loading ? t('loading') : `${rows.length} ${t('results')}`}
          </p>
          {loading ? (
            <Loading label={t('loading')} />
          ) : rows.length === 0 ? (
            <Empty
              icon={Car}
              title={t('noResults')}
              hint={t('noResultsHint')}
              action={
                <button
                  onClick={() => setF({ ...EMPTY })}
                  className="rounded-xl bg-primary px-4 py-2.5 text-[13px] font-bold text-white"
                >
                  {t('reset')}
                </button>
              }
            />
          ) : (
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
              {rows.map((l) => (
                <ListingCard key={l.id} listing={l} favorited={ids.has(l.id)} onToggleFav={onToggleFav} />
              ))}
            </div>
          )}
        </div>
      </div>

      <Modal open={sheet} onClose={() => setSheet(false)} title={t('filters')}>
        {FiltersBody}
        <button
          onClick={() => setSheet(false)}
          className="mt-4 w-full rounded-xl bg-primary py-3 text-sm font-bold text-white"
        >
          {t('apply')}
        </button>
      </Modal>

      <Flash msg={flash} />
    </div>
  );
}
