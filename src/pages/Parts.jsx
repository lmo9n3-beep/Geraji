import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Cog, Plus, Search, SlidersHorizontal, X, Car as CarIcon } from 'lucide-react';
import { useLiveShared } from '../lib/useLive';
import { useLang } from '../hooks/lang';
import { PART_CATEGORIES, CONDITIONS, ENGINE_TYPES, OPTION_LABELS } from '../hooks/constants';
import { useSession } from '../hooks/useSession';
import { SmartImg, Badge, Empty, Loading, inputCls, labelCls } from '../components/UI';

const price = (n) => Number(n) || 0;

export default function Parts() {
  const { t, money } = useLang();
  const { user } = useSession();
  const [q, setQ] = useState('');
  const [cat, setCat] = useState('');
  const [cond, setCond] = useState('');
  const [engine, setEngine] = useState('');
  const [make, setMake] = useState('');
  const [minP, setMinP] = useState('');
  const [maxP, setMaxP] = useState('');
  const [sort, setSort] = useState('new');
  const [open, setOpen] = useState(false);

  const { data, loading } = useLiveShared('parts', { order: '-createdAt' });
  const makesQ = useLiveShared('makes', { order: 'name' });

  const makes = Array.isArray(makesQ.data) ? makesQ.data : [];
  const rows = useMemo(() => {
    let list = (Array.isArray(data) ? data : []).filter((p) => p.status !== 'hidden' && p.status !== 'sold');
    const needle = q.trim().toLowerCase();
    if (needle) {
      list = list.filter((p) =>
        [p.name, p.brand, p.partNumber, p.model].filter(Boolean).join(' ').toLowerCase().includes(needle)
      );
    }
    if (cat) list = list.filter((p) => p.categoryKey === cat);
    if (cond) list = list.filter((p) => p.condition === cond);
    if (engine) list = list.filter((p) => p.engineType === engine);
    if (make) list = list.filter((p) => p.makeId === make || p.make === make);
    if (minP) list = list.filter((p) => price(p.price) >= Number(minP));
    if (maxP) list = list.filter((p) => price(p.price) <= Number(maxP));
    if (sort === 'cheap') list.sort((a, b) => price(a.price) - price(b.price));
    else if (sort === 'expensive') list.sort((a, b) => price(b.price) - price(a.price));
    return list;
  }, [data, q, cat, cond, engine, make, minP, maxP, sort]);

  const filters = (
    <div className="space-y-3">
      <div>
        <label className={labelCls}>{t('partCategory')}</label>
        <select value={cat} onChange={(e) => setCat(e.target.value)} className={inputCls}>
          <option value="">{t('allTypes')}</option>
          {PART_CATEGORIES.map((c) => (
            <option key={c.value} value={c.value}>
              {t(c.label)}
            </option>
          ))}
        </select>
      </div>
      <div>
        <label className={labelCls}>{t('compatibleWith')}</label>
        <select value={make} onChange={(e) => setMake(e.target.value)} className={inputCls}>
          <option value="">{t('allTypes')}</option>
          {makes.map((m) => (
            <option key={m.id} value={m.id}>
              {m.name}
            </option>
          ))}
        </select>
      </div>
      <div>
        <label className={labelCls}>{t('partConditionLabel')}</label>
        <select value={cond} onChange={(e) => setCond(e.target.value)} className={inputCls}>
          <option value="">{t('allTypes')}</option>
          {CONDITIONS.map((c) => (
            <option key={c.value} value={c.value}>
              {t(c.label)}
            </option>
          ))}
        </select>
      </div>
      <div>
        <label className={labelCls}>{t('engineType')}</label>
        <select value={engine} onChange={(e) => setEngine(e.target.value)} className={inputCls}>
          <option value="">{t('allTypes')}</option>
          {ENGINE_TYPES.map((c) => (
            <option key={c.value} value={c.value}>
              {t(c.label)}
            </option>
          ))}
        </select>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <div>
          <label className={labelCls}>{t('priceFrom')}</label>
          <input value={minP} onChange={(e) => setMinP(e.target.value)} inputMode="numeric" className={inputCls} />
        </div>
        <div>
          <label className={labelCls}>{t('priceTo')}</label>
          <input value={maxP} onChange={(e) => setMaxP(e.target.value)} inputMode="numeric" className={inputCls} />
        </div>
      </div>
      <div>
        <label className={labelCls}>{t('sort')}</label>
        <select value={sort} onChange={(e) => setSort(e.target.value)} className={inputCls}>
          <option value="new">{t('sortNew')}</option>
          <option value="cheap">{t('sortPriceAsc')}</option>
          <option value="expensive">{t('sortPriceDesc')}</option>
        </select>
      </div>
    </div>
  );

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-4 md:px-8 md:py-6">
      <div className="mb-3 flex items-start justify-between gap-3">
        <div>
          <h1 className="font-display text-xl font-extrabold text-stone-900 md:text-2xl">{t('partsTitle')}</h1>
          <p className="text-[12px] text-stone-500">{t('partsSub')}</p>
        </div>
        <Link
          to="/parts/new"
          className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-secondary px-3.5 py-2.5 text-[12.5px] font-bold text-white shadow-sm"
        >
          <Plus className="h-4 w-4" strokeWidth={2.6} />
          {t('addPart')}
        </Link>
      </div>

      <div className="flex gap-2">
        <div className="flex flex-1 items-center gap-2 rounded-xl border border-stone-200 bg-white px-3">
          <Search className="h-4 w-4 shrink-0 text-stone-400" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder={t('partsSearchPh')}
            className="min-w-0 flex-1 bg-transparent py-2.5 text-[14px] outline-none placeholder:text-stone-400"
          />
        </div>
        <button
          onClick={() => setOpen(true)}
          className="inline-flex items-center gap-1.5 rounded-xl bg-stone-900 px-3.5 text-[12.5px] font-bold text-white md:hidden"
        >
          <SlidersHorizontal className="h-4 w-4" />
          {t('filters')}
        </button>
      </div>

      <div className="mt-4 md:grid md:grid-cols-[260px_1fr] md:gap-6">
        <aside className="hidden rounded-2xl bg-white p-4 sand-shadow md:block">
          <p className="mb-3 font-display text-[13.5px] font-extrabold text-stone-900">{t('filters')}</p>
          {filters}
        </aside>

        <div className="min-w-0">
          {loading ? (
            <Loading label={t('loading')} />
          ) : rows.length === 0 ? (
            <Empty
              icon={Cog}
              title={t('partsEmpty')}
              hint={t('partsEmptyHint')}
              action={
                <Link to="/parts/new" className="rounded-xl bg-secondary px-4 py-2.5 text-[13px] font-bold text-white">
                  {t('addPart')}
                </Link>
              }
            />
          ) : (
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
              {rows.map((p) => {
                const photo = (Array.isArray(p.photos) ? p.photos : []).filter(Boolean)[0];
                return (
                  <Link
                    key={p.id}
                    to={`/part/${p.id}`}
                    className="group overflow-hidden rounded-2xl bg-white sand-shadow transition hover:-translate-y-0.5"
                  >
                    <SmartImg src={photo} alt={p.name} icon={Cog} className="aspect-[4/3] w-full" />
                    <div className="p-3">
                      <p className="truncate text-[13px] font-bold text-stone-900">{p.name}</p>
                      <p className="truncate text-[11px] text-stone-500">
                        {[p.brand, p.makeName, p.model].filter(Boolean).join(' · ') || t('partDetails')}
                      </p>
                      <div className="mt-1.5 flex items-center justify-between gap-2">
                        <span className="text-[13.5px] font-extrabold text-primary">{money(p.price)}</span>
                        <Badge tone={p.condition === 'new' ? 'green' : 'amber'}>
                          {t(OPTION_LABELS[p.condition] || 'cond_used')}
                        </Badge>
                      </div>
                      {p.businessId ? (
                        <p className="mt-1 truncate text-[10.5px] font-bold text-stone-400">{p.sellerName || ''}</p>
                      ) : null}
                    </div>
                  </Link>
                );
              })}
            </div>
          )}

          {user ? null : (
            <p className="mt-4 flex items-center gap-1.5 text-[11.5px] text-stone-400">
              <CarIcon className="h-3.5 w-3.5" />
              {t('signInToContact')}
            </p>
          )}
        </div>
      </div>

      {open ? (
        <div className="fixed inset-0 z-40 flex items-end bg-stone-900/40 md:hidden" onClick={() => setOpen(false)}>
          <div
            className="max-h-[85vh] w-full overflow-y-auto rounded-t-3xl bg-white p-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-3 flex items-center justify-between">
              <p className="font-display text-[15px] font-extrabold text-stone-900">{t('filters')}</p>
              <button onClick={() => setOpen(false)} className="rounded-full p-2 text-stone-500">
                <X className="h-4 w-4" />
              </button>
            </div>
            {filters}
            <button
              onClick={() => setOpen(false)}
              className="mt-4 w-full rounded-xl bg-primary py-3 text-sm font-bold text-white"
            >
              {t('search')}
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
