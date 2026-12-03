import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Wrench, X, Plus, ShieldAlert, LogIn, Camera } from 'lucide-react';
import { db } from '../lib/db';
import { storage } from '../lib/storage';
import { useLang } from '../hooks/lang';
import { useSession } from '../hooks/useSession';
import { useServiceCats } from '../hooks/serviceCats';
import { groupOfType } from '../hooks/constants';
import { subInfo, usePlans } from '../hooks/subs';
import {
  SmartImg,
  Flash,
  useFlash,
  Loading,
  inputCls,
  labelCls,
  Spinner,
} from '../components/UI';

export default function ServiceForm() {
  const { businessId, serviceId } = useParams();
  const isEdit = !!serviceId;
  const navigate = useNavigate();
  const { t, lang } = useLang();
  const { user, signIn } = useSession();
  const { forGroup } = useServiceCats();
  const { plans } = usePlans();
  const [flash, showFlash] = useFlash();

  const [biz, setBiz] = useState(null);
  const [form, setForm] = useState({
    title: '',
    categoryKey: '',
    description: '',
    price: '',
    onRequest: false,
    photos: [],
    status: 'active',
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [denied, setDenied] = useState(false);
  const fileRef = useRef(null);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    Promise.all([
      db.getShared('businesses', businessId).catch(() => null),
      isEdit ? db.getShared('services', serviceId).catch(() => null) : Promise.resolve(null),
    ]).then(([b, s]) => {
      if (!alive) return;
      if (!b) {
        setDenied(true);
        setLoading(false);
        return;
      }
      setBiz(b);
      if (s) {
        setForm({
          title: s.title || '',
          categoryKey: s.categoryKey || '',
          description: s.description || '',
          price: s.price ? String(s.price) : '',
          onRequest: !s.price,
          photos: Array.isArray(s.photos) ? s.photos : [],
          status: s.status || 'active',
        });
      }
      setLoading(false);
    });
    return () => {
      alive = false;
    };
  }, [businessId, serviceId, isEdit]);

  const cats = biz ? forGroup(groupOfType(biz.type)) : [];
  const catLabel = (c) =>
    lang === 'ar' ? c.nameAr || c.nameFr || c.key : c.nameFr || c.nameAr || c.key;

  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));

  const onPickPhotos = async (e) => {
    const files = Array.from(e.target.files || []).slice(0, 3 - form.photos.length);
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
      setForm((f) => ({ ...f, photos: [...f.photos, ...urls].slice(0, 3) }));
    } catch {
      showFlash(t('error'));
    } finally {
      setUploading(false);
    }
  };

  const submit = async (e) => {
    e.preventDefault();
    if (!user) {
      signIn();
      return;
    }
    if (!form.title.trim() || !form.categoryKey) {
      showFlash(t('fillRequired'));
      return;
    }
    const gate = subInfo(biz, plans);
    if (gate.blocked) {
      showFlash(t('subRequiredBlock'));
      return;
    }
    setSaving(true);
    const payload = {
      businessId,
      ownerId: biz.ownerId,
      businessName: biz.name,
      title: form.title.trim(),
      categoryKey: form.categoryKey,
      description: form.description || '',
      price: form.onRequest ? 0 : Number(form.price) || 0,
      onRequest: !!form.onRequest,
      photos: form.photos,
      coverageWilayas: Array.isArray(biz.coverageWilayas) ? biz.coverageWilayas : [],
      status: form.status,
    };
    try {
      if (isEdit) {
        await db.updateShared('services', serviceId, payload);
      } else {
        await db.insertShared('services', payload, undefined, { visibleTo: 'public' });
      }
      showFlash(t('serviceSaved'));
      window.setTimeout(() => navigate(`/providers/${businessId}`), 600);
    } catch {
      showFlash(t('error'));
    } finally {
      setSaving(false);
    }
  };

  if (!user) {
    return (
      <div className="mx-auto max-w-md px-4 py-16 text-center">
        <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-primary/10 text-primary">
          <LogIn className="h-8 w-8" strokeWidth={1.8} />
        </div>
        <p className="font-display text-lg font-extrabold text-stone-900">{t('signInPrompt')}</p>
        <button onClick={signIn} className="mt-5 w-full rounded-xl bg-primary py-3 text-sm font-bold text-white">
          {t('signIn')}
        </button>
      </div>
    );
  }

  if (loading) return <Loading label={t('loading')} />;

  if (denied || !biz || biz.ownerId !== user.id) {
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

  return (
    <div className="mx-auto w-full max-w-2xl px-4 py-5 md:px-8">
      <div className="flex items-center gap-2">
        <Wrench className="h-5 w-5 text-primary" />
        <h1 className="font-display text-xl font-extrabold text-stone-900 md:text-2xl">
          {isEdit ? t('editService') : t('publishService')}
        </h1>
      </div>
      <p className="mt-0.5 text-[13px] text-stone-500">{biz.name}</p>

      <form onSubmit={submit} className="mt-4 space-y-4">
        <div className="rounded-2xl bg-white p-4 sand-shadow">
          <label className={labelCls}>{t('serviceTitleLabel')} *</label>
          <input
            value={form.title}
            onChange={(e) => set('title', e.target.value)}
            className={inputCls}
            placeholder={t('serviceTitlePh')}
          />

          <div className="mt-3">
            <label className={labelCls}>{t('serviceCategory')} *</label>
            <select
              value={form.categoryKey}
              onChange={(e) => set('categoryKey', e.target.value)}
              className={inputCls}
            >
              <option value="">—</option>
              {cats.map((c) => (
                <option key={c.key} value={c.key}>
                  {catLabel(c)}
                </option>
              ))}
            </select>
          </div>

          <div className="mt-3">
            <label className={labelCls}>{t('description')}</label>
            <textarea
              value={form.description}
              onChange={(e) => set('description', e.target.value)}
              rows={3}
              className={inputCls}
              placeholder={t('serviceDescPh')}
            />
          </div>

          <div className="mt-3">
            <label className={labelCls}>{t('servicePrice')}</label>
            <div className="flex items-center gap-2">
              <input
                type="number"
                inputMode="numeric"
                value={form.price}
                disabled={form.onRequest}
                onChange={(e) => set('price', e.target.value)}
                className={`${inputCls} disabled:bg-stone-100 disabled:text-stone-400`}
                placeholder="0"
              />
              <button
                type="button"
                onClick={() => set('onRequest', !form.onRequest)}
                className={`shrink-0 rounded-xl border px-3 py-2.5 text-[11.5px] font-bold transition ${
                  form.onRequest
                    ? 'border-primary bg-primary/10 text-primary'
                    : 'border-stone-200 text-stone-500'
                }`}
              >
                {t('priceOnRequest')}
              </button>
            </div>
          </div>

          <div className="mt-3">
            <label className={labelCls}>{t('photos')}</label>
            <div className="grid grid-cols-4 gap-2">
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
              {form.photos.length < 3 ? (
                <button
                  type="button"
                  onClick={() => fileRef.current && fileRef.current.click()}
                  className="flex aspect-square w-full items-center justify-center rounded-xl border-2 border-dashed border-stone-200 text-stone-400 transition hover:border-primary hover:text-primary"
                >
                  {uploading ? <Spinner className="h-5 w-5" /> : <Plus className="h-5 w-5" />}
                </button>
              ) : null}
            </div>
            <input ref={fileRef} type="file" accept="image/*" multiple hidden onChange={onPickPhotos} />
          </div>

          <div className="mt-3 flex items-center gap-2">
            <button
              type="button"
              onClick={() => set('status', form.status === 'active' ? 'paused' : 'active')}
              className={`rounded-xl border px-3 py-2 text-[12px] font-bold transition ${
                form.status === 'active'
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                  : 'border-stone-200 text-stone-500'
              }`}
            >
              {form.status === 'active' ? t('statusActive') : t('statusPaused')}
            </button>
          </div>
        </div>

        <button
          type="submit"
          disabled={saving || uploading}
          className="w-full rounded-xl bg-secondary py-3.5 text-[15px] font-extrabold text-white shadow-lg shadow-secondary/25 transition active:scale-[0.99] disabled:opacity-60"
        >
          {saving ? t('loading') : t('save')}
        </button>
      </form>

      <Flash msg={flash} />
    </div>
  );
}
