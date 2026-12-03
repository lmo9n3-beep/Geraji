import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams, Link } from 'react-router-dom';
import { ArrowLeft, Cog, ImagePlus, Trash2 } from 'lucide-react';
import { db } from '../lib/db';
import { storage } from '../lib/storage';
import { useLiveShared } from '../lib/useLive';
import { useLang } from '../hooks/lang';
import { useSession } from '../hooks/useSession';
import { useBusiness } from '../hooks/business';
import { subInfo, usePlans } from '../hooks/subs';
import { PART_CATEGORIES, CONDITIONS, ENGINE_TYPES } from '../hooks/constants';
import { inputCls, labelCls, Badge, Loading, Flash, useFlash, Spinner, SmartImg } from '../components/UI';

const MAX_PHOTOS = 5;
const PERSONAL_PART_LIMIT = 5;

export default function PartForm() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { t, money } = useLang();
  const { user, profile, signIn } = useSession();
  const { activeBusiness, isBusiness } = useBusiness();
  const { plans } = usePlans();
  const [flash, showFlash] = useFlash();
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);

  const [form, setForm] = useState({
    name: '',
    categoryKey: '',
    brand: '',
    makeId: '',
    model: '',
    years: '',
    engineType: '',
    partNumber: '',
    condition: 'used',
    price: '',
    quantity: '1',
    description: '',
    photos: [],
    status: 'active',
  });

  const makesQ = useLiveShared('makes', { order: 'name' });
  const makes = Array.isArray(makesQ.data) ? makesQ.data : [];
  const mineQ = useLiveShared('parts', {
    filters: { ownerId: user ? user.id : '__none__' },
    order: '-createdAt',
  });
  const mine = useMemo(() => (Array.isArray(mineQ.data) ? mineQ.data : []), [mineQ.data]);
  const editing = useMemo(() => (id ? mine.find((p) => p.id === id) : null), [id, mine]);

  const inBusiness = isBusiness && !!activeBusiness;
  const sub = inBusiness ? subInfo(activeBusiness, plans) : null;
  const businessBlocked = inBusiness && activeBusiness.status !== 'active';

  useEffect(() => {
    if (!editing) return;
    setForm({
      name: editing.name || '',
      categoryKey: editing.categoryKey || '',
      brand: editing.brand || '',
      makeId: editing.makeId || '',
      model: editing.model || '',
      years: editing.years || '',
      engineType: editing.engineType || '',
      partNumber: editing.partNumber || '',
      condition: editing.condition || 'used',
      price: editing.price != null ? String(editing.price) : '',
      quantity: editing.quantity != null ? String(editing.quantity) : '1',
      description: editing.description || '',
      photos: Array.isArray(editing.photos) ? editing.photos : [],
      status: editing.status || 'active',
    });
  }, [editing && editing.id]);

  if (!user) {
    return (
      <div className="mx-auto max-w-md px-4 py-16 text-center">
        <Cog className="mx-auto mb-3 h-10 w-10 text-stone-300" />
        <p className="font-display text-lg font-bold text-stone-800">{t('signInPrompt')}</p>
        <button onClick={signIn} className="mt-4 rounded-xl bg-primary px-5 py-2.5 text-sm font-bold text-white">
          {t('signIn')}
        </button>
      </div>
    );
  }

  if (id && mineQ.loading) return <Loading label={t('loading')} />;

  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));
  const makeRow = makes.find((m) => m.id === form.makeId);

  const onPhotos = async (e) => {
    const files = Array.from(e.target.files || []).slice(0, MAX_PHOTOS - form.photos.length);
    e.target.value = '';
    if (!files.length) return;
    setUploading(true);
    try {
      const urls = [];
      for (const f of files) {
        const { url } = await storage.upload(f, f.name);
        if (url) urls.push(url);
      }
      setForm((prev) => ({ ...prev, photos: [...prev.photos, ...urls].slice(0, MAX_PHOTOS) }));
    } catch {
      showFlash(t('error'));
    } finally {
      setUploading(false);
    }
  };

  const submit = async () => {
    if (!form.name.trim() || !form.categoryKey || !form.price) return showFlash(t('fillRequired'));
    if (businessBlocked) return showFlash(t('subRequiredBlock'));
    if (!inBusiness && !editing) {
      const own = mine.filter((p) => p.status !== 'sold');
      if (own.length >= PERSONAL_PART_LIMIT) return showFlash(t('personalPartLimit', { n: PERSONAL_PART_LIMIT }));
    }
    setSaving(true);
    try {
      const data = {
        name: form.name.trim(),
        categoryKey: form.categoryKey,
        brand: form.brand.trim(),
        makeId: form.makeId,
        makeName: makeRow ? makeRow.name : '',
        model: form.model.trim(),
        years: form.years.trim(),
        engineType: form.engineType,
        partNumber: form.partNumber.trim(),
        condition: form.condition,
        price: Number(form.price) || 0,
        quantity: Number(form.quantity) || 1,
        description: form.description.trim(),
        photos: form.photos,
        status: form.status,
        ownerId: user.id,
        sellerId: user.id,
        sellerName: (profile && profile.displayName) || user.email || '',
        phone: (profile && profile.phone) || '',
        businessId: inBusiness ? activeBusiness.id : '',
        sellerType: inBusiness ? 'business' : 'personal',
        updatedAt: new Date().toISOString(),
      };
      if (editing) {
        await db.updateShared('parts', editing.id, data);
      } else {
        await db.insertShared(
          'parts',
          { ...data, createdAt: new Date().toISOString(), views: 0 },
          undefined,
          { visibleTo: 'public' }
        );
      }
      showFlash(t('partSaved'));
      navigate('/parts');
    } catch {
      showFlash(t('error'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mx-auto w-full max-w-2xl px-4 py-4 pb-24 md:px-8 md:py-6">
      <button
        onClick={() => navigate(-1)}
        className="mb-3 inline-flex items-center gap-1.5 text-[13px] font-bold text-stone-500"
      >
        <ArrowLeft className="h-4 w-4 rtl:rotate-180" />
        {t('back')}
      </button>

      <h1 className="mb-1 font-display text-xl font-extrabold text-stone-900">
        {editing ? t('editPart') : t('addPart')}
      </h1>
      <p className="mb-4 text-[12px] text-stone-500">
        {inBusiness && activeBusiness ? activeBusiness.name : t('seller_personal')}
        {inBusiness && sub && sub.status === 'trial' ? ` · ${t('subBadgeTrial')}` : ''}
      </p>

      {businessBlocked ? (
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-amber-50 px-4 py-3">
          <p className="text-[12.5px] font-semibold text-amber-800">{t('subRequiredBlock')}</p>
          <Link
            to={`/business/${activeBusiness.id}/subscription`}
            className="rounded-lg bg-amber-900 px-3 py-1.5 text-[11.5px] font-bold text-white"
          >
            {t('subPayNow')}
          </Link>
        </div>
      ) : null}

      <div className="space-y-3 rounded-2xl bg-white p-4 sand-shadow">
        <div>
          <label className={labelCls}>{t('partName')}</label>
          <input value={form.name} onChange={(e) => set('name', e.target.value)} placeholder={t('partNamePh')} className={inputCls} />
        </div>
        <div>
          <label className={labelCls}>{t('partCategory')}</label>
          <select value={form.categoryKey} onChange={(e) => set('categoryKey', e.target.value)} className={inputCls}>
            <option value="">—</option>
            {PART_CATEGORIES.map((c) => (
              <option key={c.value} value={c.value}>
                {t(c.label)}
              </option>
            ))}
          </select>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className={labelCls}>{t('partBrand')}</label>
            <input value={form.brand} onChange={(e) => set('brand', e.target.value)} className={inputCls} />
          </div>
          <div>
            <label className={labelCls}>{t('partNumber')}</label>
            <input value={form.partNumber} onChange={(e) => set('partNumber', e.target.value)} className={inputCls} dir="ltr" />
          </div>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className={labelCls}>{t('compatibleWith')}</label>
            <select value={form.makeId} onChange={(e) => set('makeId', e.target.value)} className={inputCls}>
              <option value="">—</option>
              {makes.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className={labelCls}>{t('model')}</label>
            <input value={form.model} onChange={(e) => set('model', e.target.value)} className={inputCls} />
          </div>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className={labelCls}>{t('partYears')}</label>
            <input value={form.years} onChange={(e) => set('years', e.target.value)} placeholder={t('partYearsPh')} className={inputCls} dir="ltr" />
          </div>
          <div>
            <label className={labelCls}>{t('engineType')}</label>
            <select value={form.engineType} onChange={(e) => set('engineType', e.target.value)} className={inputCls}>
              <option value="">—</option>
              {ENGINE_TYPES.map((c) => (
                <option key={c.value} value={c.value}>
                  {t(c.label)}
                </option>
              ))}
            </select>
          </div>
        </div>
        <div className="grid grid-cols-3 gap-2">
          <div>
            <label className={labelCls}>{t('partConditionLabel')}</label>
            <select value={form.condition} onChange={(e) => set('condition', e.target.value)} className={inputCls}>
              {CONDITIONS.map((c) => (
                <option key={c.value} value={c.value}>
                  {t(c.label)}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className={labelCls}>{t('price')}</label>
            <input value={form.price} onChange={(e) => set('price', e.target.value)} inputMode="numeric" className={inputCls} />
          </div>
          <div>
            <label className={labelCls}>{t('quantity')}</label>
            <input value={form.quantity} onChange={(e) => set('quantity', e.target.value)} inputMode="numeric" className={inputCls} />
          </div>
        </div>
        <div>
          <label className={labelCls}>{t('description')}</label>
          <textarea
            value={form.description}
            onChange={(e) => set('description', e.target.value)}
            rows={3}
            className={inputCls}
          />
        </div>

        <div>
          <div className="mb-1.5 flex items-center justify-between">
            <label className={`${labelCls} mb-0`}>{t('photos')}</label>
            <span className="text-[10.5px] font-semibold text-stone-400">
              {t('maxPhotos', { n: MAX_PHOTOS })}
            </span>
          </div>
          <div className="flex flex-wrap gap-2">
            {form.photos.map((p, i) => (
              <div key={i} className="relative">
                <SmartImg src={p} alt="" className="h-20 w-20 rounded-xl" />
                <button
                  onClick={() => set('photos', form.photos.filter((_, idx) => idx !== i))}
                  className="absolute -end-1 -top-1 flex h-6 w-6 items-center justify-center rounded-full bg-stone-900 text-white"
                >
                  <Trash2 className="h-3 w-3" />
                </button>
              </div>
            ))}
            {form.photos.length < MAX_PHOTOS ? (
              <label className="flex h-20 w-20 cursor-pointer flex-col items-center justify-center gap-1 rounded-xl border border-dashed border-stone-300 text-stone-400">
                {uploading ? <Spinner className="h-4 w-4" /> : <ImagePlus className="h-5 w-5" />}
                <span className="text-[9.5px] font-bold">{t('addPhotos')}</span>
                <input type="file" accept="image/*" multiple hidden onChange={onPhotos} />
              </label>
            ) : null}
          </div>
        </div>

        <div className="flex items-center gap-2 pt-1">
          <Badge tone={form.condition === 'new' ? 'green' : 'amber'}>
            {t(form.condition === 'new' ? 'cond_new' : 'cond_used')}
          </Badge>
          <span className="text-[12px] font-bold text-primary">{money(form.price)}</span>
        </div>

        <button
          onClick={submit}
          disabled={saving || uploading || businessBlocked}
          className="w-full rounded-xl bg-primary py-3 text-sm font-bold text-white disabled:opacity-60"
        >
          {saving ? t('loading') : t('save')}
        </button>
      </div>
      <Flash msg={flash} />
    </div>
  );
}
