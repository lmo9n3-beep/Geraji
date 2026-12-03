import { useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  Search,
  MapPin,
  Wrench,
  Building2,
  Sparkles,
  Store,
  Crosshair,
  SlidersHorizontal,
  Plus,
  X,
} from 'lucide-react';
import { useLiveShared } from '../lib/useLive';
import { maps } from '../lib/maps';
import { useLang } from '../hooks/lang';
import { useSession } from '../hooks/useSession';
import { useServiceCats } from '../hooks/serviceCats';
import { useBizFavorites } from '../hooks/useBizFavorites';
import { subInfo, usePlans } from '../hooks/subs';
import {
  DIRECTORY_GROUPS,
  WILAYAS,
  wilayaLabel,
  groupOfType,
  distanceKm,
} from '../hooks/constants';
import BusinessCard from '../components/BusinessCard';
import { Empty, Loading, Flash, useFlash, Spinner } from '../components/UI';

const GROUP_ICONS = { Wrench, Building2, Sparkles, Store };
const RADII = [0, 25, 50, 100, 250];

export default function Directory() {
  const { group } = useParams();
  const { t, num, lang } = useLang();
  const { user, signIn } = useSession();
  const { forGroup } = useServiceCats();
  const { ids, toggle } = useBizFavorites();
  const { plans } = usePlans();
  const [flash, showFlash] = useFlash();

  const grp = DIRECTORY_GROUPS.find((g) => g.key === group) || DIRECTORY_GROUPS[0];
  const GroupIcon = GROUP_ICONS[grp.icon] || Wrench;

  const [q, setQ] = useState('');
  const [cat, setCat] = useState('');
  const [wilaya, setWilaya] = useState('');
  const [radius, setRadius] = useState(0);
  const [pos, setPos] = useState(null);
  const [locating, setLocating] = useState(false);

  const { data: bizData, loading } = useLiveShared('businesses', { order: '-createdAt' });
  const { data: svcData } = useLiveShared('services', { order: '-createdAt' });

  const businesses = useMemo(() => (Array.isArray(bizData) ? bizData : []), [bizData]);
  const services = useMemo(() => (Array.isArray(svcData) ? svcData : []), [svcData]);
  const cats = forGroup(grp.key);
  const catLabel = (c) =>
    lang === 'ar' ? c.nameAr || c.nameFr || c.key : c.nameFr || c.nameAr || c.key;

  const serviceCount = useMemo(() => {
    const map = {};
    services.forEach((s) => {
      if (s.status && s.status !== 'active') return;
      map[s.businessId] = (map[s.businessId] || 0) + 1;
    });
    return map;
  }, [services]);

  const rows = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return businesses
      .filter((b) => b.status === 'active' && subInfo(b, plans).publicOk)
      .filter((b) => groupOfType(b.type) === grp.key)
      .filter((b) => {
        if (!cat) return true;
        const specs = Array.isArray(b.specialties) ? b.specialties : [];
        return specs.includes(cat);
      })
      .filter((b) => {
        if (!wilaya) return true;
        const areas = Array.isArray(b.coverageWilayas) ? b.coverageWilayas : [];
        return areas.includes(wilaya);
      })
      .filter((b) => {
        if (!needle) return true;
        const hay = [b.name, b.description, b.address, b.experience]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        return hay.includes(needle);
      })
      .map((b) => ({
        biz: b,
        distance: pos ? distanceKm(pos, { lat: b.lat, lng: b.lng }) : null,
      }))
      .filter((r) => (radius && pos ? r.distance != null && r.distance <= radius : true))
      .sort((a, b) => {
        if (pos) {
          if (a.distance == null && b.distance == null) return 0;
          if (a.distance == null) return 1;
          if (b.distance == null) return -1;
          return a.distance - b.distance;
        }
        return new Date(b.biz.createdAt || 0) - new Date(a.biz.createdAt || 0);
      });
  }, [businesses, grp.key, cat, wilaya, q, pos, radius, plans]);

  const locate = async () => {
    setLocating(true);
    try {
      const p = await maps.getCurrentLocation({ timeout: 8000 });
      setPos({ lat: p.lat, lng: p.lng });
    } catch {
      showFlash(t('locationFail'));
    } finally {
      setLocating(false);
    }
  };

  const onFav = async (id) => {
    if (!user) {
      showFlash(t('signInToSave'));
      signIn();
      return;
    }
    await toggle(id);
  };

  const filtered = cat || wilaya || q.trim() || radius;

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-4 md:px-8 md:py-6">
      {/* header */}
      <div className="flex items-start gap-3">
        <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-primary text-white shadow-sm">
          <GroupIcon className="h-6 w-6" strokeWidth={2} />
        </span>
        <div className="min-w-0 flex-1">
          <h1 className="font-display text-xl font-extrabold text-stone-900 md:text-2xl">{t(grp.label)}</h1>
          <p className="mt-0.5 text-[12.5px] text-stone-500">{t('dirHint')}</p>
        </div>
        <Link
          to="/business/new"
          className="hidden shrink-0 items-center gap-1.5 rounded-xl bg-secondary px-3.5 py-2.5 text-[12.5px] font-bold text-white md:inline-flex"
        >
          <Plus className="h-4 w-4" strokeWidth={2.6} />
          {t('joinProvider')}
        </Link>
      </div>

      {/* search row */}
      <div className="mt-4 flex flex-col gap-2 md:flex-row md:items-center">
        <div className="flex flex-1 items-center gap-2 rounded-xl border border-stone-200 bg-white px-3 py-2">
          <Search className="h-4 w-4 shrink-0 text-stone-400" strokeWidth={2.2} />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder={t('searchPlaceholder')}
            className="min-w-0 flex-1 bg-transparent text-[14px] outline-none placeholder:text-stone-400"
          />
          {q ? (
            <button onClick={() => setQ('')} className="text-stone-400 hover:text-stone-700">
              <X className="h-4 w-4" />
            </button>
          ) : null}
        </div>
        <div className="flex gap-2">
          <div className="relative flex-1 md:w-44 md:flex-none">
            <MapPin className="pointer-events-none absolute start-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
            <select
              value={wilaya}
              onChange={(e) => setWilaya(e.target.value)}
              className="w-full appearance-none rounded-xl border border-stone-200 bg-white py-2.5 ps-8 pe-7 text-[12.5px] font-semibold text-stone-700 outline-none focus:border-primary"
            >
              <option value="">{t('allZones')}</option>
              {WILAYAS.map((w) => (
                <option key={w} value={w}>
                  {t(wilayaLabel(w))}
                </option>
              ))}
            </select>
          </div>
          <button
            onClick={locate}
            className={`inline-flex shrink-0 items-center gap-1.5 rounded-xl border px-3 py-2.5 text-[12px] font-bold transition ${
              pos ? 'border-primary bg-primary/10 text-primary' : 'border-stone-200 bg-white text-stone-600'
            }`}
          >
            {locating ? <Spinner className="h-4 w-4" /> : <Crosshair className="h-4 w-4" strokeWidth={2.2} />}
            <span className="hidden sm:inline">{t('useMyLocation')}</span>
          </button>
        </div>
      </div>

      {/* category chips */}
      <div className="mt-3 flex gap-1.5 overflow-x-auto pb-1">
        <button
          onClick={() => setCat('')}
          className={`shrink-0 rounded-full px-3 py-1.5 text-[12px] font-bold transition ${
            cat === '' ? 'bg-primary text-white' : 'bg-white text-stone-600'
          }`}
        >
          {t('all')}
        </button>
        {cats.map((c) => (
          <button
            key={c.key}
            onClick={() => setCat(cat === c.key ? '' : c.key)}
            className={`shrink-0 rounded-full px-3 py-1.5 text-[12px] font-bold transition ${
              cat === c.key ? 'bg-primary text-white' : 'bg-white text-stone-600'
            }`}
          >
            {catLabel(c)}
          </button>
        ))}
      </div>

      {/* distance radius */}
      {pos ? (
        <div className="mt-2 flex items-center gap-1.5 overflow-x-auto pb-1 text-[11.5px]">
          <span className="inline-flex shrink-0 items-center gap-1 font-bold text-stone-500">
            <SlidersHorizontal className="h-3.5 w-3.5" />
            {t('radius')}
          </span>
          {RADII.map((r) => (
            <button
              key={r}
              onClick={() => setRadius(r)}
              className={`shrink-0 rounded-full px-2.5 py-1 font-bold transition ${
                radius === r ? 'bg-secondary text-white' : 'bg-white text-stone-600'
              }`}
            >
              {r === 0 ? t('allDistances') : t('withinKm', { n: r })}
            </button>
          ))}
        </div>
      ) : null}

      {/* results */}
      <div className="mt-4">
        <div className="mb-2.5 flex items-center justify-between">
          <p className="text-[12px] font-bold text-stone-500">
            {num(rows.length)} {t('results')}
          </p>
          {filtered ? (
            <button
              onClick={() => {
                setCat('');
                setWilaya('');
                setQ('');
                setRadius(0);
              }}
              className="text-[11.5px] font-bold text-primary"
            >
              {t('reset')}
            </button>
          ) : null}
        </div>

        {loading ? (
          <Loading label={t('loading')} />
        ) : rows.length === 0 ? (
          <Empty
            icon={GroupIcon}
            title={t('noProviders')}
            hint={t('noProvidersHint')}
            action={
              <Link
                to="/business/new"
                className="rounded-xl bg-secondary px-4 py-2.5 text-[13px] font-bold text-white"
              >
                {t('joinProvider')}
              </Link>
            }
          />
        ) : (
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
            {rows.map(({ biz, distance }, i) => (
              <div key={biz.id} className="rise" style={{ animationDelay: `${Math.min(i, 6) * 40}ms` }}>
                <BusinessCard
                  biz={{ ...biz, servicesCount: serviceCount[biz.id] || 0 }}
                  distance={distance}
                  favorited={ids.has(biz.id)}
                  onToggleFav={onFav}
                />
              </div>
            ))}
          </div>
        )}
      </div>

      <Flash msg={flash} />
    </div>
  );
}
