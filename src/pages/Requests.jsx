import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ClipboardList,
  Siren,
  Wrench,
  CalendarClock,
  ClipboardCheck,
  Cog,
  Car as CarIcon,
  ChevronRight,
  Briefcase,
} from 'lucide-react';
import { useLiveShared } from '../lib/useLive';
import { useLang } from '../hooks/lang';
import { useSession } from '../hooks/useSession';
import { useBusiness } from '../hooks/business';
import { subInfo, usePlans } from '../hooks/subs';
import { isOpenJob, joinJobsGroup } from '../hooks/requests';
import { useEffect } from 'react';
import { REQUEST_TYPES, REQ_STATUS_LABEL, REQ_TONE } from '../hooks/constants';
import { Badge, Empty, Loading } from '../components/UI';

const ICONS = { Cog, Wrench, CalendarClock, Siren, ClipboardCheck, Car: CarIcon };
const typeRow = (type) => REQUEST_TYPES.find((r) => r.value === type) || REQUEST_TYPES[0];

export default function Requests() {
  const { t, date } = useLang();
  const { user, signIn } = useSession();
  const { businesses } = useBusiness();
  const { plans } = usePlans();
  const navigate = useNavigate();
  const [tab, setTab] = useState('mine');

  const q = useLiveShared('requests', { order: '-createdAt' });
  const rows = useMemo(() => (Array.isArray(q.data) ? q.data : []), [q.data]);

  useEffect(() => {
    if (tab === 'jobs' && user) joinJobsGroup();
  }, [tab, user && user.id]);

  const myBiz = useMemo(
    () => businesses.filter((b) => b.status === 'active' && subInfo(b, plans).publicOk),
    [businesses, plans]
  );
  const allBiz = businesses;
  const bizIds = myBiz.map((b) => b.id);

  if (!user) {
    return (
      <div className="mx-auto max-w-md px-4 py-16 text-center">
        <ClipboardList className="mx-auto mb-3 h-10 w-10 text-stone-300" />
        <p className="font-display text-lg font-bold text-stone-800">{t('myRequests')}</p>
        <button onClick={signIn} className="mt-4 rounded-xl bg-primary px-5 py-2.5 text-sm font-bold text-white">
          {t('signIn')}
        </button>
      </div>
    );
  }

  const mine = rows.filter((r) => r.customerId === user.id);
  const jobs = rows.filter((r) => {
    if (r.customerId === user.id) return false;
    const assignedToMe = r.providerOwnerId === user.id || bizIds.includes(r.providerId);
    if (assignedToMe) return true;
    // an expired or suspended provider gets no new jobs
    if (!myBiz.length) return false;
    if (!isOpenJob(r)) return false;
    if (r.type === 'part') {
      const invited = Array.isArray(r.invitedBusinessIds) ? r.invitedBusinessIds : [];
      return invited.some((id) => bizIds.includes(id));
    }
    if (r.type === 'roadside') return !r.providerId;
    return false;
  });

  const list = tab === 'mine' ? mine : jobs;

  const Card = ({ r }) => {
    const tr = typeRow(r.type);
    const Icon = ICONS[tr.icon] || ClipboardList;
    return (
      <Link
        to={`/requests/${r.id}`}
        className="flex items-start gap-3 rounded-2xl bg-white p-3.5 sand-shadow transition hover:bg-stone-50"
      >
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
          <Icon className="h-[18px] w-[18px]" strokeWidth={2} />
        </span>
        <span className="min-w-0 flex-1">
          <span className="flex items-center gap-2">
            <span className="truncate text-[13.5px] font-bold text-stone-900">{t(tr.label)}</span>
            <span className="shrink-0 font-mono text-[10.5px] font-bold text-stone-400">{r.number}</span>
          </span>
          <span className="mt-0.5 block truncate text-[12px] text-stone-500">
            {r.partName || r.description || [r.vehicle && r.vehicle.make, r.vehicle && r.vehicle.model].filter(Boolean).join(' ') || r.locationLabel || '—'}
          </span>
          <span className="mt-1 flex flex-wrap items-center gap-1.5">
            <Badge tone={REQ_TONE[r.status] || 'neutral'}>{t(REQ_STATUS_LABEL[r.status] || 'reqStNew')}</Badge>
            {r.quotes && r.quotes > 0 ? <Badge tone="outline">{r.quotes} {t('quotesTitle')}</Badge> : null}
            <span className="text-[10.5px] font-semibold text-stone-400">{date(r.createdAt)}</span>
          </span>
        </span>
        <ChevronRight className="mt-2 h-4 w-4 shrink-0 text-stone-300 rtl:rotate-180" />
      </Link>
    );
  };

  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-4 md:px-8 md:py-6">
      <div className="mb-3 flex items-start justify-between gap-3">
        <div>
          <h1 className="font-display text-xl font-extrabold text-stone-900 md:text-2xl">{t('requestsTitle')}</h1>
          <p className="text-[12px] text-stone-500">{t('requestNew')} · {t('incomingJobs')}</p>
        </div>
        <button
          onClick={() => navigate('/requests/new')}
          className="shrink-0 rounded-xl bg-secondary px-3.5 py-2.5 text-[12.5px] font-bold text-white"
        >
          {t('requestNew')}
        </button>
      </div>

      <div className="mb-3 flex gap-1.5 rounded-2xl bg-stone-100 p-1">
        {[
          { key: 'mine', label: `${t('tabMine')} (${mine.length})` },
          { key: 'jobs', label: `${t('tabJobs')} (${jobs.length})` },
        ].map((x) => (
          <button
            key={x.key}
            onClick={() => setTab(x.key)}
            className={`flex-1 rounded-xl py-2 text-[12.5px] font-bold transition ${
              tab === x.key ? 'bg-white text-stone-900 shadow-sm' : 'text-stone-500'
            }`}
          >
            {x.label}
          </button>
        ))}
      </div>

      {tab === 'jobs' ? (
        allBiz.length === 0 ? (
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-amber-50 px-4 py-3">
            <p className="text-[12.5px] font-semibold text-amber-900">{t('jobsNeedProfile')}</p>
            <Link to="/business/new" className="rounded-lg bg-amber-900 px-3 py-1.5 text-[11.5px] font-bold text-white">
              {t('addBusiness')}
            </Link>
          </div>
        ) : myBiz.length === 0 ? (
          <div className="mb-3 rounded-xl bg-amber-50 px-4 py-3 text-[12.5px] font-semibold text-amber-900">
            {t('subRequiredBlock')}
          </div>
        ) : null
      ) : null}

      {q.loading ? (
        <Loading label={t('loading')} />
      ) : list.length === 0 ? (
        <Empty
          icon={tab === 'mine' ? ClipboardList : Briefcase}
          title={tab === 'mine' ? t('noRequestsMine') : t('noJobs')}
          hint={tab === 'mine' ? undefined : t('noJobsHint')}
          action={
            tab === 'mine' ? (
              <Link to="/requests/new" className="rounded-xl bg-secondary px-4 py-2.5 text-[13px] font-bold text-white">
                {t('requestNew')}
              </Link>
            ) : null
          }
        />
      ) : (
        <div className="space-y-2">
          {list.map((r) => (
            <Card key={r.id} r={r} />
          ))}
        </div>
      )}
    </div>
  );
}
