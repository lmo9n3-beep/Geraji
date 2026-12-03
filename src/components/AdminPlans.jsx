import { useEffect, useState } from 'react';
import { Save, Plus, Trash2, CreditCard, Tags } from 'lucide-react';
import { db } from '../lib/db';
import { useLang } from '../hooks/lang';
import { PROVIDER_TYPES, typeLabel } from '../hooks/constants';
import { usePlans, usePaymentInfo, PLAN_FALLBACK } from '../hooks/subs';
import { Loading, Flash, useFlash, inputCls, labelCls, Empty } from '../components/UI';

export default function AdminPlans() {
  const { t } = useLang();
  const { plans, loading } = usePlans();
  const { info } = usePaymentInfo();
  const [flash, showFlash] = useFlash();

  const [drafts, setDrafts] = useState({});
  const [busy, setBusy] = useState('');

  const [methods, setMethods] = useState([]);
  const [noteAr, setNoteAr] = useState('');
  const [noteFr, setNoteFr] = useState('');
  const [infoInit, setInfoInit] = useState(false);

  useEffect(() => {
    if (infoInit) return;
    if (!info) return;
    setMethods(Array.isArray(info.methods) ? info.methods.map((m) => ({ ...m })) : []);
    setNoteAr(info.noteAr || '');
    setNoteFr(info.noteFr || '');
    setInfoInit(true);
  }, [info, infoInit]);

  const draftFor = (type) => {
    const row = plans.find((p) => p.key === type);
    const d = drafts[type];
    return {
      id: row ? row.id : '',
      price: d && d.price != null ? d.price : String(row ? row.price : 0),
      days: d && d.days != null ? d.days : String(row ? row.days || PLAN_FALLBACK.days : PLAN_FALLBACK.days),
      trialDays:
        d && d.trialDays != null
          ? d.trialDays
          : String(row ? (row.trialDays == null ? PLAN_FALLBACK.trialDays : row.trialDays) : PLAN_FALLBACK.trialDays),
      required: d && d.required != null ? d.required : row ? row.required !== false : true,
    };
  };

  const setDraft = (type, patch) =>
    setDrafts((prev) => ({ ...prev, [type]: { ...draftFor(type), ...patch } }));

  const savePlan = async (type) => {
    const d = draftFor(type);
    const payload = {
      key: type,
      price: Number(d.price) || 0,
      days: Number(d.days) || PLAN_FALLBACK.days,
      trialDays: Number(d.trialDays) || 0,
      required: !!d.required,
    };
    setBusy(type);
    try {
      if (d.id) await db.updateShared('subscription_plans', d.id, payload);
      else await db.insertShared('subscription_plans', payload, type, { visibleTo: 'public' });
      showFlash(t('planSaved'));
    } catch {
      showFlash(t('error'));
    } finally {
      setBusy('');
    }
  };

  const saveInfo = async () => {
    const clean = methods
      .map((m) => ({ name: (m.name || '').trim(), number: (m.number || '').trim(), holder: (m.holder || '').trim() }))
      .filter((m) => m.name);
    setBusy('info');
    try {
      const payload = { name: 'payment-info', methods: clean, noteAr: noteAr.trim(), noteFr: noteFr.trim() };
      if (info && info.id) await db.updateShared('settings', info.id, payload);
      else await db.insertShared('settings', payload, 'payment-info', { visibleTo: 'public' });
      showFlash(t('payInfoSaved'));
    } catch {
      showFlash(t('error'));
    } finally {
      setBusy('');
    }
  };

  return (
    <div>
      <p className="mb-1 flex items-center gap-1.5 font-display text-[14px] font-extrabold text-stone-900">
        <Tags className="h-4 w-4 text-primary" />
        {t('planSettings')}
      </p>
      <p className="mb-3 text-[12px] text-stone-500">{t('planSettingsHint')}</p>

      {loading ? (
        <Loading label={t('loading')} />
      ) : (
        <div className="space-y-2">
          {PROVIDER_TYPES.map((p) => {
            const d = draftFor(p.value);
            return (
              <div key={p.value} className="rounded-2xl bg-white p-3 sand-shadow">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-[13px] font-bold text-stone-900">{t(typeLabel(p.value))}</p>
                  <button
                    onClick={() => setDraft(p.value, { required: !d.required })}
                    className={`rounded-full border px-2.5 py-1 text-[10.5px] font-bold transition ${
                      d.required
                        ? 'border-primary bg-primary/10 text-primary'
                        : 'border-stone-200 text-stone-500'
                    }`}
                  >
                    {d.required ? t('planRequired') : t('planOptional')}
                  </button>
                </div>
                <div className="mt-2 grid grid-cols-3 gap-2">
                  <div>
                    <label className="mb-1 block text-[10.5px] font-semibold text-stone-500">{t('subMonthly')}</label>
                    <input
                      type="number"
                      min="0"
                      dir="ltr"
                      value={d.price}
                      onChange={(e) => setDraft(p.value, { price: e.target.value })}
                      className="w-full rounded-lg border border-stone-200 px-2 py-2 text-[13px] outline-none focus:border-primary"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[10.5px] font-semibold text-stone-500">{t('subDaysLabel')}</label>
                    <input
                      type="number"
                      min="1"
                      dir="ltr"
                      value={d.days}
                      onChange={(e) => setDraft(p.value, { days: e.target.value })}
                      className="w-full rounded-lg border border-stone-200 px-2 py-2 text-[13px] outline-none focus:border-primary"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[10.5px] font-semibold text-stone-500">{t('trialDaysLabel')}</label>
                    <input
                      type="number"
                      min="0"
                      dir="ltr"
                      value={d.trialDays}
                      onChange={(e) => setDraft(p.value, { trialDays: e.target.value })}
                      className="w-full rounded-lg border border-stone-200 px-2 py-2 text-[13px] outline-none focus:border-primary"
                    />
                  </div>
                </div>
                <button
                  onClick={() => savePlan(p.value)}
                  disabled={busy === p.value}
                  className="mt-2 inline-flex items-center gap-1.5 rounded-lg bg-primary px-3 py-1.5 text-[11.5px] font-bold text-white disabled:opacity-50"
                >
                  <Save className="h-3.5 w-3.5" />
                  {t('save')}
                </button>
              </div>
            );
          })}
        </div>
      )}

      {/* payment instructions */}
      <div className="mt-6 rounded-2xl bg-white p-3.5 sand-shadow">
        <p className="mb-1 flex items-center gap-1.5 font-display text-[14px] font-extrabold text-stone-900">
          <CreditCard className="h-4 w-4 text-primary" />
          {t('payInfoEditor')}
        </p>
        <p className="mb-3 text-[12px] text-stone-500">{t('payInfoHint')}</p>

        {!infoInit && !info ? <Empty icon={CreditCard} title={t('noPayments')} /> : null}

        <div className="space-y-2">
          {methods.map((m, i) => (
            <div key={i} className="rounded-xl border border-stone-100 p-2.5">
              <div className="grid grid-cols-2 gap-2">
                <input
                  value={m.name || ''}
                  onChange={(e) =>
                    setMethods((prev) => prev.map((x, idx) => (idx === i ? { ...x, name: e.target.value } : x)))
                  }
                  className={inputCls}
                  placeholder={t('methodNamePh')}
                />
                <input
                  value={m.number || ''}
                  onChange={(e) =>
                    setMethods((prev) => prev.map((x, idx) => (idx === i ? { ...x, number: e.target.value } : x)))
                  }
                  className={inputCls}
                  placeholder={t('methodNumber')}
                  dir="ltr"
                />
              </div>
              <div className="mt-2 flex gap-2">
                <input
                  value={m.holder || ''}
                  onChange={(e) =>
                    setMethods((prev) => prev.map((x, idx) => (idx === i ? { ...x, holder: e.target.value } : x)))
                  }
                  className={inputCls}
                  placeholder={t('methodHolder')}
                />
                <button
                  onClick={() => setMethods((prev) => prev.filter((_, idx) => idx !== i))}
                  className="shrink-0 rounded-lg px-2 text-stone-400 hover:text-red-600"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>
          ))}
        </div>

        <button
          onClick={() => setMethods((prev) => [...prev, { name: '', number: '', holder: '' }])}
          className="mt-2 inline-flex items-center gap-1.5 rounded-lg border border-stone-200 px-2.5 py-1.5 text-[11.5px] font-bold text-stone-700"
        >
          <Plus className="h-3.5 w-3.5" />
          {t('addMethod')}
        </button>

        <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
          <div>
            <label className={labelCls}>{t('payInfoNote')} — {t('catNameAr')}</label>
            <textarea value={noteAr} onChange={(e) => setNoteAr(e.target.value)} rows={2} className={inputCls} dir="rtl" />
          </div>
          <div>
            <label className={labelCls}>{t('payInfoNote')} — {t('catNameFr')}</label>
            <textarea value={noteFr} onChange={(e) => setNoteFr(e.target.value)} rows={2} className={inputCls} dir="ltr" />
          </div>
        </div>

        <button
          onClick={saveInfo}
          disabled={busy === 'info'}
          className="mt-3 inline-flex items-center gap-1.5 rounded-xl bg-primary px-3.5 py-2.5 text-[12.5px] font-bold text-white disabled:opacity-50"
        >
          <Save className="h-4 w-4" />
          {t('save')}
        </button>
      </div>

      <Flash msg={flash} />
    </div>
  );
}
