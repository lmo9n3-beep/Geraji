import { useEffect, useRef, useState } from 'react';
import { useNavigate, useParams, Link } from 'react-router-dom';
import {
  Building2,
  Camera,
  X,
  Plus,
  Crosshair,
  ShieldAlert,
  LogIn,
  Info,
} from 'lucide-react';
import { db } from '../lib/db';
import { storage } from '../lib/storage';
import { maps } from '../lib/maps';
import { useLang } from '../hooks/lang';
import { useSession } from '../hooks/useSession';
import { useServiceCats } from '../hooks/serviceCats';
import {
  PROVIDER_TYPES,
  WILAYAS,
  wilayaLabel,
  groupOfType,
} from '../hooks/constants';
import {
  SmartImg,
  Flash,
  useFlash,
  Loading,
  inputCls,
  labelCls,
  Spinner,
} from '../components/UI';

const BLANK = {
  name: '',
  type: 'mechanic',
  logo: '',
  description: '',
  experience: '',
  address: '',
  lat: null,
  lng: null,
  coverageWilayas: [],
  coverageAreas: [],
  hours: '',
  phone: '',
  whatsapp: '',
  regNumber: '',
  specialties: [],
  photos: [],
};

export default function BusinessForm() {
  const { id } = useParams();
  const isEdit = !!id;
  const navigate = useNavigate();
  const { t, lang } = useLang();
  const { user, profile, signIn, loading: sessionLoading } = useSession();
  const { forGroup } = useServiceCats();
  const [flash, showFlash] = useFlash();

  const [form, setForm] = useState({ ...BLANK });
  const [extraArea, setExtraArea] = useState('');
  const [loading, setLoading] = useState(isEdit);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [denied, setDenied] = useState(false);
  const [locating, setLocating] = useState(false);
  const logoRef = useRef(null);
  const photosRef = useRef(null);

  useEffect(() => {
    if (!isEdit) return;
    let alive = true;
    db.getShared('businesses', id)
      .then((row) => {
        if (!alive) return;
        if (!row) {
          setDenied(true);
          setLoading(false);
          return;
        }
        setForm({
          ...BLANK,
          ...row,
          coverageWilayas: Array.isArray(row.coverageWilayas) ? row.coverageWilayas : [],
          coverageAreas: Array.isArray(row.coverageAreas) ? row.coverageAreas : [],
          specialties: Array.isArray(row.specialties) ? row.specialties : [],
          photos: Array.isArray(row.photos) ? row.photos : [],
        });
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
    if (!isEdit && profile && !form.phone) setForm((f) => ({ ...f, phone: profile.phone || '' }));
  }, [profile && profile.phone, isEdit]);

  const group = groupOfType(form.type);
  const cats = forGroup(group);

  const catLabel = (c) =>
    lang === 'ar' ? c.nameAr || c.nameFr || c.key : c.nameFr || c.nameAr || c.key;

  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));

  const toggleSpecialty = (key) => {
    setForm((f) => {
      const has = f.specialties.includes(key);
      return {
        ...f,
        specialties: has ? f.specialties.filter((x) => x !== key) : [...f.specialties, key],
      };
    });
  };

  const toggleWilaya = (key) => {
    setForm((f) => {
      const has = f.coverageWilayas.includes(key);
      return {
        ...f,
        coverageWilayas: has ? f.coverageWilayas.filter((x) => x !== key) : [...f.coverageWilayas, key],
      };
    });
  };

  const addExtraArea = () => {
    const v = extraArea.trim();
    if (!v) return;
    setForm((f) => (f.coverageAreas.includes(v) ? f : { ...f, coverageAreas: [...f.coverageAreas, v] }));
    setExtraArea('');
  };

  const onPickLogo = async (e) => {
    const file = (e.target.files || [])[0];
    e.target.value = '';
    if (!file) return;
    setUploading(true);
    try {
      const { url } = await storage.upload(file, file.name);
      if (url) set('logo', url);
    } catch {
      showFlash(t('error'));
    } finally {
      setUploading(false);
    }
  };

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

  const locate = async () => {
    setLocating(true);
    try {
      const p = await maps.getCurrentLocation({ timeout: 8000 });
      setForm((f) => ({ ...f, lat: p.lat, lng: p.lng }));
      showFlash(t('locationSet'));
    } catch {
      showFlash(t('locationFail'));
    } finally {
      setLocating(false);
    }
  };

  const submit = async (e) => {
    e.preventDefault();
    if (!user) {
      signIn();
      return;
    }
    if (!form.name.trim() || !form.coverageWilayas.length) {
      showFlash(t('businessRequired'));
      return;
    }
    setSaving(true);
    const payload = {
      ownerId: form.ownerId || user.id,
      ownerName: form.ownerName || profile?.displayName || user.displayName || '',
      name: form.name.trim(),
      type: form.type,
      logo: form.logo || '',
      description: form.description || '',
      experience: form.experience || '',
      address: form.address || '',
      lat: form.lat != null ? Number(form.lat) : null,
      lng: form.lng != null ? Number(form.lng) : null,
      coverageWilayas: form.coverageWilayas,
      coverageAreas: form.coverageAreas,
      hours: form.hours || '',
      phone: String(form.phone || '').trim(),
      whatsapp: String(form.whatsapp || form.phone || '').trim(),
      regNumber: String(form.regNumber || '').trim(),
      specialties: form.specialties,
      photos: form.photos,
    };
    try {
      if (isEdit) {
        await db.updateShared('businesses', id, payload);
        showFlash(t('businessSaved'));
        window.setTimeout(() => navigate(`/providers/${id}`), 600);
      } else {
        const row = await db.insertShared(
          'businesses',
          {
            ...payload,
            status: 'pending',
            badges: { phone: false, identity: false, business: false, approved: false },
            views: 0,
          },
          undefined,
          { visibleTo: 'public' }
        );
        showFlash(t('businessCreated'));
        const newId = row && row.id ? row.id : '';
        window.setTimeout(() => navigate(newId ? `/providers/${newId}` : '/business'), 700);
      }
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
        <h1 className="font-display text-xl font-extrabold text-stone-900">{t('joinProvider')}</h1>
        <p className="mt-1.5 text-sm text-stone-500">{t('joinProviderHint')}</p>
        <button onClick={signIn} className="mt-5 w-full rounded-xl bg-primary py-3 text-sm font-bold text-white">
          {t('signIn')}
        </button>
      </div>
    );
  }

  if (denied || (isEdit && !loading && form.ownerId && form.ownerId !== user.id)) {
    return (
      <div className="mx-auto max-w-md px-4 py-16 text-center">
        <ShieldAlert className="mx-auto mb-3 h-10 w-10 text-stone-300" />
        <p className="font-display text-lg font-bold text-stone-800">{t('businessOnlyOwner')}</p>
        <Link to="/business" className="mt-4 inline-block rounded-xl bg-primary px-4 py-2.5 text-sm font-bold text-white">
          {t('myBusinesses')}
        </Link>
      </div>
    );
  }

  if (isEdit && loading) return <Loading label={t('loading')} />;

  return (
    <div className="mx-auto w-full max-w-2xl px-4 py-5 md:px-8">
      <div className="flex items-center gap-2">
        <Building2 className="h-5 w-5 text-primary" />
        <h1 className="font-display text-xl font-extrabold text-stone-900 md:text-2xl">
          {isEdit ? t('businessProfile') : t('addBusiness')}
        </h1>
      </div>
      <p className="mt-0.5 text-[13px] text-stone-500">{t('joinProviderHint')}</p>

      {!isEdit ? (
        <div className="mt-3 flex items-start gap-2 rounded-xl bg-primary/5 px-3.5 py-2.5 text-[12px] font-semibold leading-snug text-primary">
          <Info className="mt-0.5 h-4 w-4 shrink-0" />
          {t('pendingBody')}
        </div>
      ) : null}

      <form onSubmit={submit} className="mt-4 space-y-4">
        {/* identity */}
        <div className="rounded-2xl bg-white p-4 sand-shadow">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => logoRef.current && logoRef.current.click()}
              className="relative flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-2xl border-2 border-dashed border-stone-200 text-stone-400 transition hover:border-primary hover:text-primary"
            >
              {form.logo ? (
                <SmartImg src={form.logo} alt="" icon={Building2} className="h-full w-full" />
              ) : uploading ? (
                <Spinner className="h-5 w-5" />
              ) : (
                <Camera className="h-6 w-6" />
              )}
            </button>
            <input ref={logoRef} type="file" accept="image/*" hidden onChange={onPickLogo} />
            <div className="min-w-0 flex-1">
              <label className={labelCls}>{t('logoLabel')}</label>
              <p className="text-[11px] text-stone-400">{t('optional')}</p>
            </div>
          </div>

          <div className="mt-3">
            <label className={labelCls}>{t('businessName')} *</label>
            <input value={form.name} onChange={(e) => set('name', e.target.value)} className={inputCls} />
          </div>

          <div className="mt-3">
            <label className={labelCls}>{t('providerType')} *</label>
            <select value={form.type} onChange={(e) => set('type', e.target.value)} className={inputCls}>
              {PROVIDER_TYPES.map((o) => (
                <option key={o.value} value={o.value}>
                  {t(o.label)}
                </option>
              ))}
            </select>
          </div>

          <div className="mt-3">
            <label className={labelCls}>{t('description')}</label>
            <textarea
              value={form.description}
              onChange={(e) => set('description', e.target.value)}
              rows={4}
              className={inputCls}
              placeholder={t('serviceDescPh')}
            />
          </div>

          <div className="mt-3">
            <label className={labelCls}>{t('experience')}</label>
            <input
              value={form.experience}
              onChange={(e) => set('experience', e.target.value)}
              className={inputCls}
              placeholder={t('experiencePh')}
            />
          </div>

          <div className="mt-3">
            <label className={labelCls}>{t('regNumber')}</label>
            <input
              value={form.regNumber || ''}
              onChange={(e) => set('regNumber', e.target.value)}
              className={inputCls}
              dir="ltr"
            />
            <p className="mt-1 text-[11px] text-stone-400">{t('regNumberHint')}</p>
          </div>
        </div>

        {/* specialties */}
        <div className="rounded-2xl bg-white p-4 sand-shadow">
          <label className={labelCls}>{t('specialties')}</label>
          <p className="mb-2 text-[11px] text-stone-400">{t('specialtyHint')}</p>
          <div className="flex flex-wrap gap-1.5">
            {cats.map((c) => {
              const on = form.specialties.includes(c.key);
              return (
                <button
                  key={c.key}
                  type="button"
                  onClick={() => toggleSpecialty(c.key)}
                  className={`rounded-full border px-2.5 py-1.5 text-[11.5px] font-bold transition ${
                    on ? 'border-primary bg-primary text-white' : 'border-stone-200 bg-white text-stone-600'
                  }`}
                >
                  {catLabel(c)}
                </button>
              );
            })}
          </div>
        </div>

        {/* coverage */}
        <div className="rounded-2xl bg-white p-4 sand-shadow">
          <label className={labelCls}>{t('coverage')} *</label>
          <p className="mb-2 text-[11px] text-stone-400">{t('coverageHint')}</p>
          <div className="flex flex-wrap gap-1.5">
            {WILAYAS.map((w) => {
              const on = form.coverageWilayas.includes(w);
              return (
                <button
                  key={w}
                  type="button"
                  onClick={() => toggleWilaya(w)}
                  className={`rounded-full border px-2.5 py-1.5 text-[11.5px] font-bold transition ${
                    on ? 'border-primary bg-primary text-white' : 'border-stone-200 bg-white text-stone-600'
                  }`}
                >
                  {t(wilayaLabel(w))}
                </button>
              );
            })}
          </div>

          <label className={`${labelCls} mt-3`}>{t('servedAreas')}</label>
          <div className="flex gap-2">
            <input
              value={extraArea}
              onChange={(e) => setExtraArea(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  addExtraArea();
                }
              }}
              className={inputCls}
              placeholder={t('servedAreasPh')}
            />
            <button
              type="button"
              onClick={addExtraArea}
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-stone-900 text-white"
            >
              <Plus className="h-4 w-4" strokeWidth={2.6} />
            </button>
          </div>
          {form.coverageAreas.length ? (
            <div className="mt-2 flex flex-wrap gap-1.5">
              {form.coverageAreas.map((a) => (
                <span
                  key={a}
                  className="inline-flex items-center gap-1 rounded-full bg-stone-100 px-2.5 py-1 text-[11px] font-semibold text-stone-700"
                >
                  {a}
                  <button
                    type="button"
                    onClick={() =>
                      setForm((f) => ({ ...f, coverageAreas: f.coverageAreas.filter((x) => x !== a) }))
                    }
                    className="text-stone-400 hover:text-red-600"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </span>
              ))}
            </div>
          ) : null}
        </div>

        {/* location & contact */}
        <div className="rounded-2xl bg-white p-4 sand-shadow">
          <label className={labelCls}>{t('addressLabel')}</label>
          <input
            value={form.address}
            onChange={(e) => set('address', e.target.value)}
            className={inputCls}
            placeholder={t('addressPh')}
          />

          <div className="mt-2 flex items-center gap-2">
            <button
              type="button"
              onClick={locate}
              className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-[12px] font-bold transition ${
                form.lat && form.lng
                  ? 'border-primary bg-primary/10 text-primary'
                  : 'border-stone-200 text-stone-600'
              }`}
            >
              {locating ? <Spinner className="h-4 w-4" /> : <Crosshair className="h-4 w-4" strokeWidth={2.2} />}
              {form.lat && form.lng ? t('locationSet') : t('pickLocation')}
            </button>
            {form.lat && form.lng ? (
              <button
                type="button"
                onClick={() => setForm((f) => ({ ...f, lat: null, lng: null }))}
                className="text-[11.5px] font-bold text-stone-400"
              >
                {t('reset')}
              </button>
            ) : null}
          </div>

          <div className="mt-3 grid grid-cols-2 gap-3">
            <div>
              <label className={labelCls}>{t('phone')} *</label>
              <input
                type="tel"
                dir="ltr"
                value={form.phone}
                onChange={(e) => set('phone', e.target.value)}
                className={inputCls}
                placeholder="+222 ..."
              />
            </div>
            <div>
              <label className={labelCls}>{t('whatsappSeller')}</label>
              <input
                type="tel"
                dir="ltr"
                value={form.whatsapp}
                onChange={(e) => set('whatsapp', e.target.value)}
                className={inputCls}
                placeholder="+222 ..."
              />
            </div>
          </div>

          <div className="mt-3">
            <label className={labelCls}>{t('workingHours')}</label>
            <input
              value={form.hours}
              onChange={(e) => set('hours', e.target.value)}
              className={inputCls}
              placeholder={t('hoursPh')}
            />
          </div>
        </div>

        {/* work photos */}
        <div className="rounded-2xl bg-white p-4 sand-shadow">
          <label className={labelCls}>{t('workPhotos')}</label>
          <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
            {form.photos.map((p, i) => (
              <div key={i} className="relative overflow-hidden rounded-xl">
                <SmartImg src={p} alt="" icon={Camera} className="aspect-square w-full" />
                <button
                  type="button"
                  onClick={() => setForm((f) => ({ ...f, photos: f.photos.filter((_, idx) => idx !== i) }))}
                  className="absolute end-1 top-1 flex h-6 w-6 items-center justify-center rounded-full bg-black/60 text-white"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
            {form.photos.length < 6 ? (
              <button
                type="button"
                onClick={() => photosRef.current && photosRef.current.click()}
                className="flex aspect-square w-full flex-col items-center justify-center gap-1 rounded-xl border-2 border-dashed border-stone-200 text-stone-400 transition hover:border-primary hover:text-primary"
              >
                {uploading ? <Spinner className="h-5 w-5" /> : <Plus className="h-6 w-6" />}
              </button>
            ) : null}
          </div>
          <input ref={photosRef} type="file" accept="image/*" multiple hidden onChange={onPickPhotos} />
          <p className="mt-2 text-[11px] text-stone-400">{t('workPhotosHint')}</p>
        </div>

        <button
          type="submit"
          disabled={saving || uploading}
          className="w-full rounded-xl bg-secondary py-3.5 text-[15px] font-extrabold text-white shadow-lg shadow-secondary/25 transition active:scale-[0.99] disabled:opacity-60"
        >
          {saving ? t('loading') : isEdit ? t('update') : t('save')}
        </button>
      </form>

      <Flash msg={flash} />
    </div>
  );
}
