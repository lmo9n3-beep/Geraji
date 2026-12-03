import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ClipboardList,
  CalendarClock,
  Cog,
  Star,
  Eye,
  EyeOff,
  CheckCircle2,
  Trash2,
  Flag,
} from 'lucide-react';
import { db } from '../lib/db';
import { useLiveShared } from '../lib/useLive';
import { useLang } from '../hooks/lang';
import { REQUEST_TYPES, REQ_STATUS_LABEL, REQ_TONE, typeLabel } from '../hooks/constants';
import { Badge, Empty, Loading, Flash, useFlash } from './UI';

const typeLabelOf = (value) => {
  const row = REQUEST_TYPES.find((r) => r.value === value);
  return row ? row.label : 'requestsTitle';
};

export function AdminRequests({ isOwner }) {
  const { t, date } = useLang();
  const [flash, showFlash] = useFlash();
  const [tab, setTab] = useState('all');

  const reqQ = useLiveShared('requests', { order: '-createdAt' });
  const reportsQ = useLiveShared('reports', { order: '-createdAt' });
  const rows = useMemo(() => (Array.isArray(reqQ.data) ? reqQ.data : []), [reqQ.data]);
  const reports = useMemo(() => (Array.isArray(reportsQ.data) ? reportsQ.data : []), [reportsQ.data]);

  const act = async (fn, msg) => {
    try {
      await fn();
      if (msg) showFlash(msg);
    } catch {
      showFlash(t('error'));
    }
  };

  const list = rows.filter((r) => {
    if (tab === 'all') return true;
    if (tab === 'bookings') return r.type === 'booking';
    if (tab === 'cancelled') return r.status === 'cancelled';
    return r.type === tab;
  });

  const tabs = [
    { key: 'all', label: t('allTypes') },
    ...REQUEST_TYPES.map((r) => ({ key: r.value, label: t(r.label) })),
    { key: 'cancelled', label: t('reqStCancelled') },
  ];

  return (
    <div>
      <p className="mb-3 rounded-xl bg-stone-100 px-3 py-2 text-[11.5px] font-semibold text-stone-600">
        {t('adminRequestsHint')}
      </p>

      <div className="mb-3 flex gap-1.5 overflow-x-auto">
        {tabs.map((x) => (
          <button
            key={x.key}
            onClick={() => setTab(x.key)}
            className={`shrink-0 rounded-lg px-2.5 py-1.5 text-[11.5px] font-bold ${
              tab === x.key ? 'bg-primary text-white' : 'bg-white text-stone-600'
            }`}
          >
            {x.label}
          </button>
        ))}
      </div>

      {reqQ.loading ? (
        <Loading label={t('loading')} />
      ) : list.length === 0 ? (
        <Empty icon={ClipboardList} title={t('noRequests')} />
      ) : (
        <div className="space-y-2">
          {list.map((r) => (
            <div key={r.id} className="flex flex-wrap items-center gap-3 rounded-2xl bg-white p-3 sand-shadow">
              <div className="min-w-0 flex-1">
                <Link to={`/requests/${r.id}`} className="block truncate text-[13.5px] font-bold text-stone-900">
                  {t(typeLabelOf(r.type))} · <span className="font-mono text-[11px] text-stone-400">{r.number}</span>
                </Link>
                <p className="truncate text-[11.5px] text-stone-500">
                  {r.customerName || '—'} {r.providerName ? `→ ${r.providerName}` : ''} · {date(r.createdAt)}
                </p>
              </div>
              {r.type === 'booking' && r.slotAt ? (
                <Badge tone="outline">
                  <CalendarClock className="h-3 w-3" />
                  {new Date(r.slotAt).toLocaleString()}
                </Badge>
              ) : null}
              <Badge tone={REQ_TONE[r.status] || 'neutral'}>{t(REQ_STATUS_LABEL[r.status] || 'reqStNew')}</Badge>
              {r.status !== 'cancelled' ? (
                <button
                  onClick={() =>
                    act(
                      () =>
                        db.updateShared('requests', r.id, {
                          status: 'cancelled',
                          cancelledBy: 'admin',
                          history: [
                            ...(Array.isArray(r.history) ? r.history : []),
                            { at: new Date().toISOString(), status: 'cancelled', by: 'admin', byName: t('adminTitle'), note: '' },
                          ],
                        }),
                      t('saved')
                    )
                  }
                  className="rounded-lg px-2 py-1.5 text-[11px] font-bold text-red-600 hover:bg-red-50"
                >
                  {t('cancelReq')}
                </button>
              ) : null}
            </div>
          ))}
        </div>
      )}

      {isOwner ? (
        <div className="mt-5">
          <p className="mb-2 flex items-center gap-1.5 font-display text-[13.5px] font-extrabold text-stone-900">
            <Flag className="h-4 w-4 text-secondary" />
            {t('disputesTitle')}
          </p>
          {reports.filter((x) => !x.handled).length === 0 ? (
            <p className="text-[12px] text-stone-500">{t('noReports')}</p>
          ) : (
            <div className="space-y-2">
              {reports
                .filter((x) => !x.handled)
                .map((rp) => (
                  <div key={rp.id} className="rounded-2xl bg-white p-3 sand-shadow">
                    <p className="text-[12.5px] font-bold text-stone-900">
                      {rp.partName || rp.businessName || rp.listingTitle || rp.kind}
                    </p>
                    <p className="text-[12px] text-stone-600">{rp.reason}</p>
                    <p className="mt-0.5 text-[10.5px] text-stone-400">{date(rp.createdAt)}</p>
                    <button
                      onClick={() => act(() => db.updateShared('reports', rp.id, { handled: true }), t('saved'))}
                      className="mt-1.5 inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1.5 text-[11px] font-bold text-white"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      {t('markHandled')}
                    </button>
                  </div>
                ))}
            </div>
          )}
        </div>
      ) : null}

      <Flash msg={flash} />
    </div>
  );
}

