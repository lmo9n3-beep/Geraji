import { useMemo, useState } from 'react';
import { Link, useSearchParams, useNavigate } from 'react-router-dom';
import { Search as SearchIcon, Car, Wrench, Building2, X } from 'lucide-react';
import { useLiveShared } from '../lib/useLive';
import { useLang } from '../hooks/lang';
import { useServiceCats } from '../hooks/serviceCats';
import { typeLabel, groupOfType } from '../hooks/constants';
import { isBizPublic, usePlans } from '../hooks/subs';
import ListingCard, { carTitle } from '../components/ListingCard';
import BusinessCard from '../components/BusinessCard';
import { SmartImg, Empty, Badge, Loading } from '../components/UI';

const TABS = [
  { key: 'all', label: 'tabAll' },
  { key: 'cars', label: 'tabCars' },
  { key: 'providers', label: 'tabProviders' },
  { key: 'services', label: 'tabServices' },
];

export default function SearchPage() {
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const { t, money, num, lang } = useLang();
  const { byKey } = useServiceCats();
  const { plans } = usePlans();

  const q = params.get('q') || '';
  const tab = params.get('tab') || 'all';
  const [draft, setDraft] = useState(q);

  const listQ = useLiveShared('listings', { order: '-createdAt' });
  const bizQ = useLiveShared('businesses', { order: '-createdAt' });
  const svcQ = useLiveShared('services', { order: '-createdAt' });

  const needle = q.trim().toLowerCase();

  const listings = useMemo(() => {
    const rows = Array.isArray(listQ.data) ? listQ.data : [];
    const bizById = {};
    (Array.isArray(bizQ.data) ? bizQ.data : []).forEach((b) => {
      bizById[b.id] = b;
    });
    return rows
      .filter((l) => l.status === 'active' || l.status === 'sold')
      .filter((l) => {
        const b = l.businessId ? bizById[l.businessId] : null;
        return !(b && !isBizPublic(b, plans));
      })
      .filter((l) => {
        if (!needle) return true;
        return [carTitle(l), l.description, l.sellerName, l.make, l.model]
          .filter(Boolean)
          .join(' ')
          .toLowerCase()
          .includes(needle);
      })
      .slice(0, 40);
  }, [listQ.data, bizQ.data, needle, plans]);

  const businesses = useMemo(() => {
    const rows = Array.isArray(bizQ.data) ? bizQ.data : [];
    return rows
      .filter((b) => b.status === 'active' && isBizPublic(b, plans))
      .filter((b) => {
        if (!needle) return true;
        return [b.name, b.description, b.address, b.experience].filter(Boolean).join(' ').toLowerCase().includes(needle);
      })
      .slice(0, 40);
  }, [bizQ.data, needle, plans]);

  const services = useMemo(() => {
    const rows = Array.isArray(svcQ.data) ? svcQ.data : [];
    const active = rows.filter((s) => s.status !== 'paused');
    const bizById = {};
    (Array.isArray(bizQ.data) ? bizQ.data : []).forEach((b) => {
      bizById[b.id] = b;
    });
    return active
      .filter((s) => {
        const b = bizById[s.businessId];
        if (!b || b.status !== 'active' || !isBizPublic(b, plans)) return false;
        if (!needle) return true;
        const cat = byKey(s.categoryKey);
        return [s.title, s.description, b.name, cat ? `${cat.nameAr} ${cat.nameFr}` : '']
          .filter(Boolean)
          .join(' ')
          .toLowerCase()
          .includes(needle);
      })
      .map((s) => ({ ...s, biz: bizById[s.businessId] }))
      .slice(0, 40);
  }, [svcQ.data, bizQ.data, needle, byKey, plans]);

  const submit = (e) => {
    e.preventDefault();
    setParams({ q: draft.trim(), tab });
  };

  const setTab = (key) => setParams({ q: q, tab: key });

  const showCars = tab === 'all' || tab === 'cars';
  const showProviders = tab === 'all' || tab === 'providers';
  const showServices = tab === 'all' || tab === 'services';
  const totalHits = listings.length + businesses.length + services.length;
  const loading = listQ.loading || bizQ.loading;

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-4 md:px-8 md:py-6">
      <h1 className="font-display text-xl font-extrabold text-stone-900 md:text-2xl">{t('searchAll')}</h1>

      <form onSubmit={submit} className="mt-3 flex items-center gap-2 rounded-2xl bg-white p-1.5 sand-shadow">
        <SearchIcon className="ms-2 h-5 w-5 shrink-0 text-stone-400" strokeWidth={2.2} />
        <input
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          placeholder={t('searchPlaceholder')}
          className="min-w-0 flex-1 bg-transparent py-2 text-[15px] outline-none placeholder:text-stone-400"
        />
        {draft ? (
          <button type="button" onClick={() => setDraft('')} className="text-stone-400 hover:text-stone-700">
            <X className="h-4 w-4" />
          </button>
        ) : null}
        <button type="submit" className="shrink-0 rounded-xl bg-primary px-4 py-2 text-[13px] font-bold text-white">
          {t('search')}
        </button>
      </form>

      <div className="mt-3 flex gap-1.5 overflow-x-auto pb-1">
        {TABS.map((x) => (
          <button
            key={x.key}
            onClick={() => setTab(x.key)}
            className={`shrink-0 rounded-full px-3 py-1.5 text-[12px] font-bold transition ${
              tab === x.key ? 'bg-primary text-white' : 'bg-white text-stone-600'
            }`}
          >
            {t(x.label)}
            {x.key === 'cars' ? ` · ${listings.length}` : ''}
            {x.key === 'providers' ? ` · ${businesses.length}` : ''}
            {x.key === 'services' ? ` · ${services.length}` : ''}
          </button>
        ))}
      </div>

      {loading ? (
        <Loading label={t('loading')} />
      ) : totalHits === 0 ? (
        <div className="mt-4">
          <Empty
            icon={SearchIcon}
            title={t('noResults')}
            hint={t('noResultsHint')}
            action={
              <Link to="/browse" className="rounded-xl bg-primary px-4 py-2.5 text-[13px] font-bold text-white">
                {t('browseCars')}
              </Link>
            }
          />
        </div>
      ) : (
        <>
          {showCars && listings.length ? (
            <section className="mt-5">
              <SectionHead icon={Car} title={t('tabCars')} count={listings.length} />
              <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                {listings.map((l) => (
                  <ListingCard key={l.id} listing={l} />
                ))}
              </div>
            </section>
          ) : null}

          {showProviders && businesses.length ? (
            <section className="mt-6">
              <SectionHead icon={Building2} title={t('tabProviders')} count={businesses.length} />
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
                {businesses.map((b) => (
                  <BusinessCard key={b.id} biz={b} />
                ))}
              </div>
            </section>
          ) : null}

          {showServices && services.length ? (
            <section className="mt-6">
              <SectionHead icon={Wrench} title={t('tabServices')} count={services.length} />
              <div className="grid grid-cols-1 gap-2 md:grid-cols-2">
                {services.map((s) => {
                  const cat = byKey(s.categoryKey);
                  const catLabel = cat ? (lang === 'ar' ? cat.nameAr : cat.nameFr) : '';
                  return (
                    <Link
                      key={s.id}
                      to={`/providers/${s.businessId}`}
                      className="flex items-start gap-3 rounded-2xl bg-white p-3 sand-shadow transition hover:shadow-md"
                    >
                      <SmartImg
                        src={s.photos && s.photos[0]}
                        alt=""
                        icon={Wrench}
                        className="h-12 w-12 shrink-0 rounded-xl"
                      />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[13px] font-bold text-stone-900">{s.title}</p>
                        <p className="truncate text-[11.5px] text-stone-500">
                          {s.biz ? s.biz.name : ''}
                          {catLabel ? ` · ${catLabel}` : ''}
                        </p>
                        {s.biz ? (
                          <p className="mt-0.5 text-[10.5px] font-semibold text-primary">
                            {t(typeLabel(s.biz.type))}
                          </p>
                        ) : null}
                      </div>
                      <span className="shrink-0 text-[12px] font-extrabold text-primary">
                        {s.price ? money(s.price) : t('priceOnRequest')}
                      </span>
                    </Link>
                  );
                })}
              </div>
            </section>
          ) : null}
        </>
      )}
    </div>
  );
}

function SectionHead({ icon: Icon, title, count }) {
  return (
    <div className="mb-2.5 flex items-center gap-2">
      <Icon className="h-4 w-4 text-primary" strokeWidth={2.2} />
      <h2 className="font-display text-[15px] font-extrabold text-stone-900">{title}</h2>
      <Badge tone="neutral">{count}</Badge>
    </div>
  );
}
