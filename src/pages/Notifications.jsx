import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Bell,
  Clock,
  MessageCircle,
  Car,
  RefreshCw,
  Hourglass,
  AlertTriangle,
  CreditCard,
  CheckCircle2,
  XCircle,
  ClipboardList,
  Wallet,
} from 'lucide-react';
import { messaging } from '../lib/messaging';
import { db } from '../lib/db';
import { useLiveShared } from '../lib/useLive';
import { useLang } from '../hooks/lang';
import { useSession } from '../hooks/useSession';
import { daysLeft, EXPIRY_WARN_DAYS, REQ_STATUS_LABEL } from '../hooks/constants';
import { subInfo, usePlans, TRIAL_WARN_DAYS } from '../hooks/subs';
import { Empty, Loading } from '../components/UI';
import { carTitle } from '../components/ListingCard';

export default function Notifications() {
  const { t, date } = useLang();
  const { user, signIn, profile } = useSession();
  const { plans } = usePlans();
  const { data, loading } = useLiveShared('listings', {
    filters: user ? { sellerId: user.id } : { sellerId: '__none__' },
    order: '-createdAt',
  });
  const [channels, setChannels] = useState([]);
  const [msgLoading, setMsgLoading] = useState(true);
  const [prefs, setPrefs] = useState({ requests: true, offers: true, reminders: true });

  useEffect(() => {
    let alive = true;
    if (!user) {
      setMsgLoading(false);
      return;
    }
    messaging
      .getChannels()
      .then((chs) => {
        if (alive) {
          setChannels(Array.isArray(chs) ? chs.filter((c) => c.lastMessage) : []);
          setMsgLoading(false);
        }
      })
      .catch(() => alive && setMsgLoading(false));
    return () => {
      alive = false;
    };
  }, [user && user.id]);

  useEffect(() => {
    if (profile && profile.notifPrefs) setPrefs((p) => ({ ...p, ...profile.notifPrefs }));
  }, [profile && profile.id]);

  const savePref = async (key, value) => {
    const next = { ...prefs, [key]: value };
    setPrefs(next);
    try {
      if (user) await db.updateShared('profiles', user.id, { notifPrefs: next });
    } catch {
      /* the switch still moves; the saved value retries next time */
    }
  };

  const bizQ = useLiveShared('businesses', {
    filters: { ownerId: user ? user.id : '__none__' },
    order: '-createdAt',
  });
  const reqQ = useLiveShared('requests', {
    filters: { customerId: user ? user.id : '__none__' },
    order: '-updatedAt',
  });
  const quoteQ = useLiveShared('quotes', { order: '-createdAt' });

  const payQ = useLiveShared('payments', {
    filters: { ownerId: user ? user.id : '__none__' },
    order: '-createdAt',
  });

  if (!user) {
    return (
      <div className="mx-auto max-w-md px-4 py-16 text-center">
        <Bell className="mx-auto mb-3 h-10 w-10 text-stone-300" />
        <p className="font-display text-lg font-bold text-stone-800">{t('signInPrompt')}</p>
        <button onClick={signIn} className="mt-4 rounded-xl bg-primary px-5 py-2.5 text-sm font-bold text-white">
          {t('signIn')}
        </button>
      </div>
    );
  }

  const listings = Array.isArray(data) ? data : [];
  const notices = listings
    .map((l) => {
      const d = daysLeft(l.expiresAt);
      if (d === null) return null;
      if (d > EXPIRY_WARN_DAYS) return null;
      return { listing: l, days: d };
    })
    .filter(Boolean);

  const myBiz = Array.isArray(bizQ.data) ? bizQ.data : [];
  const myPays = Array.isArray(payQ.data) ? payQ.data : [];

  const subNotices = [];
  myBiz.forEach((b) => {
    if (b.status === 'pending' || b.status === 'suspended') return;
    const s = subInfo(b, plans);
    if (s.status === 'trial' && s.daysLeft != null && s.daysLeft <= TRIAL_WARN_DAYS) {
      subNotices.push({
        key: `${b.id}-trial`,
        to: `/business/${b.id}/subscription`,
        icon: Hourglass,
        tone: 'amber',
        title: t('notifTrialEnd'),
        body: t('notifTrialEndBody', { name: b.name || '', n: s.daysLeft }),
        at: s.endsAt ? new Date(s.endsAt).toISOString() : b.createdAt,
      });
    } else if (s.blocked) {
      subNotices.push({
        key: `${b.id}-expired`,
        to: `/business/${b.id}/subscription`,
        icon: AlertTriangle,
        tone: 'red',
        title: t('notifSubExpired'),
        body: t('notifSubExpiredBody', { name: b.name || '' }),
        at: s.endsAt ? new Date(s.endsAt).toISOString() : b.createdAt,
      });
    }
  });

  const payNotices = myPays
    .filter((p) => p.status === 'approved' || p.status === 'rejected')
    .slice(0, 5)
    .map((p) => ({
      key: `pay-${p.id}`,
      to: `/business/${p.businessId}/subscription`,
      icon: p.status === 'approved' ? CheckCircle2 : XCircle,
      tone: p.status === 'approved' ? 'green' : 'red',
      title: t(p.status === 'approved' ? 'notifPayApproved' : 'notifPayRejected'),
      body:
        p.status === 'approved'
          ? t('notifPayApprovedBody', { name: p.businessName || '' })
          : t('notifPayRejectedBody'),
      at: p.decidedAt || p.createdAt,
    }));

  const myReqs = Array.isArray(reqQ.data) ? reqQ.data : [];
  const myQuotes = Array.isArray(quoteQ.data) ? quoteQ.data : [];
  const reqNotices = myReqs
    .slice(0, 6)
    .map((r) => ({
      key: `req-${r.id}-${r.status}`,
      to: `/requests/${r.id}`,
      icon: ClipboardList,
      tone: r.status === 'completed' ? 'green' : r.status === 'cancelled' ? 'red' : 'amber',
      title: t('notifRequestStatus'),
      body: t('notifRequestStatusBody', {
        n: r.number || '',
        status: t(REQ_STATUS_LABEL[r.status] || 'reqStNew'),
      }),
      at: r.updatedAt || r.createdAt,
    }))
    .filter((n) => n.at);

  const quoteCount = myReqs.reduce(
    (acc, r) => acc + myQuotes.filter((q) => q.requestId === r.id).length,
    0
  );
  if (quoteCount) {
    reqNotices.unshift({
      key: 'quotes-summary',
      to: '/requests',
      icon: Wallet,
      tone: 'green',
      title: t('notifNewQuote'),
      body: t('notifNewQuoteBody', { n: quoteCount, num: '' }),
      at: new Date().toISOString(),
    });
  }

  const extras = [...reqNotices, ...subNotices, ...payNotices];
  const toneCls = { amber: 'bg-amber-100 text-amber-700', red: 'bg-red-100 text-red-600', green: 'bg-emerald-100 text-emerald-700' };

  const busy = loading || msgLoading;

  return (
    <div className="mx-auto w-full max-w-2xl px-4 py-5 md:px-8">
      <h1 className="mb-4 font-display text-xl font-extrabold text-stone-900 md:text-2xl">{t('notificationsTitle')}</h1>

      {busy ? (
        <Loading label={t('loading')} />
      ) : notices.length === 0 && channels.length === 0 && extras.length === 0 ? (
        <Empty icon={Bell} title={t('noNotifications')} hint={t('notifNewMsg')} />
      ) : (
        <div className="space-y-2">
          {extras.map((n) => (
            <Link
              key={n.key}
              to={n.to}
              className="flex items-start gap-3 rounded-2xl bg-white p-3.5 sand-shadow transition hover:bg-stone-50"
            >
              <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${toneCls[n.tone] || 'bg-stone-100 text-stone-600'}`}>
                <n.icon className="h-[18px] w-[18px]" strokeWidth={2} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-[13.5px] font-bold text-stone-900">{n.title}</span>
                <span className="block text-[12px] leading-snug text-stone-500">{n.body}</span>
              </span>
              <span className="shrink-0 text-[10.5px] font-semibold text-stone-400">{date(n.at)}</span>
            </Link>
          ))}

          {channels.length ? (
            <Link
              to="/messages"
              className="flex items-start gap-3 rounded-2xl bg-white p-3.5 sand-shadow transition hover:bg-stone-50"
            >
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                <MessageCircle className="h-[18px] w-[18px]" strokeWidth={2} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-[13.5px] font-bold text-stone-900">{t('notifNewMsg')}</span>
                <span className="block text-[12px] text-stone-500">
                  {t('notifNewMsgBody', { n: channels.length })}
                </span>
              </span>
              <span className="shrink-0 text-[10.5px] font-semibold text-stone-400">
                {channels[0].lastMessage ? date(channels[0].lastMessage.createdAt) : ''}
              </span>
            </Link>
          ) : null}

          {notices.map(({ listing, days }) => (
            <Link
              key={listing.id}
              to="/account/listings"
              className="flex items-start gap-3 rounded-2xl bg-white p-3.5 sand-shadow transition hover:bg-stone-50"
            >
              <span
                className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                  days > 0 ? 'bg-amber-100 text-amber-700' : 'bg-red-100 text-red-600'
                }`}
              >
                {days > 0 ? <Clock className="h-[18px] w-[18px]" strokeWidth={2} /> : <RefreshCw className="h-[18px] w-[18px]" strokeWidth={2} />}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-[13.5px] font-bold text-stone-900">
                  {days > 0 ? t('notifExpiry') : t('expired')}
                </span>
                <span className="block text-[12px] leading-snug text-stone-500">
                  {days > 0
                    ? t('notifExpiryBody', { car: carTitle(listing), n: days })
                    : t('notifExpiredBody', { car: carTitle(listing) })}
                </span>
              </span>
              <Car className="h-4 w-4 shrink-0 text-stone-300" />
            </Link>
          ))}
        </div>
      )}

      <div className="mt-5 rounded-2xl bg-white p-4 sand-shadow">
        <p className="font-display text-[13.5px] font-extrabold text-stone-900">{t('prefsTitle')}</p>
        <p className="mb-3 text-[11px] leading-snug text-stone-400">{t('prefsHint')}</p>
        {[
          { key: 'requests', label: 'prefRequests' },
          { key: 'offers', label: 'prefOffers' },
          { key: 'reminders', label: 'prefReminders' },
        ].map((p) => (
          <div key={p.key} className="flex items-center justify-between border-t border-stone-100 py-2.5 first:border-0">
            <span className="text-[12.5px] font-semibold text-stone-700">{t(p.label)}</span>
            <button
              onClick={() => savePref(p.key, !prefs[p.key])}
              className={`relative h-6 w-11 rounded-full transition ${prefs[p.key] ? 'bg-primary' : 'bg-stone-300'}`}
              aria-label={t(p.label)}
            >
              <span
                className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all ${
                  prefs[p.key] ? 'start-[1.4rem]' : 'start-0.5'
                }`}
              />
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