export function AdminQuality() {
  const { t, money, date } = useLang();
  const [flash, showFlash] = useFlash();
  const partsQ = useLiveShared('parts', { order: '-createdAt' });
  const revQ = useLiveShared('reviews', { order: '-createdAt' });
  const parts = useMemo(() => (Array.isArray(partsQ.data) ? partsQ.data : []), [partsQ.data]);
  const reviews = useMemo(() => (Array.isArray(revQ.data) ? revQ.data : []), [revQ.data]);

  const act = async (fn, msg) => {
    try {
      await fn();
      if (msg) showFlash(msg);
    } catch {
      showFlash(t('error'));
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <p className="mb-2 flex items-center gap-1.5 font-display text-[13.5px] font-extrabold text-stone-900">
          <Cog className="h-4 w-4 text-primary" />
          {t('partsModeration')}
        </p>
        {partsQ.loading ? (
          <Loading label={t('loading')} />
        ) : parts.length === 0 ? (
          <Empty icon={Cog} title={t('partsEmpty')} />
        ) : (
          <div className="space-y-2">
            {parts.map((p) => (
              <div key={p.id} className="flex flex-wrap items-center gap-2 rounded-2xl bg-white p-3 sand-shadow">
                <div className="min-w-0 flex-1">
                  <Link to={`/part/${p.id}`} className="block truncate text-[13px] font-bold text-stone-900">
                    {p.name}
                  </Link>
                  <p className="truncate text-[11px] text-stone-500">
                    {money(p.price)} · {p.sellerName || '—'} · {date(p.createdAt)}
                  </p>
                </div>
                <Badge tone={p.status === 'hidden' ? 'neutral' : 'green'}>
                  {t(p.status === 'hidden' ? 'statusHidden' : 'statusActive')}
                </Badge>
                <button
                  onClick={() =>
                    act(
                      () => db.updateShared('parts', p.id, { status: p.status === 'hidden' ? 'active' : 'hidden' }),
                      t('saved')
                    )
                  }
                  className="rounded-lg px-2 py-1.5 text-[11px] font-bold text-stone-600 hover:bg-stone-100"
                >
                  {p.status === 'hidden' ? t('unhideReview') : t('hideReview')}
                </button>
                <button
                  onClick={() =>
                    act(async () => {
                      await db.updateShared('parts', p.id, { status: 'sold' });
                    }, t('saved'))
                  }
                  className="rounded-lg px-2 py-1.5 text-[11px] font-bold text-red-600 hover:bg-red-50"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      <div>
        <p className="mb-2 flex items-center gap-1.5 font-display text-[13.5px] font-extrabold text-stone-900">
          <Star className="h-4 w-4 text-amber-500" />
          {t('reviewModeration')}
        </p>
        {revQ.loading ? (
          <Loading label={t('loading')} />
        ) : reviews.length === 0 ? (
          <Empty icon={Star} title={t('noReviews')} />
        ) : (
          <div className="space-y-2">
            {reviews.map((r) => (
              <div key={r.id} className="rounded-2xl bg-white p-3 sand-shadow">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="min-w-0 flex-1 truncate text-[13px] font-bold text-stone-900">
                    {r.customerName || '—'}
                  </p>
                  <Badge tone="amber">
                    <Star className="h-3 w-3" />
                    {r.stars && r.stars.overall}
                  </Badge>
                  <Badge tone={r.hidden ? 'neutral' : 'green'}>
                    {t(r.hidden ? 'reviewHidden' : 'statusActive')}
                  </Badge>
                </div>
                {r.text ? <p className="mt-1 text-[12px] text-stone-700">{r.text}</p> : null}
                <div className="mt-1.5 flex items-center gap-2">
                  <Link to={`/providers/${r.businessId}`} className="inline-flex items-center gap-1 text-[11px] font-bold text-stone-500">
                    <Eye className="h-3 w-3" />
                    {t('viewProfile')}
                  </Link>
                  <button
                    onClick={() => act(() => db.updateShared('reviews', r.id, { hidden: !r.hidden }), t('saved'))}
                    className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-bold text-stone-600 hover:bg-stone-100"
                  >
                    {r.hidden ? <EyeOff className="h-3 w-3" /> : <EyeOff className="h-3 w-3" />}
                    {r.hidden ? t('unhideReview') : t('hideReview')}
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <Flash msg={flash} />
    </div>
  );
}
