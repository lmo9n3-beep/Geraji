import { Link } from 'react-router-dom';
import { User, Briefcase, Plus, ChevronDown, Building2 } from 'lucide-react';
import { useBusiness } from '../hooks/business';
import { useLang } from '../hooks/lang';
import { useSession } from '../hooks/useSession';
import { typeLabel } from '../hooks/constants';

export default function ModeBar({ compact }) {
  const { t } = useLang();
  const { user } = useSession();
  const { businesses, mode, setMode, activeBusiness, setActiveId, loading } = useBusiness();

  if (!user || loading) return null;

  if (!businesses.length) {
    return (
      <Link
        to="/business/new"
        className={`flex items-center gap-3 rounded-2xl border border-dashed border-primary/30 bg-primary/5 p-3 text-start transition hover:bg-primary/10 ${
          compact ? '' : 'mt-4'
        }`}
      >
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary text-white">
          <Plus className="h-5 w-5" strokeWidth={2.6} />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block font-display text-[13.5px] font-bold text-stone-900">
            {t('joinProvider')}
          </span>
          <span className="block text-[11.5px] leading-snug text-stone-500">{t('joinProviderHint')}</span>
        </span>
      </Link>
    );
  }

  return (
    <div className={`rounded-2xl bg-white p-2 sand-shadow ${compact ? '' : 'mt-4'}`}>
      <div className="flex items-center gap-1 rounded-xl bg-stone-100 p-1">
        <button
          onClick={() => setMode('personal')}
          className={`flex flex-1 items-center justify-center gap-1.5 rounded-lg px-2 py-2 text-[12px] font-bold transition ${
            mode === 'personal' ? 'bg-white text-primary shadow-sm' : 'text-stone-500'
          }`}
        >
          <User className="h-4 w-4" strokeWidth={2.2} />
          {t('modePersonal')}
        </button>
        <button
          onClick={() => setMode('business')}
          className={`flex flex-1 items-center justify-center gap-1.5 rounded-lg px-2 py-2 text-[12px] font-bold transition ${
            mode === 'business' ? 'bg-white text-primary shadow-sm' : 'text-stone-500'
          }`}
        >
          <Briefcase className="h-4 w-4" strokeWidth={2.2} />
          {t('modeBusiness')}
        </button>
      </div>

      {mode === 'business' && activeBusiness ? (
        <div className="mt-2 flex items-center gap-2 px-1">
          {businesses.length > 1 ? (
            <div className="relative min-w-0 flex-1">
              <select
                value={activeBusiness.id}
                onChange={(e) => setActiveId(e.target.value)}
                className="w-full appearance-none rounded-lg border border-stone-200 bg-white py-2 ps-2.5 pe-8 text-[12.5px] font-bold text-stone-800 outline-none focus:border-primary"
              >
                {businesses.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </select>
              <ChevronDown className="pointer-events-none absolute end-2 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
            </div>
          ) : (
            <span className="inline-flex min-w-0 items-center gap-1.5 text-[12px] font-bold text-stone-700">
              <Building2 className="h-4 w-4 shrink-0 text-primary" strokeWidth={2} />
              <span className="truncate">{activeBusiness.name}</span>
            </span>
          )}
          <Link
            to={`/business/${activeBusiness.id}`}
            className="shrink-0 rounded-lg bg-primary/10 px-2.5 py-1.5 text-[11px] font-bold text-primary"
          >
            {t('myBusinesses')}
          </Link>
        </div>
      ) : null}

      {mode === 'business' && activeBusiness ? (
        <p className="mt-1.5 px-1 text-[10.5px] font-semibold text-stone-400">
          {t(typeLabel(activeBusiness.type))} · {t('publishAs', { name: activeBusiness.name })}
        </p>
      ) : (
        <p className="mt-1.5 px-1 text-[10.5px] font-semibold text-stone-400">{t('publishAsPersonal')}</p>
      )}
    </div>
  );
}
