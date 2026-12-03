import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ShieldCheck,
  Users,
  Car,
  Flag,
  BarChart3,
  Tags,
  Trash2,
  Eye,
  EyeOff,
  Ban,
  CheckCircle2,
  Plus,
  LogIn,
  Store,
  Building2,
  Upload,
  UserPlus,
  Wrench,
  XCircle,
  Lock,
  CreditCard,
  Wallet,
  Settings2,
  ClipboardList,
  Star,
} from 'lucide-react';
import { db } from '../lib/db';
import { useLiveShared } from '../lib/useLive';
import { useLang } from '../hooks/lang';
import { useSession } from '../hooks/useSession';
import {
  STATUS_LABELS,
  BUSINESS_STATUS,
  VERIF_STATUS,
  VERIFICATION_KINDS,
  STAFF_PERMS,
  STAFF_ROLES,
  typeLabel,
  wilayaLabel,
  STAFF_GROUP,
} from '../hooks/constants';
import { carTitle } from '../components/ListingCard';
import AdminSubs from '../components/AdminSubs';
import AdminPayments from '../components/AdminPayments';
import AdminPlans from '../components/AdminPlans';
import { AdminRequests, AdminQuality } from '../components/AdminRequests';
import { activateBusiness, usePlans } from '../hooks/subs';
import { Loading, Empty, Modal, Flash, useFlash, inputCls, labelCls, Badge, SmartImg } from '../components/UI';

const OWNER_ONLY = ['users', 'reports', 'verification', 'staff'];

