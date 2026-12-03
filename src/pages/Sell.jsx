import { useEffect, useRef, useState } from 'react';
import { useNavigate, useParams, Link } from 'react-router-dom';
import { Car, Camera, X, Plus, LogIn, ShieldAlert, Video, Building2 } from 'lucide-react';
import { db } from '../lib/db';
import { storage } from '../lib/storage';
import { useLang } from '../hooks/lang';
import { useSession } from '../hooks/useSession';
import { useCatalog } from '../hooks/useCatalog';
import { useBusiness } from '../hooks/business';
import { subInfo, usePlans } from '../hooks/subs';
import {
  FUELS,
  TRANSMISSIONS,
  CONDITIONS,
  DRIVETRAINS,
  SELLER_TYPES,
  expiryDate,
} from '../hooks/constants';
import { SmartImg, Flash, useFlash, Loading, inputCls, labelCls } from '../components/UI';

const BLANK = {
  make: '',
  model: '',
  year: new Date().getFullYear(),
  fuel: 'petrol',
  transmission: 'manual',
  condition: 'used',
  drivetrain: '2',
  mileage: '',
  price: '',
  sellerType: 'personal',
  phone: '',
  description: '',
  photos: [],
  video: '',
};

export default function Sell() {
  const { id } = useParams();
  const isEdit = !!id;
  const navigate = useNavigate();
  const { t } = useLang();
  const { user, profile, signIn, loading: sessionLoading, isOwner } = useSession();
  const { makes, modelsFor } = useCatalog();
  const { activeBusiness, activeBusinessId } = useBusiness();
  const { plans } = usePlans();
  const [flash, showFlash] = useFlash();

  const [form, setForm] = useState({ ...BLANK });
  const [loading, setLoading] = useState(isEdit);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [denied, setDenied] = useState(false);
  const fileRef = useRef(null);
  const videoRef = useRef(null);

  useEffect(() => {
    if (!isEdit) return;
    let alive = true;
    setLoading(true);
    db.getShared('listings', id)
      .then((row) => {
        if (!alive) return;
        if (!row) {
          setDenied(true);
          setLoading(false);
          return;
        }
        setForm({ ...BLANK, ...row, photos: Array.isArray(row.photos) ? row.photos : [] });
        setLoading(false);
      })
      .catch(() => {
        if (alive) {
          setDenied(true);
          setLoading(false);
        }
      });
    return () => {
      alive = false;
    };
  }, [id, isEdit]);

  useEffect(() => {
    if (!isEdit && profile && !form.phone) {
      setForm((f) => ({ ...f, phone: profile.phone || '' }));
    }
  }, [profile && profile.phone, isEdit]);

  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));

  const onPickPhotos = async (e) => {
    const files = Array.from(e.target.files || []).slice(0, 6 - form.photos.length);
    e.target.value = '';
    if (!files.length) return;
    setUploading(true);
    try {
      const urls = [];
      for (const file of files) {
        if (file.size > 12 * 1024 * 1024) continue;
        const { url } = await storage.upload(file, file.name);
        if (url) urls.push(url);
      }
      setForm((f) => ({ ...f, photos: [...f.photos, ...urls].slice(0, 6) }));
    } catch {
      showFlash(t('error'));
    } finally {
      setUploading(false);
    }
  };

  const onPickVideo = async (e) => {
    const file = (e.target.files || [])[0];
    e.target.value = '';
    if (!file) return;
    if (file.size > 20 * 1024 * 1024) {
      showFlash(t('error'));
      return;
    }
    setUploading(true);
    try {
      const { url } = await storage.upload(file, file.name);
      if (url) set('video', url);
    } catch {
      showFlash(t('error'));
    } finally {
      setUploading(false);
    }
  };

  const removePhoto = (i) => setForm((f) => ({ ...f, photos: f.photos.filter((_, idx) => idx !== i) }));

  const submit = async (e) => {
    e.preventDefault();
    if (!user) {
      signIn();
      return;
    }
    if (!form.make || !form.model || !form.price || !form.year) {
      showFlash(t('fillRequired'));
      return;
    }
    if (!form.photos.length) {
      showFlash(t('photosRequired'));
      return;
    }
    if (!isEdit && activeBusinessId) {
      const s = subInfo(activeBusiness, plans);
      if (s.blocked) {
        showFlash(t('subRequiredBlock'));
        return;
      }
    }
    setSaving(true);
    const payload = {
      category: 'cars',
      make: form.make,
      model: form.model,
      year: Number(form.year),
      fuel: form.fuel,
      transmission: form.transmission,
      condition: form.condition,
      drivetrain: form.drivetrain,
      mileage: Number(form.mileage) || 0,
      price: Number(form.price) || 0,
      sellerType: form.sellerType,
      phone: String(form.phone || '').trim(),
      description: form.description || '',
      photos: form.photos,
      video: form.video || '',
      sellerId: form.sellerId || user.id,
      sellerName: form.sellerName || profile?.displayName || user.displayName || user.email || '',
      businessId: isEdit ? form.businessId || '' : activeBusinessId || '',
      businessName: isEdit
        ? form.businessName || ''
        : activeBusiness
        ? activeBusiness.name
        : '',
    };
    if (payload.businessId) payload.sellerType = 'dealer';
    try {
      if (isEdit) {
        await db.updateShared('listings', id, payload);
        showFlash(t('updated'));
      } else {
        await db.insertShared(
          'listings',
          {
            ...payload,
            status: 'active',
            views: 0,
            expiresAt: expiryDate(),
          },
          undefined,
          { visibleTo: 'public' }
        );
        showFlash(t('published'));
      }
      window.setTimeout(() => navigate('/account/listings'), 700);
    } catch {
      showFlash(t('error'));
    } finally {
      setSaving(false);
    }
  };

  if (sessionLoading) return <Loading label={t('loading')} />;

  if (!user) {
    return (
      <div className="mx-auto max-w-md px-4 py-16 text-center">
        <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-primary/10 text-primary">
          <LogIn className="h-8 w-8" strokeWidth={1.8} />
        </div>
        <h1 className="font-display text-xl font-extrabold text-stone-900">{t('signInToSell')}</h1>
        <p className="mt-1.5 text-sm text-stone-500">{t('signInPromptBody')}</p>
        <button
          onClick={signIn}
          className="mt-5 w-full rounded-xl bg-primary py-3 text-sm font-bold text-white"
        >
          {t('signIn')}
        </button>
      </div>
    );
  }

  if (denied) {
    return (
      <div className="mx-auto max-w-md px-4 py-16 text-center">
        <ShieldAlert className="mx-auto mb-3 h-10 w-10 text-stone-300" />
        <p className="font-display text-lg font-bold text-stone-800">{t('listingNotFound')}</p>
        <Link to="/browse" className="mt-4 inline-block rounded-xl bg-primary px-4 py-2.5 text-sm font-bold text-white">
          {t('browseCars')}
        </Link>
      </div>
    );
  }

  if (isEdit && loading) return <Loading label={t('loading')} />;

  const owned = !isEdit || form.sellerId === user.id || isOwner;
  if (isEdit && !owned) {
    return (
      <div className="mx-auto max-w-md px-4 py-16 text-center">
        <ShieldAlert className="mx-auto mb-3 h-10 w-10 text-stone-300" />
        <p className="font-display text-lg font-bold text-stone-800">{t('adminRestricted')}</p>
      </div>
    );
  }

  const suspended = profile && (profile.status === 'suspended' || profile.status === 'banned');

  if (suspended) {
    return (
      <div className="mx-auto max-w-md px-4 py-16 text-center">
        <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-amber-100 text-amber-700">
          <ShieldAlert className="h-8 w-8" strokeWidth={1.8} />
        </div>
        <h1 className="font-display text-lg font-extrabold text-stone-900">{t('suspended')}</h1>
        <p className="mt-1.5 text-sm text-stone-500">{t('suspendedBody')}</p>
      </div>
    );
  }

  const models = modelsFor(form.make);

  return (
    <div className="mx-auto w-full max-w-2xl px-4 py-5 md:px-8">
      <h1 className="font-display text-xl font-extrabold text-stone-900 md:text-2xl">
        {isEdit ? t('editTitle') : t('sellTitle')}
      </h1>
      <p className="mt-0.5 text-[13px] text-stone-500">{t('sellSub')}</p>

      {activeBusinessId && !isEdit ? (
        <p className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-primary/10 px-3 py-1.5 text-[11.5px] font-bold text-primary">
          <Building2 className="h-3.5 w-3.5" />
          {t('publishAs', { name: activeBusiness ? activeBusiness.name : '' })}
        </p>
      ) : null}

      {activeBusinessId && !isEdit && subInfo(activeBusiness, plans).blocked ? (
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-amber-50 px-3.5 py-2.5">
          <p className="text-[12px] font-semibold text-amber-800">{t('subRequiredBlock')}</p>
          <Link
            to={`/business/${activeBusinessId}/subscription`}
            className="rounded-lg bg-amber-900 px-3 py-1.5 text-[11.5px] font-bold text-white"
          >
            {t('subPayNow')}
          </Link>
        </div>
      ) : null}

      <form onSubmit={submit} className="mt-4 space-y-4">
        {/* photos */}
        <div className="rounded-2xl bg-white p-4 sand-shadow">
          <label className={labelCls}>{t('photos')}</label>
          <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
            {form.photos.map((p, i) => (
              <div key={i} className="relative overflow-hidden rounded-xl">
                <SmartImg src={p} alt="" icon={Car} className="aspect-square w-full" />
                {i === 0 ? (
                  <span className="absolute bottom-1 start-1 rounded bg-primary/90 px-1.5 py-0.5 text-[9px] font-bold text-white">
                    1
                  </span>
                ) : null}
                <button
                  type="button"
                  onClick={() => removePhoto(i)}
                  className="absolute end-1 top-1 flex h-6 w-6 items-center justify-center rounded-full bg-black/60 text-white"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
            {form.photos.length < 6 ? (
              <button
                type="button"
                onClick={() => fileRef.current && fileRef.current.click()}
                className="flex aspect-square w-full flex-col items-center justify-center gap-1 rounded-xl border-2 border-dashed border-stone-200 text-stone-400 transition hover:border-primary hover:text-primary"
              >
                {uploading ? <span className="text-[11px] font-bold">{t('uploading')}</span> : <Plus className="h-6 w-6" />}
                <span className="text-[10.5px] font-semibold">{t('addPhoto')}</span>
              </button>
            ) : null}
          </div>
          <input ref={fileRef} type="file" accept="image/*" multiple hidden onChange={onPickPhotos} />
          <p className="mt-2 text-[11px] text-stone-400">{t('photoHint')}</p>
        </div>

        {/* core fields */}
        <div className="rounded-2xl bg-white p-4 sand-shadow">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={labelCls}>{t('make')} *</label>
              <select value={form.make} onChange={(e) => setForm((f) => ({ ...f, make: e.target.value, model: '' }))} className={inputCls}>
                <option value="">{t('anyMake')}</option>
                {makes.map((m) => (
                  <option key={m.id || m.name} value={m.name}>
                    {m.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelCls}>{t('model')} *</label>
              {models.length ? (
                <select value={form.model} onChange={(e) => set('model', e.target.value)} className={inputCls}>
                  <option value="">{t('anyModel')}</option>
                  {models.map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </select>
              ) : (
                <input value={form.model} onChange={(e) => set('model', e.target.value)} className={inputCls} placeholder="—" />
              )}
            </div>
            <div>
              <label className={labelCls}>{t('year')} *</label>
              <input
                type="number"
                inputMode="numeric"
                min="1950"
                max={new Date().getFullYear() + 1}
                value={form.year}
                onChange={(e) => set('year', e.target.value)}
                className={inputCls}
              />
            </div>
            <div>
              <label className={labelCls}>{t('mileage')}</label>
              <input
                type="number"
                inputMode="numeric"
                value={form.mileage}
                onChange={(e) => set('mileage', e.target.value)}
                className={inputCls}
                placeholder="0"
              />
            </div>
            <div>
              <label className={labelCls}>{t('fuel')}</label>
              <select value={form.fuel} onChange={(e) => set('fuel', e.target.value)} className={inputCls}>
                {FUELS.map((o) => (
                  <option key={o.value} value={o.value}>
                    {t(o.label)}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelCls}>{t('transmission')}</label>
              <select value={form.transmission} onChange={(e) => set('transmission', e.target.value)} className={inputCls}>
                {TRANSMISSIONS.map((o) => (
                  <option key={o.value} value={o.value}>
                    {t(o.label)}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelCls}>{t('condition')}</label>
              <select value={form.condition} onChange={(e) => set('condition', e.target.value)} className={inputCls}>
                {CONDITIONS.map((o) => (
                  <option key={o.value} value={o.value}>
                    {t(o.label)}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelCls}>{t('drivetrain')}</label>
              <select value={form.drivetrain} onChange={(e) => set('drivetrain', e.target.value)} className={inputCls}>
                {DRIVETRAINS.map((o) => (
                  <option key={o.value} value={o.value}>
                    {t(o.label)}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="mt-3">
            <label className={labelCls}>{t('price')} * ({t('currency')})</label>
            <input
              type="number"
              inputMode="numeric"
              value={form.price}
              onChange={(e) => set('price', e.target.value)}
              className={inputCls}
              placeholder="0"
            />
          </div>

          <div className="mt-3">
            <label className={labelCls}>{t('sellerType')}</label>
            <div className="grid grid-cols-2 gap-2">
              {SELLER_TYPES.map((o) => (
                <button
                  key={o.value}
                  type="button"
                  onClick={() => set('sellerType', o.value)}
                  className={`rounded-xl border py-2.5 text-[12.5px] font-bold transition ${
                    form.sellerType === o.value
                      ? 'border-primary bg-primary/10 text-primary'
                      : 'border-stone-200 text-stone-500'
                  }`}
                >
                  {t(o.label)}
                </button>
              ))}
            </div>
          </div>

          <div className="mt-3">
            <label className={labelCls}>{t('phone')}</label>
            <input
              type="tel"
              value={form.phone}
              onChange={(e) => set('phone', e.target.value)}
              className={inputCls}
              placeholder="+222 ..."
              dir="ltr"
            />
            <p className="mt-1 text-[11px] text-stone-400">{t('phoneHint')}</p>
          </div>

          <div className="mt-3">
            <label className={labelCls}>{t('description')}</label>
            <textarea
              value={form.description}
              onChange={(e) => set('description', e.target.value)}
              rows={4}
              className={inputCls}
              placeholder={t('descriptionPh')}
            />
          </div>
        </div>

        {/* video */}
        <div className="rounded-2xl bg-white p-4 sand-shadow">
          <label className={labelCls}>
            {t('video')} ({t('optional')})
          </label>
          <div className="flex items-center gap-2">
            <input
              value={form.video}
              onChange={(e) => set('video', e.target.value)}
              className={inputCls}
              placeholder={t('videoUrlPh')}
              dir="ltr"
            />
            <button
              type="button"
              onClick={() => videoRef.current && videoRef.current.click()}
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-stone-100 text-stone-600 transition hover:bg-stone-200"
            >
              <Video className="h-5 w-5" />
            </button>
          </div>
          <input ref={videoRef} type="file" accept="video/*" hidden onChange={onPickVideo} />
          <p className="mt-1.5 text-[11px] text-stone-400">{t('videoHint')}</p>
        </div>

        <button
          type="submit"
          disabled={saving || uploading}
          className="w-full rounded-xl bg-secondary py-3.5 text-[15px] font-extrabold text-white shadow-lg shadow-secondary/25 transition active:scale-[0.99] disabled:opacity-60"
        >
          {saving ? t('loading') : isEdit ? t('update') : t('publish')}
        </button>
      </form>

      <Flash msg={flash} />
    </div>
  );
}
