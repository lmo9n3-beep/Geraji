import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
  Building2,
  Plus,
  Pencil,
  Eye,
  Wrench,
  Car,
  ShieldCheck,
  ChevronRight,
  BarChart3,
  CreditCard,
  LogIn,
} from 'lucide-react';
import { useLiveShared } from '../lib/useLive';
import { useLang } from '../hooks/lang';
import { useSession } from '../hooks/useSession';
import { useBusiness } from '../hooks/business';
import { BUSINESS_STATUS, typeLabel, wilayaLabel } from '../hooks/constants';
import { subInfo, usePlans } from '../hooks/subs';
import ModeBar from '../components/ModeBar';
import { SmartImg, Badge, Empty, Loading } from '../components/UI';

export default function MyBusinesses() {
  const { t, num } = useLang();
  const { user, signIn } = useSession();
  const { businesses, loading, mode, setMode, activeBusiness, setActiveId } = useBusiness();
  const { plans } = usePlans();

  const ids = useMemo(() => businesses.map((b) => b.id), [businesses]);
  const idsKey = ids.join(',') || 'none';

  const svcQ = useLiveShared('services', {
    order: '-createdAt',
    filters: { ownerId: user ? user.id : 'no-session' },
  });
  const services = useMemo(() => (Array.isArray(svcQ.data) ? svcQ.data : []), [svcQ.data]);

  const listQ = useLiveShared('listings', {
    order: '-createdAt',
    filters: { businessId: { in: ids.length ? ids : ['none'] } },
  });
  const listings = useMemo(() => (Array.isArray(listQ.data) ? listQ.data : []), [listQ.data]);

  if (!user) {
    return (
      <div className="mx-auto max-w-md px-4 py-16 text-center">
        <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-primary/10 text-primary">
          <LogIn className="h-8 w-8" strokeWidth={1.8} />
        </div>
        <h1 className="font-display text-xl font-extrabold text-stone-900">{t('myBusinesses')}</h1>
        <p className="mt-1.5 text-sm text-stone-500">{t('joinProviderHint')}</p>
        <button onClick={signIn} className="mt-5 w-full rounded-xl bg-primary py-3 text-sm font-bold text-white">
          {t('signIn')}
        </button>
      </div>
    );
  }

  const svcCount = (bizId) => services.filter((s) => s.businessId === bizId).length;
  const listCount = (bizId) =>
    listings.filter((l) => l.businessId === bizId && (l.status === 'active' || l.status === 'sold')).length;

  return (
    <div className="mx-auto w-full max-w-4xl px-4 py-5 md:px-8">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Building2 className="h-5 w-5 text-primary" />
          <h1 className="font-display text-xl font-extrabold text-stone-900 md:text-2xl">
            {t('myBusinesses')}
          </h1>
        </div>
        <Link
          to="/business/new"
          className="inline-flex items-center gap-1.5 rounded-xl bg-secondary px-3.5 py-2.5 text-[12.5px] font-bold text-white"
        >
          <Plus className="h-4 w-4" strokeWidth={2.6} />
          {t('addBusiness')}
        </Link>
      </div>
      <p className="mt-0.5 text-[13px] text-stone-500">{t('myBusinessesHint')}</p>

      <ModeBar compact />

      {loading ? (
        <Loading label={t('loading')} />
      ) : businesses.length === 0 ? (
        <div className="mt-4">
          <Empty
            icon={Building2}
            title={t('noBusinessYet')}
            hint={t('joinProviderHint')}
            action={
              <Link
                to="/business/new"
                className="rounded-xl bg-primary px-4 py-2.5 text-[13px] font-bold text-white"
              >
                {t('joinProvider')}
              </Link>
            }
          />
        </div>
      ) : (
        <div className="mt-4 space-y-3">
          {businesses.map((b) => {
            const isActive = activeBusiness && activeBusiness.id === b.id && mode === 'business';
            const sub = subInfo(b, plans);
            return (
              <div
                key={b.id}
                className={`rounded-2xl bg-white p-4 sand-shadow ${
                  isActive ? 'ring-2 ring-primary/30' : ''
                }`}
              >
                <div className="flex items-start gap-3">
                  <SmartImg
                    src={b.logo || (Array.isArray(b.photos) ? b.photos[0] : null)}
                    alt={b.name}
                    icon={Building2}
                    className="h-14 w-14 shrink-0 rounded-xl"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <p className="font-display text-[15px] font-extrabold text-stone-900">{b.name}</p>
                      <Badge
                        tone={
                          b.status === 'active' ? 'green' : b.status === 'suspended' ? 'red' : 'amber'
                        }
                      >
                        {t(BUSINESS_STATUS[b.status] || 'pendingReview')}
                      </Badge>
                      {b.badges && b.badges.approved ? (
                        <Badge tone="primary">
                          <ShieldCheck className="h-3 w-3" />
                          {t('vApproved')}
                        </Badge>
                      ) : null}
                      <Badge
                        tone={
                          sub.status === 'trial'
                            ? 'amber'
                            : sub.status === 'active'
                            ? 'green'
                            : sub.status === 'expired'
                            ? 'red'
                            : 'neutral'
                        }
                      >
                        {t(
                          sub.status === 'trial'
                            ? 'subBadgeTrial'
                            : sub.status === 'active'
                            ? 'subBadgeActive'
                            : sub.status === 'expired'
                            ? 'subBadgeExpired'
                            : 'subBadgeNone'
                        )}
                        {sub.daysLeft != null && sub.activeSub ? ` · ${t('subDays', { n: sub.daysLeft })}` : ''}
                      </Badge>
                    </div>
                    <p className="mt-0.5 text-[11.5px] font-semibold text-primary">{t(typeLabel(b.type))}</p>
                    <p className="text-[11px] text-stone-400">
                      {(Array.isArray(b.coverageWilayas) ? b.coverageWilayas : [])
                        .slice(0, 3)
                        .map((w) => t(wilayaLabel(w)))
                        .join(' · ')}
                    </p>
                  </div>
                </div>

                {b.status === 'pending' ? (
                  <p className="mt-2 rounded-lg bg-amber-50 px-3 py-2 text-[11.5px] font-semibold text-amber-800">
                    {t('pendingBody')}
                  </p>
                ) : null}

                {b.status !== 'pending' && sub.blocked ? (
                  <p className="mt-2 rounded-lg bg-amber-50 px-3 py-2 text-[11.5px] font-semibold text-amber-800">
                    {t('subHiddenPublic')}
                  </p>
                ) : null}

                <div className="mt-3 grid grid-cols-3 gap-2">
                  <Stat icon={Wrench} label={t('statServices')} value={num(svcCount(b.id))} />
                  <Stat icon={Car} label={t('statListings')} value={num(listCount(b.id))} />
                  <Stat icon={BarChart3} label={t('statViews')} value={num(b.views || 0)} />
                </div>

                <div className="mt-3 flex flex-wrap gap-1.5">
                  <Link
                    to={`/providers/${b.id}`}
                    className="inline-flex items-center gap-1 rounded-lg bg-stone-100 px-2.5 py-1.5 text-[11.5px] font-bold text-stone-700"
                  >
                    <Eye className="h-3.5 w-3.5" />
                    {t('viewProfile')}
                  </Link>
                  <Link
                    to={`/business/${b.id}`}
                    className="inline-flex items-center gap-1 rounded-lg bg-stone-100 px-2.5 py-1.5 text-[11.5px] font-bold text-stone-700"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                    {t('editListing')}
                  </Link>
                  <Link
                    to={`/business/${b.id}/service/new`}
                    className="inline-flex items-center gap-1 rounded-lg bg-secondary/10 px-2.5 py-1.5 text-[11.5px] font-bold text-secondary"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    {t('publishService')}
                  </Link>
                  <Link
                    to={`/business/${b.id}/subscription`}
                    className="inline-flex items-center gap-1 rounded-lg bg-amber-100 px-2.5 py-1.5 text-[11.5px] font-bold text-amber-900"
                  >
                    <CreditCard className="h-3.5 w-3.5" />
                    {t('viewSubscription')}
                  </Link>
                  <button
                    onClick={() => {
                      setActiveId(b.id);
                      setMode('business');
                    }}
                    className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-[11.5px] font-bold ${
                      isActive ? 'bg-primary text-white' : 'bg-primary/10 text-primary'
                    }`}
                  >
                    <ChevronRight className="h-3.5 w-3.5 rtl:rotate-180" />
                    {isActive ? t('modeBusiness') : t('switchToBusiness')}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

function Stat({ icon: Icon, label, value }) {
  return (
    <div className="rounded-xl bg-stone-50 px-2.5 py-2">
      <p className="flex items-center gap-1 text-[10px] font-bold text-stone-400">
        <Icon className="h-3 w-3" />
        {label}
      </p>
      <p className="mt-0.5 font-display text-[15px] font-extrabold text-primary">{value}</p>
    </div>
  );
}
