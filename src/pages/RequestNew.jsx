import { useMemo, useState } from 'react';
import { useNavigate, useSearchParams, Link } from 'react-router-dom';
import {
  ArrowLeft,
  Siren,
  Wrench,
  CalendarClock,
  ClipboardCheck,
  Car as CarIcon,
  MapPin,
  Send,
  Check,
} from 'lucide-react';
import { useLiveShared } from '../lib/useLive';
import { useLang } from '../hooks/lang';
import { useSession } from '../hooks/useSession';
import { usePlans, isBizPublic } from '../hooks/subs';
import { createRequest } from '../hooks/requests';
import { SERVICE_MODES, ROADSIDE_PROBLEMS, typeLabel } from '../hooks/constants';
import { inputCls, labelCls, Flash, useFlash, Badge } from '../components/UI';

const TYPES = [
  { value: 'roadside', label: 'req_roadside', icon: Siren },
  { value: 'repair', label: 'req_repair', icon: Wrench },
  { value: 'booking', label: 'req_booking', icon: CalendarClock },
  { value: 'inspection', label: 'req_inspection', icon: ClipboardCheck },
  { value: 'inquiry', label: 'req_inquiry', icon: CarIcon },
];

export default function RequestNew() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const { t } = useLang();
  const { user, profile, signIn } = useSession();
  const { plans } = usePlans();
  const [flash, showFlash] = useFlash();

  const [type, setType] = useState(params.get('type') || 'roadside');
  const [bizId, setBizId] = useState(params.get('biz') || '');
  const [problem, setProblem] = useState('towing');
  const [mode, setMode] = useState('breakdown');
  const [make, setMake] = useState('');
  const [model, setModel] = useState('');
  const [year, setYear] = useState('');
  const [plate, setPlate] = useState('');
  const [desc, setDesc] = useState('');
  const [location, setLocation] = useState(null);
  const [locationLabel, setLocationLabel] = useState('');
  const [destination, setDestination] = useState('');
  const [date_, setDate_] = useState('');
  const [time, setTime] = useState('');
  const [phone, setPhone] = useState((profile && profile.phone) || '');
  const [locating, setLocating] = useState(false);
  const [sending, setSending] = useState(false);

  const bizQ = useLiveShared('businesses', { order: '-createdAt' });
  const providers = useMemo(
    () =>
      (Array.isArray(bizQ.data) ? bizQ.data : []).filter(
        (b) => b.status === 'active' && isBizPublic(b, plans) && (!user || b.ownerId !== user.id)
      ),
    [bizQ.data, plans, user]
  );

  const chosen = providers.find((b) => b.id === bizId) || null;
  const needsProvider = type !== 'roadside';

  if (!user) {
    return (
      <div className="mx-auto max-w-md px-4 py-16 text-center">
        <Siren className="mx-auto mb-3 h-10 w-10 text-stone-300" />
        <p className="font-display text-lg font-bold text-stone-800">{t('requestNew')}</p>
        <button onClick={signIn} className="mt-4 rounded-xl bg-primary px-5 py-2.5 text-sm font-bold text-white">
          {t('signIn')}
        </button>
      </div>
    );
  }

  const locate = () => {
    if (!navigator.geolocation) return showFlash(t('locationFailed'));
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocation({ lat: pos.coords.latitude, lng: pos.coords.longitude });
        setLocating(false);
        showFlash(t('locationSet'));
      },
      () => {
        setLocating(false);
        showFlash(t('locationFailed'));
      },
      { enableHighAccuracy: true, timeout: 12000 }
    );
  };

  const submit = async () => {
    if (needsProvider && !chosen) return showFlash(t('chooseProvider'));
    if (type === 'roadside' && !location && !locationLabel.trim()) return showFlash(t('fillRequired'));
    if (!desc.trim()) return showFlash(t('fillRequired'));
    setSending(true);
    try {
      const row = {
        type,
        customerId: user.id,
        customerName: (profile && profile.displayName) || user.email || '',
        customerPhone: phone.trim(),
        providerId: chosen ? chosen.id : '',
        providerOwnerId: chosen ? chosen.ownerId : '',
        providerName: chosen ? chosen.name : '',
        problem: type === 'roadside' ? problem : '',
        serviceMode: type === 'booking' || type === 'repair' ? mode : '',
        vehicle: { make: make.trim(), model: model.trim(), year: year.trim(), plate: plate.trim() },
        description: desc.trim(),
        location,
        locationLabel: locationLabel.trim(),
        destination: destination.trim(),
        slotAt: date_ && time ? new Date(`${date_}T${time}`).toISOString() : '',
        price: 0,
      };
      const res = await createRequest(row);
      showFlash(t('requestSentMsg', { n: row.type === 'roadside' ? '…' : '' }));
      navigate(`/requests/${res.id}`);
    } catch {
      showFlash(t('error'));
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="mx-auto w-full max-w-2xl px-4 py-4 pb-24 md:px-8 md:py-6">
      <button onClick={() => navigate(-1)} className="mb-3 inline-flex items-center gap-1.5 text-[13px] font-bold text-stone-500">
        <ArrowLeft className="h-4 w-4 rtl:rotate-180" />
        {t('back')}
      </button>

      <h1 className="mb-4 font-display text-xl font-extrabold text-stone-900">{t('requestNew')}</h1>

      <div className="mb-4 grid grid-cols-2 gap-2 sm:grid-cols-3">
        {TYPES.map((x) => {
          const on = type === x.value;
          return (
            <button
              key={x.value}
              onClick={() => setType(x.value)}
              className={`flex items-center gap-2 rounded-2xl border p-3 text-start transition ${
                on ? 'border-primary bg-primary/5' : 'border-stone-200 bg-white'
              }`}
            >
              <x.icon className={`h-4 w-4 shrink-0 ${on ? 'text-primary' : 'text-stone-400'}`} />
              <span className={`text-[12px] font-bold leading-tight ${on ? 'text-primary' : 'text-stone-700'}`}>
                {t(x.label)}
              </span>
            </button>
          );
        })}
      </div>

      <div className="space-y-3 rounded-2xl bg-white p-4 sand-shadow">
        {type === 'roadside' ? (
          <div>
            <label className={labelCls}>{t('problemType')}</label>
            <div className="flex flex-wrap gap-1.5">
              {ROADSIDE_PROBLEMS.map((p) => (
                <button
                  key={p.value}
                  onClick={() => setProblem(p.value)}
                  className={`rounded-full px-3 py-1.5 text-[11.5px] font-bold transition ${
                    problem === p.value ? 'bg-secondary text-white' : 'bg-stone-100 text-stone-600'
                  }`}
                >
                  {t(p.label)}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div>
            <label className={labelCls}>{t('chooseProvider')}</label>
            {providers.length === 0 ? (
              <p className="rounded-xl bg-stone-100 px-3 py-2.5 text-[12px] text-stone-600">{t('noProvidersInArea')}</p>
            ) : (
              <div className="max-h-56 space-y-1.5 overflow-y-auto">
                {providers.map((b) => {
                  const on = b.id === bizId;
                  return (
                    <button
                      key={b.id}
                      onClick={() => setBizId(b.id)}
                      className={`flex w-full items-center gap-2.5 rounded-xl border px-3 py-2.5 text-start ${
                        on ? 'border-primary bg-primary/5' : 'border-stone-200'
                      }`}
                    >
                      <span className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md border ${on ? 'border-primary bg-primary text-white' : 'border-stone-300'}`}>
                        {on ? <Check className="h-3.5 w-3.5" /> : null}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[13px] font-bold text-stone-800">{b.name}</span>
                        <span className="block truncate text-[11px] text-stone-500">{t(typeLabel(b.type))}</span>
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
            {chosen ? (
              <Link to={`/providers/${chosen.id}`} className="mt-1.5 inline-block text-[11.5px] font-bold text-primary">
                {t('viewProfile')}
              </Link>
            ) : null}
          </div>
        )}

        {type === 'repair' || type === 'booking' || type === 'inspection' ? (
          <div>
            <label className={labelCls}>{t('serviceMode')}</label>
            <div className="grid grid-cols-3 gap-1.5">
              {SERVICE_MODES.map((m) => (
                <button
                  key={m.value}
                  onClick={() => setMode(m.value)}
                  className={`rounded-xl py-2 text-[11.5px] font-bold ${
                    mode === m.value ? 'bg-primary text-white' : 'bg-stone-100 text-stone-600'
                  }`}
                >
                  {t(m.label)}
                </button>
              ))}
            </div>
          </div>
        ) : null}

        {type === 'booking' ? (
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className={labelCls}>{t('preferredDate')}</label>
              <input type="date" value={date_} onChange={(e) => setDate_(e.target.value)} className={inputCls} dir="ltr" />
            </div>
            <div>
              <label className={labelCls}>{t('preferredTime')}</label>
              <input type="time" value={time} onChange={(e) => setTime(e.target.value)} className={inputCls} dir="ltr" />
            </div>
          </div>
        ) : null}

        <div>
          <label className={labelCls}>{t('vehicleInfo')}</label>
          <div className="grid grid-cols-2 gap-2">
            <input value={make} onChange={(e) => setMake(e.target.value)} placeholder={t('make')} className={inputCls} />
            <input value={model} onChange={(e) => setModel(e.target.value)} placeholder={t('model')} className={inputCls} />
            <input value={year} onChange={(e) => setYear(e.target.value)} placeholder={t('year')} inputMode="numeric" className={inputCls} dir="ltr" />
            <input value={plate} onChange={(e) => setPlate(e.target.value)} placeholder={t('plate')} className={inputCls} dir="ltr" />
          </div>
        </div>

        <div>
          <label className={labelCls}>{t('describeNeed')}</label>
          <textarea value={desc} onChange={(e) => setDesc(e.target.value)} rows={4} placeholder={t('describeNeedPh')} className={inputCls} />
        </div>

        <div>
          <div className="mb-1.5 flex items-center justify-between">
            <label className={`${labelCls} mb-0`}>{t('locationLabel')}</label>
            <button onClick={locate} className="inline-flex items-center gap-1 text-[11.5px] font-bold text-primary">
              <MapPin className="h-3.5 w-3.5" />
              {locating ? t('locating') : location ? t('locationSet') : t('useMyLocation')}
            </button>
          </div>
          <input
            value={locationLabel}
            onChange={(e) => setLocationLabel(e.target.value)}
            placeholder={t('locationPh')}
            className={inputCls}
          />
          {location ? (
            <a
              href={`https://www.google.com/maps?q=${location.lat},${location.lng}`}
              target="_blank"
              rel="noreferrer"
              className="mt-1.5 inline-flex items-center gap-1.5 rounded-lg bg-primary/10 px-2.5 py-1.5 text-[11px] font-bold text-primary"
            >
              <MapPin className="h-3.5 w-3.5" />
              {location.lat.toFixed(4)}, {location.lng.toFixed(4)}
            </a>
          ) : null}
        </div>

        {type === 'roadside' && problem === 'towing' ? (
          <div>
            <label className={labelCls}>{t('towingDestination')}</label>
            <input value={destination} onChange={(e) => setDestination(e.target.value)} placeholder={t('destinationPh')} className={inputCls} />
          </div>
        ) : null}

        <div>
          <label className={labelCls}>{t('phone')}</label>
          <input value={phone} onChange={(e) => setPhone(e.target.value)} className={inputCls} dir="ltr" placeholder="+222 ..." />
        </div>

        {type === 'roadside' ? (
          <Badge tone="amber">{t('noPricesGuaranteed')}</Badge>
        ) : null}

        <button
          onClick={submit}
          disabled={sending}
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-secondary py-3 text-sm font-bold text-white disabled:opacity-60"
        >
          <Send className="h-4 w-4" />
          {sending ? t('loading') : t('sendRequest')}
        </button>
      </div>
      <Flash msg={flash} />
    </div>
  );
}