export default function Admin() {
  const { t, money, date, lang } = useLang();
  const { user, isOwner, signIn } = useSession();
  const [tab, setTab] = useState('stats');
  const [flash, showFlash] = useFlash();
  const [confirmDel, setConfirmDel] = useState(null);
  const [newMake, setNewMake] = useState('');
  const [modelDraft, setModelDraft] = useState({});
  const [rejectFor, setRejectFor] = useState(null);
  const [rejectNote, setRejectNote] = useState('');
  const [catDraft, setCatDraft] = useState({ nameAr: '', nameFr: '', groups: [] });
  const [editCat, setEditCat] = useState(null);
  const [staffDraft, setStaffDraft] = useState({ userId: '', role: 'moderator', perms: [] });

  const staffQ = useLiveShared('staff', { order: '-createdAt' });
  const staffRows = useMemo(() => (Array.isArray(staffQ.data) ? staffQ.data : []), [staffQ.data]);
  const myStaff = useMemo(
    () => (user ? staffRows.find((s) => s.userId === user.id && s.active !== false) : null),
    [staffRows, user]
  );

  const perms = isOwner ? null : myStaff ? Array.isArray(myStaff.perms) ? myStaff.perms : [] : [];
  const allowed = isOwner || !!myStaff;
  const can = (key) => {
    if (isOwner) return true;
    if (OWNER_ONLY.includes(key)) return false;
    return Array.isArray(perms) && perms.includes(key);
  };

  const profilesQ = useLiveShared('profiles', { order: '-createdAt' });
  const listingsQ = useLiveShared('listings', { order: '-createdAt' });
  const reportsQ = useLiveShared('reports', { order: '-createdAt' });
  const makesQ = useLiveShared('makes', { order: 'name' });
  const bizQ = useLiveShared('businesses', { order: '-createdAt' });
  const svcQ = useLiveShared('services', { order: '-createdAt' });
  const catsQ = useLiveShared('service_categories', { order: 'order' });
  const verifQ = useLiveShared('verifications', { order: '-createdAt' });
  const { plans } = usePlans();

  const profiles = Array.isArray(profilesQ.data) ? profilesQ.data : [];
  const listings = Array.isArray(listingsQ.data) ? listingsQ.data : [];
  const reports = Array.isArray(reportsQ.data) ? reportsQ.data : [];
  const makes = Array.isArray(makesQ.data) ? makesQ.data : [];
  const businesses = Array.isArray(bizQ.data) ? bizQ.data : [];
  const services = Array.isArray(svcQ.data) ? svcQ.data : [];
  const cats = Array.isArray(catsQ.data) ? catsQ.data : [];
  const verifs = Array.isArray(verifQ.data) ? verifQ.data : [];

  const stats = useMemo(() => {
    const active = listings.filter((l) => l.status === 'active').length;
    const openReports = reports.filter((r) => !r.handled).length;
    const pendingBiz = businesses.filter((b) => b.status === 'pending').length;
    const activeBiz = businesses.filter((b) => b.status === 'active').length;
    const openVerifs = verifs.filter((v) => v.status === 'pending').length;
    return { active, openReports, pendingBiz, activeBiz, openVerifs };
  }, [listings, reports, businesses, verifs]);

  if (!allowed) {
    return (
      <div className="mx-auto max-w-md px-4 py-16 text-center">
        <ShieldCheck className="mx-auto mb-3 h-10 w-10 text-stone-300" />
        <p className="font-display text-lg font-bold text-stone-800">{t('adminRestricted')}</p>
        <p className="mt-1 text-[12.5px] text-stone-500">{t('adminOnly')}</p>
        {!user ? (
          <button
            onClick={signIn}
            className="mt-4 inline-flex items-center gap-2 rounded-xl bg-primary px-5 py-2.5 text-sm font-bold text-white"
          >
            <LogIn className="h-4 w-4" />
            {t('signIn')}
          </button>
        ) : null}
      </div>
    );
  }

  const act = async (fn, msg) => {
    try {
      await fn();
      if (msg) showFlash(msg);
    } catch {
      showFlash(t('error'));
    }
  };

  const setUserStatus = (p, status) => act(() => db.updateShared('profiles', p.id, { status }), t('saved'));

  const addMake = () => {
    const name = newMake.trim();
    if (!name) return;
    const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    act(async () => {
      await db.insertShared('makes', { name, models: [] }, slug || undefined, { visibleTo: 'public' });
      setNewMake('');
    });
  };

  const addModel = (make) => {
    const name = (modelDraft[make.id] || '').trim();
    if (!name) return;
    const models = Array.isArray(make.models) ? make.models : [];
    if (models.includes(name)) return;
    act(async () => {
      await db.updateShared('makes', make.id, { models: [...models, name] });
      setModelDraft((d) => ({ ...d, [make.id]: '' }));
    });
  };

  const removeModel = (make, model) => {
    const models = (Array.isArray(make.models) ? make.models : []).filter((m) => m !== model);
    act(() => db.updateShared('makes', make.id, { models }));
  };

  const setBusinessStatus = (biz, status) =>
    act(async () => {
      if (status === 'active') {
        const res = await activateBusiness(biz, plans);
        if (res.trialGranted) return showFlash(t('trialGrantedMsg'));
        if (res.reason === 'duplicate') return showFlash(t('trialBlockedMsg'));
        if (res.reason === 'trial-used') return showFlash(t('trialAlreadyUsed'));
        return showFlash(t('providerActivated'));
      }
      await db.updateShared('businesses', biz.id, { status: 'suspended' });
      showFlash(t('providerSuspendedMsg'));
    });

  const decideVerif = (row, status, note) =>
    act(async () => {
      await db.updateShared('verifications', row.id, {
        status,
        note: note || '',
        decidedAt: new Date().toISOString(),
      });
      if (status === 'approved') {
        const biz = businesses.find((b) => b.id === row.businessId);
        if (biz && row.kind !== 'approved') {
          const badges = { ...(biz.badges || {}) };
          badges[row.kind] = true;
          await db.updateShared('businesses', biz.id, { badges });
        }
      }
    }, t('saved'));

  const addCategory = () => {
    const ar = catDraft.nameAr.trim();
    const fr = catDraft.nameFr.trim();
    if (!fr || !catDraft.groups.length) return showFlash(t('fillRequired'));
    const key = fr.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');
    if (cats.some((c) => c.key === key)) return showFlash(t('catDuplicate'));
    act(async () => {
      await db.insertShared(
        'service_categories',
        { key, nameAr: ar || fr, nameFr: fr, groups: catDraft.groups, order: cats.length + 1 },
        key,
        { visibleTo: 'public' }
      );
      setCatDraft({ nameAr: '', nameFr: '', groups: [] });
    }, t('catSaved'));
  };

  const saveCategory = (cat) =>
    act(async () => {
      await db.updateShared('service_categories', cat.id, {
        nameAr: cat.nameAr,
        nameFr: cat.nameFr,
        groups: cat.groups,
      });
      setEditCat(null);
    }, t('catSaved'));

  const personOptions = profiles.filter((p) => p.userId && p.userId !== (user && user.id));

  const addStaff = () => {
    if (!staffDraft.userId) return showFlash(t('pickPerson'));
    if (staffRows.some((s) => s.userId === staffDraft.userId)) return showFlash(t('staffExists'));
    const person = profiles.find((p) => p.userId === staffDraft.userId);
    const role = STAFF_ROLES.find((r) => r.key === staffDraft.role) || STAFF_ROLES[0];
    act(async () => {
      await db.insertShared(
        'staff',
        {
          userId: staffDraft.userId,
          email: person ? person.email || '' : '',
          displayName: person ? person.displayName || '' : '',
          role: role.key,
          perms: staffDraft.perms.length ? staffDraft.perms : role.perms,
          active: true,
        },
        staffDraft.userId,
        { groupId: STAFF_GROUP, visibleTo: `user:${staffDraft.userId}` }
      );
      setStaffDraft({ userId: '', role: 'moderator', perms: [] });
    }, t('staffAdded'));
  };

  const EDITABLE_TABS = [
    { key: 'stats', label: 'tabStats', icon: BarChart3 },
    { key: 'users', label: 'tabUsers', icon: Users },
    { key: 'listings', label: 'tabListings', icon: Car },
    { key: 'providers', label: 'tabProviders', icon: Building2 },
    { key: 'subs', label: 'tabSubs', icon: CreditCard },
    { key: 'payments', label: 'tabPayments', icon: Wallet },
    { key: 'plans', label: 'tabPlans', icon: Settings2 },
    { key: 'requests', label: 'tabRequests', icon: ClipboardList },
    { key: 'quality', label: 'tabQuality', icon: Star },
    { key: 'verification', label: 'tabVerification', icon: ShieldCheck },
    { key: 'reports', label: 'tabReports', icon: Flag },
    { key: 'categories', label: 'tabServiceCats', icon: Wrench },
    { key: 'catalog', label: 'tabCatalog', icon: Tags },
    { key: 'staff', label: 'tabStaff', icon: UserPlus },
  ];

  const TABS = EDITABLE_TABS.filter((x) => can(x.key));

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-5 md:px-8">
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <ShieldCheck className="h-5 w-5 text-primary" />
        <h1 className="font-display text-xl font-extrabold text-stone-900 md:text-2xl">{t('adminTitle')}</h1>
        {!isOwner && myStaff ? (
          <Badge tone="primary">{t(`role_${myStaff.role}`)}</Badge>
        ) : null}
      </div>

      <div className="md:grid md:grid-cols-[210px_1fr] md:gap-6">
        <div className="mb-4 flex gap-1.5 overflow-x-auto md:mb-0 md:flex-col md:overflow-visible">
          {TABS.map((x) => (
            <button
              key={x.key}
              onClick={() => setTab(x.key)}
              className={`flex shrink-0 items-center gap-2 rounded-xl px-3 py-2.5 text-[12.5px] font-bold transition ${
                tab === x.key ? 'bg-primary text-white shadow-sm' : 'bg-white text-stone-600 hover:bg-stone-50'
              }`}
            >
              <x.icon className="h-4 w-4" strokeWidth={2.1} />
              {t(x.label)}
              {x.key === 'verification' && stats.openVerifs ? (
                <span className="ms-auto rounded-full bg-secondary px-1.5 text-[10px] text-white">
                  {stats.openVerifs}
                </span>
              ) : null}
            </button>
          ))}
        </div>

        <div className="min-w-0">
          {/* ── stats ── */}
          {tab === 'stats' ? (
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              <Stat label={t('totalUsers')} value={profiles.length} loading={profilesQ.loading} />
              <Stat label={t('totalListings')} value={listings.length} loading={listingsQ.loading} />
              <Stat label={t('activeListings')} value={stats.active} loading={listingsQ.loading} />
              <Stat label={t('totalReports')} value={reports.length} loading={reportsQ.loading} />
              <Stat label={t('tabProviders')} value={businesses.length} loading={bizQ.loading} />
              <Stat label={t('pendingProviders')} value={stats.pendingBiz} loading={bizQ.loading} />
              <Stat label={t('statServices')} value={services.length} loading={svcQ.loading} />
              <Stat label={t('tabVerification')} value={stats.openVerifs} loading={verifQ.loading} />
            </div>
          ) : null}

          {/* ── users (owner) ── */}
          {tab === 'users' ? (
            profilesQ.loading ? (
              <Loading label={t('loading')} />
            ) : profiles.length === 0 ? (
              <Empty icon={Users} title={t('noUsers')} />
            ) : (
              <div className="space-y-2">
                {profiles.map((p) => {
                  const n = listings.filter((l) => l.sellerId === p.userId).length;
                  const nb = businesses.filter((b) => b.ownerId === p.userId).length;
                  return (
                    <div key={p.id} className="flex flex-wrap items-center gap-3 rounded-2xl bg-white p-3 sand-shadow">
                      <span className="flex h-9 w-9 items-center justify-center rounded-full bg-primary/10 font-display text-sm font-extrabold text-primary">
                        {(p.displayName || p.email || '?').charAt(0).toUpperCase()}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[13.5px] font-bold text-stone-900">{p.displayName || '—'}</p>
                        <p className="truncate text-[11.5px] text-stone-500">
                          {p.email || ''} {p.phone ? `· ${p.phone}` : ''} · {n} {t('tabListings')}
                          {nb ? ` · ${nb} ${t('tabProviders')}` : ''}
                        </p>
                      </div>
                      <Badge tone={p.status === 'banned' ? 'red' : p.status === 'suspended' ? 'amber' : 'green'}>
                        {p.status === 'banned' ? t('stBanned') : p.status === 'suspended' ? t('stSuspended') : t('stActive')}
                      </Badge>
                      <div className="flex gap-1.5">
                        {p.status === 'active' ? (
                          <MiniBtn icon={Ban} onClick={() => setUserStatus(p, 'suspended')}>
                            {t('suspend')}
                          </MiniBtn>
                        ) : (
                          <MiniBtn icon={CheckCircle2} onClick={() => setUserStatus(p, 'active')}>
                            {t('activate')}
                          </MiniBtn>
                        )}
                        {p.status !== 'banned' ? (
                          <MiniBtn icon={Ban} danger onClick={() => setUserStatus(p, 'banned')}>
                            {t('ban')}
                          </MiniBtn>
                        ) : null}
                      </div>
                    </div>
                  );
                })}
              </div>
            )
          ) : null}

          {/* ── listings ── */}
          {tab === 'listings' ? (
            listingsQ.loading ? (
              <Loading label={t('loading')} />
            ) : listings.length === 0 ? (
              <Empty icon={Car} title={t('noAds')} />
            ) : (
              <div className="space-y-2">
                {listings.map((l) => (
                  <div key={l.id} className="flex flex-wrap items-center gap-3 rounded-2xl bg-white p-3 sand-shadow">
                    <div className="min-w-0 flex-1">
                      <Link to={`/listing/${l.id}`} className="block truncate text-[13.5px] font-bold text-stone-900">
                        {carTitle(l)}
                      </Link>
                      <p className="truncate text-[11.5px] text-stone-500">
                        {money(l.price)} · {l.businessName || l.sellerName || '—'} · {date(l.createdAt)}
                      </p>
                    </div>
                    <Badge
                      tone={
                        l.status === 'active'
                          ? 'green'
                          : l.status === 'sold'
                          ? 'red'
                          : l.status === 'hidden'
                          ? 'neutral'
                          : 'amber'
                      }
                    >
                      {t(STATUS_LABELS[l.status] || 'statusActive')}
                    </Badge>
                    <div className="flex gap-1.5">
                      {l.status !== 'active' ? (
                        <MiniBtn
                          icon={CheckCircle2}
                          onClick={() => act(() => db.updateShared('listings', l.id, { status: 'active' }), t('saved'))}
                        >
                          {t('approve')}
                        </MiniBtn>
                      ) : (
                        <MiniBtn
                          icon={EyeOff}
                          onClick={() => act(() => db.updateShared('listings', l.id, { status: 'hidden' }), t('saved'))}
                        >
                          {t('hideL')}
                        </MiniBtn>
                      )}
                      <MiniBtn icon={Eye} onClick={() => window.open(`#/listing/${l.id}`, '_self')}>
                        {t('details')}
                      </MiniBtn>
                      <MiniBtn icon={Trash2} danger onClick={() => setConfirmDel({ type: 'listing', row: l })}>
                        {t('deleteListing')}
                      </MiniBtn>
                    </div>
                  </div>
                ))}
              </div>
            )
          ) : null}

          {/* ── providers ── */}
          {tab === 'providers' ? (
            bizQ.loading ? (
              <Loading label={t('loading')} />
            ) : businesses.length === 0 ? (
              <Empty icon={Building2} title={t('noProvidersAdmin')} />
            ) : (
              <div className="space-y-2">
                {businesses.map((b) => (
                  <div key={b.id} className="flex flex-wrap items-center gap-3 rounded-2xl bg-white p-3 sand-shadow">
                    <SmartImg
                      src={b.logo}
                      alt=""
                      icon={Building2}
                      className="h-10 w-10 shrink-0 rounded-xl"
                    />
                    <div className="min-w-0 flex-1">
                      <Link to={`/providers/${b.id}`} className="block truncate text-[13.5px] font-bold text-stone-900">
                        {b.name}
                      </Link>
                      <p className="truncate text-[11.5px] text-stone-500">
                        {t(typeLabel(b.type))} · {(Array.isArray(b.coverageWilayas) ? b.coverageWilayas : []).slice(0, 2).map((w) => t(wilayaLabel(w))).join(' · ')}
                      </p>
                    </div>
                    <Badge tone={b.status === 'active' ? 'green' : b.status === 'suspended' ? 'red' : 'amber'}>
                      {t(BUSINESS_STATUS[b.status] || 'pendingReview')}
                    </Badge>
                    <div className="flex gap-1.5">
                      {b.status !== 'active' ? (
                        <MiniBtn icon={CheckCircle2} onClick={() => setBusinessStatus(b, 'active')}>
                          {t('approveProvider')}
                        </MiniBtn>
                      ) : null}
                      {b.status !== 'suspended' ? (
                        <MiniBtn icon={Ban} danger onClick={() => setBusinessStatus(b, 'suspended')}>
                          {t('suspendProvider')}
                        </MiniBtn>
                      ) : null}
                      <MiniBtn icon={Eye} onClick={() => window.open(`#/providers/${b.id}`, '_self')}>
                        {t('details')}
                      </MiniBtn>
                      <MiniBtn icon={Trash2} danger onClick={() => setConfirmDel({ type: 'business', row: b })}>
                        {t('deleteListing')}
                      </MiniBtn>
                    </div>
                  </div>
                ))}
              </div>
            )
          ) : null}

          {/* ── subscriptions ── */}
          {tab === 'subs' ? <AdminSubs /> : null}

          {/* ── payments ── */}
          {tab === 'payments' ? <AdminPayments /> : null}

          {/* ── plans & payment info ── */}
          {tab === 'plans' ? <AdminPlans /> : null}

          {/* ── requests / bookings ── */}
          {tab === 'requests' ? <AdminRequests isOwner={isOwner} /> : null}

          {/* ── parts & reviews ── */}
          {tab === 'quality' ? <AdminQuality /> : null}

          {/* ── verification (owner) ── */}
          {tab === 'verification' ? (
            <div>
              <p className="mb-3 flex items-center gap-1.5 rounded-xl bg-stone-100 px-3 py-2 text-[11.5px] font-semibold text-stone-600">
                <Lock className="h-3.5 w-3.5" />
                {t('privacyNote')}
              </p>
              {verifQ.loading ? (
                <Loading label={t('loading')} />
              ) : verifs.length === 0 ? (
                <Empty icon={ShieldCheck} title={t('noRequests')} />
              ) : (
                <div className="space-y-2">
                  {verifs.map((v) => {
                    const k = VERIFICATION_KINDS.find((x) => x.key === v.kind);
                    return (
                      <div key={v.id} className="rounded-2xl bg-white p-3.5 sand-shadow">
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div className="min-w-0">
                            <p className="truncate text-[13.5px] font-bold text-stone-900">{v.businessName}</p>
                            <p className="text-[11.5px] font-semibold text-primary">{t(k ? k.label : 'verificationTitle')}</p>
                            {v.note ? (
                              <p className="mt-1 text-[11.5px] text-stone-500">{t('notePh')} {v.note}</p>
                            ) : null}
                            <p className="mt-0.5 text-[10.5px] font-semibold text-stone-400">{date(v.submittedAt || v.createdAt)}</p>
                          </div>
                          <Badge
                            tone={
                              v.status === 'approved' ? 'green' : v.status === 'rejected' ? 'red' : 'amber'
                            }
                          >
                            {t(VERIF_STATUS[v.status] || 'verifPendingRow')}
                          </Badge>
                        </div>
                        <div className="mt-2.5 flex flex-wrap gap-1.5">
                          {v.docUrl ? (
                            <a
                              href={v.docUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1 rounded-lg bg-stone-100 px-2 py-1.5 text-[11px] font-bold text-stone-700"
                            >
                              <Upload className="h-3.5 w-3.5" />
                              {t('viewDoc')}
                            </a>
                          ) : null}
                          {v.status === 'pending' ? (
                            <>
                              <MiniBtn icon={CheckCircle2} onClick={() => decideVerif(v, 'approved', '')}>
                                {t('approveVerif')}
                              </MiniBtn>
                              <MiniBtn
                                icon={XCircle}
                                danger
                                onClick={() => {
                                  setRejectFor(v);
                                  setRejectNote('');
                                }}
                              >
                                {t('rejectVerif')}
                              </MiniBtn>
                            </>
                          ) : null}
                          <Link
                            to={`/providers/${v.businessId}`}
                            className="inline-flex items-center gap-1 rounded-lg px-2 py-1.5 text-[11px] font-bold text-stone-600"
                          >
                            <Eye className="h-3.5 w-3.5" />
                            {t('viewProfile')}
                          </Link>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          ) : null}

          {/* ── reports (owner) ── */}
          {tab === 'reports' ? (
            reportsQ.loading ? (
              <Loading label={t('loading')} />
            ) : reports.length === 0 ? (
              <Empty icon={Flag} title={t('noReports')} />
            ) : (
              <div className="space-y-2">
                {reports.map((r) => (
                  <div key={r.id} className="rounded-2xl bg-white p-3.5 sand-shadow">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="truncate text-[13.5px] font-bold text-stone-900">
                          {r.kind === 'business'
                            ? r.businessName || t('tabProviders')
                            : r.kind === 'conversation'
                            ? r.otherUserName || t('msgTitle')
                            : r.listingTitle || t('target')}
                        </p>
                        <p className="mt-0.5 text-[12px] leading-snug text-stone-600">{r.reason || '—'}</p>
                        <p className="mt-1 text-[10.5px] font-semibold text-stone-400">{date(r.createdAt)}</p>
                      </div>
                      <Badge tone={r.handled ? 'green' : 'amber'}>{r.handled ? t('handled') : t('tabReports')}</Badge>
                    </div>
                    <div className="mt-2.5 flex gap-1.5">
                      {!r.handled ? (
                        <MiniBtn
                          icon={CheckCircle2}
                          onClick={() => act(() => db.updateShared('reports', r.id, { handled: true }), t('reportHandled'))}
                        >
                          {t('markHandled')}
                        </MiniBtn>
                      ) : null}
                      {r.listingId ? (
                        <MiniBtn icon={Eye} onClick={() => window.open(`#/listing/${r.listingId}`, '_self')}>
                          {t('target')}
                        </MiniBtn>
                      ) : null}
                      {r.businessId ? (
                        <MiniBtn icon={Eye} onClick={() => window.open(`#/providers/${r.businessId}`, '_self')}>
                          {t('viewProfile')}
                        </MiniBtn>
                      ) : null}
                      <MiniBtn icon={Trash2} danger onClick={() => setConfirmDel({ type: 'report', row: r })}>
                        {t('deleteListing')}
                      </MiniBtn>
                    </div>
                  </div>
                ))}
              </div>
            )
          ) : null}

          {/* ── service categories ── */}
          {tab === 'categories' ? (
            <div>
              <p className="mb-3 text-[12.5px] text-stone-500">{t('catalogHint')}</p>

              <div className="mb-4 rounded-2xl bg-white p-3.5 sand-shadow">
                <p className="mb-2 font-display text-[13.5px] font-extrabold text-stone-900">{t('addCategory')}</p>
                <div className="grid grid-cols-2 gap-2">
                  <input
                    value={catDraft.nameAr}
                    onChange={(e) => setCatDraft((c) => ({ ...c, nameAr: e.target.value }))}
                    placeholder={t('catNameAr')}
                    className={inputCls}
                  />
                  <input
                    value={catDraft.nameFr}
                    onChange={(e) => setCatDraft((c) => ({ ...c, nameFr: e.target.value }))}
                    placeholder={t('catNameFr')}
                    className={inputCls}
                  />
                </div>
                <p className={`${labelCls} mt-2`}>{t('catGroup')}</p>
                <div className="flex flex-wrap gap-1.5">
                  {['mechanics', 'garages', 'specialized'].map((g) => {
                    const on = catDraft.groups.includes(g);
                    return (
                      <button
                        key={g}
                        onClick={() =>
                          setCatDraft((c) => ({
                            ...c,
                            groups: on ? c.groups.filter((x) => x !== g) : [...c.groups, g],
                          }))
                        }
                        className={`rounded-full border px-2.5 py-1.5 text-[11.5px] font-bold transition ${
                          on ? 'border-primary bg-primary text-white' : 'border-stone-200 text-stone-600'
                        }`}
                      >
                        {t(g === 'mechanics' ? 'mechanicsDir' : g === 'garages' ? 'garagesDir' : 'specializedDir')}
                      </button>
                    );
                  })}
                </div>
                <button
                  onClick={addCategory}
                  className="mt-3 inline-flex items-center gap-1.5 rounded-xl bg-primary px-3.5 py-2.5 text-[12.5px] font-bold text-white"
                >
                  <Plus className="h-4 w-4" strokeWidth={2.6} />
                  {t('addCategory')}
                </button>
              </div>

              {catsQ.loading ? (
                <Loading label={t('loading')} />
              ) : cats.length === 0 ? (
                <Empty icon={Wrench} title={t('noCategories')} />
              ) : (
                <div className="grid gap-2 md:grid-cols-2">
                  {cats.map((c) => {
                    const editing = editCat && editCat.id === c.id;
                    return (
                      <div key={c.id} className="rounded-2xl bg-white p-3.5 sand-shadow">
                        {editing ? (
                          <div className="space-y-2">
                            <input
                              value={editCat.nameAr}
                              onChange={(e) => setEditCat((x) => ({ ...x, nameAr: e.target.value }))}
                              className={inputCls}
                              placeholder={t('catNameAr')}
                            />
                            <input
                              value={editCat.nameFr}
                              onChange={(e) => setEditCat((x) => ({ ...x, nameFr: e.target.value }))}
                              className={inputCls}
                              placeholder={t('catNameFr')}
                            />
                            <div className="flex flex-wrap gap-1.5">
                              {['mechanics', 'garages', 'specialized'].map((g) => {
                                const on = (editCat.groups || []).includes(g);
                                return (
                                  <button
                                    key={g}
                                    onClick={() =>
                                      setEditCat((x) => ({
                                        ...x,
                                        groups: on
                                          ? (x.groups || []).filter((y) => y !== g)
                                          : [...(x.groups || []), g],
                                      }))
                                    }
                                    className={`rounded-full border px-2 py-1 text-[10.5px] font-bold ${
                                      on ? 'border-primary bg-primary text-white' : 'border-stone-200 text-stone-600'
                                    }`}
                                  >
                                    {t(g === 'mechanics' ? 'mechanicsDir' : g === 'garages' ? 'garagesDir' : 'specializedDir')}
                                  </button>
                                );
                              })}
                            </div>
                            <div className="flex gap-1.5">
                              <button
                                onClick={() => saveCategory(editCat)}
                                className="rounded-lg bg-primary px-3 py-1.5 text-[11.5px] font-bold text-white"
                              >
                                {t('save')}
                              </button>
                              <button
                                onClick={() => setEditCat(null)}
                                className="rounded-lg border border-stone-200 px-3 py-1.5 text-[11.5px] font-bold text-stone-600"
                              >
                                {t('cancel')}
                              </button>
                            </div>
                          </div>
                        ) : (
                          <>
                            <div className="flex items-start justify-between gap-2">
                              <div className="min-w-0">
                                <p className="truncate font-display text-[13.5px] font-extrabold text-stone-900">
                                  {lang === 'ar' ? c.nameAr : c.nameFr}
                                </p>
                                <p className="truncate text-[11px] text-stone-400">{c.key}</p>
                              </div>
                              <div className="flex shrink-0 gap-1">
                                <button
                                  onClick={() =>
                                    setEditCat({
                                      id: c.id,
                                      nameAr: c.nameAr || '',
                                      nameFr: c.nameFr || '',
                                      groups: Array.isArray(c.groups) ? c.groups : [],
                                    })
                                  }
                                  className="rounded-lg px-2 py-1 text-[11px] font-bold text-stone-600 hover:bg-stone-100"
                                >
                                  {t('editCategory')}
                                </button>
                                <button
                                  onClick={() => setConfirmDel({ type: 'category', row: c })}
                                  className="text-stone-400 hover:text-red-600"
                                >
                                  <Trash2 className="h-4 w-4" />
                                </button>
                              </div>
                            </div>
                            <div className="mt-1.5 flex flex-wrap gap-1">
                              {(Array.isArray(c.groups) ? c.groups : []).map((g) => (
                                <span key={g} className="rounded-full bg-stone-100 px-2 py-0.5 text-[10px] font-bold text-stone-600">
                                  {t(g === 'mechanics' ? 'mechanicsDir' : g === 'garages' ? 'garagesDir' : 'specializedDir')}
                                </span>
                              ))}
                            </div>
                          </>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          ) : null}

          {/* ── makes & models ── */}
          {tab === 'catalog' ? (
            <div>
              <p className="mb-3 text-[12.5px] text-stone-500">{t('catalogHint')}</p>
              <div className="mb-4 flex gap-2">
                <input
                  value={newMake}
                  onChange={(e) => setNewMake(e.target.value)}
                  placeholder={t('newMakePh')}
                  className={inputCls}
                />
                <button
                  onClick={addMake}
                  className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-primary px-3.5 py-2.5 text-[12.5px] font-bold text-white"
                >
                  <Plus className="h-4 w-4" strokeWidth={2.6} />
                  {t('addMake')}
                </button>
              </div>

              {makesQ.loading ? (
                <Loading label={t('loading')} />
              ) : (
                <div className="grid gap-2 md:grid-cols-2">
                  {makes.map((m) => (
                    <div key={m.id} className="rounded-2xl bg-white p-3.5 sand-shadow">
                      <div className="flex items-center justify-between gap-2">
                        <p className="font-display text-[14px] font-extrabold text-stone-900">{m.name}</p>
                        <button
                          onClick={() => setConfirmDel({ type: 'make', row: m })}
                          className="text-stone-400 transition hover:text-red-600"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {(Array.isArray(m.models) ? m.models : []).map((md) => (
                          <span
                            key={md}
                            className="inline-flex items-center gap-1 rounded-full bg-stone-100 px-2.5 py-1 text-[11px] font-semibold text-stone-700"
                          >
                            {md}
                            <button onClick={() => removeModel(m, md)} className="text-stone-400 hover:text-red-600">
                              ×
                            </button>
                          </span>
                        ))}
                        {!m.models || m.models.length === 0 ? (
                          <span className="text-[11px] text-stone-400">—</span>
                        ) : null}
                      </div>
                      <div className="mt-2 flex gap-1.5">
                        <input
                          value={modelDraft[m.id] || ''}
                          onChange={(e) => setModelDraft((d) => ({ ...d, [m.id]: e.target.value }))}
                          placeholder={t('addModelPh')}
                          className="min-w-0 flex-1 rounded-lg border border-stone-200 px-2.5 py-1.5 text-[12px] outline-none focus:border-primary"
                        />
                        <button
                          onClick={() => addModel(m)}
                          className="rounded-lg bg-stone-900 px-2.5 py-1.5 text-[11.5px] font-bold text-white"
                        >
                          +
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ) : null}

          {/* ── staff (owner) ── */}
          {tab === 'staff' ? (
            <div>
              <p className="mb-3 text-[12.5px] text-stone-500">{t('staffHint')}</p>

              <div className="mb-4 rounded-2xl bg-white p-3.5 sand-shadow">
                <p className="mb-2 font-display text-[13.5px] font-extrabold text-stone-900">{t('addStaff')}</p>
                <select
                  value={staffDraft.userId}
                  onChange={(e) => setStaffDraft((s) => ({ ...s, userId: e.target.value }))}
                  className={inputCls}
                >
                  <option value="">{t('pickPerson')}</option>
                  {personOptions.map((p) => (
                    <option key={p.id} value={p.userId}>
                      {p.displayName || p.email || p.userId}
                    </option>
                  ))}
                </select>

                <p className={`${labelCls} mt-2`}>{t('staffRole')}</p>
                <div className="flex flex-wrap gap-1.5">
                  {STAFF_ROLES.map((r) => (
                    <button
                      key={r.key}
                      onClick={() => setStaffDraft((s) => ({ ...s, role: r.key, perms: r.perms }))}
                      className={`rounded-full border px-2.5 py-1.5 text-[11.5px] font-bold transition ${
                        staffDraft.role === r.key
                          ? 'border-primary bg-primary text-white'
                          : 'border-stone-200 text-stone-600'
                      }`}
                    >
                      {t(r.label)}
                    </button>
                  ))}
                </div>

                <p className={`${labelCls} mt-2`}>{t('staffPerms')}</p>
                <div className="flex flex-wrap gap-1.5">
                  {STAFF_PERMS.map((p) => {
                    const on = staffDraft.perms.includes(p.key);
                    return (
                      <button
                        key={p.key}
                        onClick={() =>
                          setStaffDraft((s) => ({
                            ...s,
                            perms: on ? s.perms.filter((x) => x !== p.key) : [...s.perms, p.key],
                          }))
                        }
                        className={`rounded-full border px-2.5 py-1.5 text-[11px] font-bold transition ${
                          on ? 'border-secondary bg-secondary/10 text-secondary' : 'border-stone-200 text-stone-500'
                        }`}
                      >
                        {t(p.label)}
                      </button>
                    );
                  })}
                </div>

                <p className="mt-2 text-[11px] leading-snug text-stone-400">{t('staffMemberNote')}</p>
                <button
                  onClick={addStaff}
                  className="mt-3 inline-flex items-center gap-1.5 rounded-xl bg-primary px-3.5 py-2.5 text-[12.5px] font-bold text-white"
                >
                  <UserPlus className="h-4 w-4" strokeWidth={2.2} />
                  {t('addStaff')}
                </button>
              </div>

              {staffRows.length === 0 ? (
                <Empty icon={UserPlus} title={t('noStaff')} />
              ) : (
                <div className="space-y-2">
                  {staffRows.map((s) => (
                    <div key={s.id} className="flex flex-wrap items-center gap-3 rounded-2xl bg-white p-3 sand-shadow">
                      <span className="flex h-9 w-9 items-center justify-center rounded-full bg-secondary/10 font-display text-sm font-extrabold text-secondary">
                        {(s.displayName || s.email || '?').charAt(0).toUpperCase()}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[13px] font-bold text-stone-900">
                          {s.displayName || s.email || s.userId}
                        </p>
                        <p className="truncate text-[11px] text-stone-500">
                          {t(`role_${s.role}`)} · {(Array.isArray(s.perms) ? s.perms : []).map((p) => {
                            const row = STAFF_PERMS.find((x) => x.key === p);
                            return row ? t(row.label) : p;
                          }).join(' · ')}
                        </p>
                      </div>
                      <MiniBtn icon={Trash2} danger onClick={() => setConfirmDel({ type: 'staff', row: s })}>
                        {t('removeStaff')}
                      </MiniBtn>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ) : null}

          {!can(tab) ? <Empty icon={Lock} title={t('noAccess')} /> : null}
        </div>
      </div>

      {/* delete confirmation */}
      <Modal open={!!confirmDel} onClose={() => setConfirmDel(null)} title={t('deleteListing')}>
        <p className="text-sm text-stone-600">{t('confirmDelete')}</p>
        <div className="mt-5 flex gap-2">
          <button
            onClick={() => setConfirmDel(null)}
            className="flex-1 rounded-xl border border-stone-200 py-3 text-sm font-bold text-stone-600"
          >
            {t('cancel')}
          </button>
          <button
            onClick={async () => {
              const c = confirmDel;
              setConfirmDel(null);
              if (!c) return;
              if (c.type === 'listing') await act(() => db.deleteShared('listings', c.row.id), t('saved'));
              if (c.type === 'report') await act(() => db.deleteShared('reports', c.row.id), t('saved'));
              if (c.type === 'make') await act(() => db.deleteShared('makes', c.row.id), t('saved'));
              if (c.type === 'business') await act(() => db.deleteShared('businesses', c.row.id), t('saved'));
              if (c.type === 'category') await act(() => db.deleteShared('service_categories', c.row.id), t('saved'));
              if (c.type === 'staff') await act(() => db.deleteShared('staff', c.row.id), t('saved'));
            }}
            className="flex-1 rounded-xl bg-red-600 py-3 text-sm font-bold text-white"
          >
            {t('deleteListing')}
          </button>
        </div>
      </Modal>

      {/* verification rejection */}
      <Modal open={!!rejectFor} onClose={() => setRejectFor(null)} title={t('rejectVerif')}>
        <label className={labelCls}>{t('rejectionNote')}</label>
        <textarea
          value={rejectNote}
          onChange={(e) => setRejectNote(e.target.value)}
          rows={3}
          className={inputCls}
          placeholder={t('notePh')}
        />
        <button
          onClick={() => {
            const row = rejectFor;
            setRejectFor(null);
            if (row) decideVerif(row, 'rejected', rejectNote.trim());
          }}
          disabled={!rejectNote.trim()}
          className="mt-4 w-full rounded-xl bg-red-600 py-3 text-sm font-bold text-white disabled:opacity-50"
        >
          {t('rejectVerif')}
        </button>
      </Modal>

      <Flash msg={flash} />
    </div>
  );
}

function Stat({ label, value, loading }) {
  return (
    <div className="rounded-2xl bg-white p-4 sand-shadow">
      <p className="text-[11.5px] font-semibold text-stone-500">{label}</p>
      <p className="mt-1 font-display text-2xl font-extrabold text-primary">{loading ? '…' : value}</p>
    </div>
  );
}

function MiniBtn({ icon: Icon, children, onClick, danger }) {
  return (
    <button
      onClick={onClick}
      className={`inline-flex items-center gap-1 rounded-lg px-2 py-1.5 text-[11px] font-bold transition ${
        danger ? 'text-red-600 hover:bg-red-50' : 'text-stone-600 hover:bg-stone-100'
      }`}
    >
      <Icon className="h-3.5 w-3.5" strokeWidth={2.1} />
      {children}
    </button>
  );
}
