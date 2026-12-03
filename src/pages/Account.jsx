import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Car,
  Heart,
  MessageCircle,
  Bell,
  Settings2,
  ChevronRight,
  ShieldCheck,
  LogIn,
  UserCog,
  Languages,
  Briefcase,
  ClipboardList,
  Cog,
} from 'lucide-react';
import { db } from '../lib/db';
import { useLiveShared } from '../lib/useLive';
import { useLang } from '../hooks/lang';
import { useSession } from '../hooks/useSession';
import ModeBar from '../components/ModeBar';
import { Flash, useFlash, inputCls, labelCls, Badge } from '../components/UI';
function Row({ icon: Icon, label, to, onClick, right }) {
  const inner = (
    <>
      <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary/10 text-primary">
        <Icon className="h-[18px] w-[18px]" strokeWidth={2} />
      </span>
      <span className="flex-1 text-[13.5px] font-semibold text-stone-800">{label}</span>
      {right}
      {to || onClick ? <ChevronRight className="h-4 w-4 text-stone-300 rtl:rotate-180" /> : null}
    </>
  );
  const cls = 'flex w-full items-center gap-3 rounded-2xl bg-white px-3.5 py-3 text-start sand-shadow transition hover:bg-stone-50';
  if (to)
    return (
      <Link to={to} className={cls}>
        {inner}
      </Link>
    );
  return (
    <button onClick={onClick} className={cls}>
      {inner}
    </button>
  );
}

export default function Account() {
  const { t, date, toggle, lang } = useLang();
  const { user, profile, signIn, isOwner, refreshProfile } = useSession();
  const [flash, showFlash] = useFlash();
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState({ displayName: '', phone: '' });
  const [saving, setSaving] = useState(false);

  const staffQ = useLiveShared('staff', {
    filters: { userId: user ? user.id : 'no-session' },
  });
  const myStaff = (Array.isArray(staffQ.data) ? staffQ.data : []).find(
    (s) => user && s.userId === user.id && s.active !== false
  );

  useEffect(() => {
    if (profile) setForm({ displayName: profile.displayName || '', phone: profile.phone || '' });
  }, [profile && profile.displayName, profile && profile.phone]);

  const save = async () => {
    if (!user) return;
    setSaving(true);
    try {
      await db.updateShared('profiles', user.id, {
        displayName: form.displayName.trim(),
        phone: form.phone.trim(),
      });
      await refreshProfile();
      setEditing(false);
      showFlash(t('profileSaved'));
    } catch {
      showFlash(t('error'));
    } finally {
      setSaving(false);
    }
  };

  if (!user) {
    return (
      <div className="mx-auto w-full max-w-md px-4 py-16 text-center">
        <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-primary/10 text-primary">
          <LogIn className="h-8 w-8" strokeWidth={1.8} />
        </div>
        <h1 className="font-display text-xl font-extrabold text-stone-900">{t('signInPrompt')}</h1>
        <p className="mt-1.5 text-sm text-stone-500">{t('signInPromptBody')}</p>
        <button onClick={signIn} className="mt-5 w-full rounded-xl bg-primary py-3 text-sm font-bold text-white">
          {t('signIn')}
        </button>
        <div className="mt-6">
          <Row icon={Languages} label={t('language')} onClick={toggle} right={<Badge tone="outline">{t('langOther')}</Badge>} />
        </div>
      </div>
    );
  }

  const name = profile?.displayName || user.displayName || user.email || '—';
  const status = profile?.status;

  return (
    <div className="mx-auto w-full max-w-2xl px-4 py-5 md:px-8">
      {/* identity card */}
      <div className="relative overflow-hidden rounded-3xl bg-primary p-5 text-white shadow-lg shadow-primary/20">
        <div className="pattern-lattice absolute inset-0" />
        <div className="relative flex items-center gap-3.5">
          <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-white/15 font-display text-xl font-extrabold">
            {name.charAt(0).toUpperCase()}
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate font-display text-[17px] font-extrabold">{name}</p>
            <p className="truncate text-[12px] text-white/70">{user.email || ''}</p>
            {user.createdAt ? (
              <p className="mt-0.5 text-[11px] text-white/55">
                {t('memberSince')} {date(user.createdAt)}
              </p>
            ) : null}
          </div>
          {status === 'suspended' || status === 'banned' ? (
            <Badge tone="red">{status === 'banned' ? t('stBanned') : t('stSuspended')}</Badge>
          ) : null}
        </div>
        <button
          onClick={() => setEditing((v) => !v)}
          className="relative mt-4 inline-flex items-center gap-1.5 rounded-xl bg-white/15 px-3 py-2 text-[12px] font-bold backdrop-blur transition hover:bg-white/25"
        >
          <UserCog className="h-4 w-4" />
          {t('personalInfo')}
        </button>
      </div>

      {status === 'suspended' || status === 'banned' ? (
        <div className="mt-3 rounded-xl bg-amber-50 px-4 py-3 text-[12.5px] font-semibold text-amber-800">
          {t('suspendedBody')}
        </div>
      ) : null}

      {editing ? (
        <div className="mt-3 rounded-2xl bg-white p-4 sand-shadow">
          <label className={labelCls}>{t('displayName')}</label>
          <input
            value={form.displayName}
            onChange={(e) => setForm((f) => ({ ...f, displayName: e.target.value }))}
            className={inputCls}
          />
          <label className={`${labelCls} mt-3`}>{t('phone')}</label>
          <input
            value={form.phone}
            onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))}
            className={inputCls}
            dir="ltr"
            placeholder="+222 ..."
          />
          <div className="mt-4 flex gap-2">
            <button
              onClick={() => setEditing(false)}
              className="flex-1 rounded-xl border border-stone-200 py-2.5 text-[13px] font-bold text-stone-600"
            >
              {t('cancel')}
            </button>
            <button
              onClick={save}
              disabled={saving}
              className="flex-1 rounded-xl bg-primary py-2.5 text-[13px] font-bold text-white disabled:opacity-60"
            >
              {saving ? t('loading') : t('save')}
            </button>
          </div>
        </div>
      ) : null}

      <div className="md:hidden">
        <ModeBar />
      </div>

      <div className="mt-4 space-y-2">
        <Row icon={Briefcase} label={t('myBusinesses')} to="/business" />
        <Row icon={Car} label={t('myListings')} to="/account/listings" />
        <Row icon={Cog} label={t('myParts')} to="/parts" />
        <Row icon={ClipboardList} label={t('myRequests')} to="/requests" />
        <Row icon={Heart} label={t('favoritesTitle')} to="/favorites" />
        <Row icon={MessageCircle} label={t('msgTitle')} to="/messages" />
        <Row icon={Bell} label={t('notificationsTitle')} to="/notifications" />
        <Row
          icon={Languages}
          label={`${t('language')} — ${lang === 'ar' ? 'العربية' : 'Français'}`}
          onClick={toggle}
          right={<Badge tone="outline">{t('langOther')}</Badge>}
        />
        <Row icon={Settings2} label={t('settings')} onClick={signIn} />
        {isOwner || myStaff ? <Row icon={ShieldCheck} label={t('adminEntry')} to="/admin" /> : null}
      </div>

      <button
        onClick={signIn}
        className="mt-4 w-full rounded-2xl border border-stone-200 bg-white py-3 text-[13px] font-bold text-stone-600 transition hover:bg-stone-50"
      >
        {t('manageAccount')}
      </button>

      <Flash msg={flash} />
    </div>
  );
}
