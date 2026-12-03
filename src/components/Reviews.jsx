import { useState } from 'react';
import { Star, MessageSquareQuote, Send } from 'lucide-react';
import { useLang } from '../hooks/lang';
import { useSession } from '../hooks/useSession';
import { starKeys, submitReview, replyToReview } from '../hooks/requests';
import { inputCls, Flash, useFlash } from './UI';

const LABELS = {
  quality: 'reviewQuality',
  punctuality: 'reviewPunctuality',
  service: 'reviewService',
  price: 'reviewPrice',
  overall: 'reviewOverall',
};

export function Stars({ value, size = 'h-4 w-4' }) {
  const n = Number(value) || 0;
  return (
    <span className="inline-flex items-center gap-0.5">
      {[1, 2, 3, 4, 5].map((i) => (
        <Star
          key={i}
          className={`${size} ${i <= Math.round(n) ? 'fill-amber-400 text-amber-400' : 'text-stone-300'}`}
          strokeWidth={1.8}
        />
      ))}
    </span>
  );
}

function StarInput({ value, onChange }) {
  return (
    <div className="flex items-center gap-1">
      {[1, 2, 3, 4, 5].map((i) => (
        <button key={i} type="button" onClick={() => onChange(i)} aria-label={`${i}`}>
          <Star
            className={`h-6 w-6 ${i <= value ? 'fill-amber-400 text-amber-400' : 'text-stone-300'}`}
            strokeWidth={1.8}
          />
        </button>
      ))}
    </div>
  );
}

export function ReviewForm({ req, businessId, onDone }) {
  const { t } = useLang();
  const { user } = useSession();
  const [flash, showFlash] = useFlash();
  const [stars, setStars] = useState({ quality: 0, punctuality: 0, service: 0, price: 0, overall: 0 });
  const [text, setText] = useState('');
  const [saving, setSaving] = useState(false);

  const save = async () => {
    const filled = starKeys.filter((k) => stars[k]);
    if (filled.length < starKeys.length) return showFlash(t('fillRequired'));
    setSaving(true);
    try {
      await submitReview(req, businessId, user, stars, text);
      showFlash(t('reviewThanks'));
      if (onDone) onDone();
    } catch {
      showFlash(t('error'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="rounded-2xl bg-white p-4 sand-shadow">
      <p className="mb-3 font-display text-[14px] font-extrabold text-stone-900">{t('leaveReview')}</p>
      <div className="space-y-2.5">
        {starKeys.map((k) => (
          <div key={k} className="flex items-center justify-between gap-3">
            <span className="text-[12.5px] font-semibold text-stone-700">{t(LABELS[k])}</span>
            <StarInput value={stars[k]} onChange={(v) => setStars((s) => ({ ...s, [k]: v }))} />
          </div>
        ))}
      </div>
      <textarea
        value={text}
        onChange={(e) => setText(e.target.value)}
        rows={3}
        placeholder={t('reviewTextPh')}
        className={`${inputCls} mt-3`}
      />
      <button
        onClick={save}
        disabled={saving}
        className="mt-3 w-full rounded-xl bg-primary py-2.5 text-[13px] font-bold text-white disabled:opacity-60"
      >
        {saving ? t('loading') : t('submitReview')}
      </button>
      <Flash msg={flash} />
    </div>
  );
}

export function ReviewList({ reviews, rating, count, isOwner, onReply }) {
  const { t, date } = useLang();
  if (!reviews.length) {
    return <p className="text-[12.5px] text-stone-500">{t('noReviews')}</p>;
  }
  return (
    <div className="space-y-2.5">
      <div className="flex items-center gap-2">
        <Stars value={rating} size="h-4 w-4" />
        <span className="text-[13px] font-extrabold text-stone-900">{rating || '—'}</span>
        <span className="text-[11.5px] text-stone-400">({count})</span>
      </div>
      {reviews.map((r) => (
        <div key={r.id} className="rounded-xl border border-stone-100 p-3">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <p className="truncate text-[12.5px] font-bold text-stone-900">{r.customerName || '—'}</p>
              <div className="mt-0.5 flex items-center gap-1.5">
                <Stars value={r.stars && r.stars.overall} size="h-3.5 w-3.5" />
                <span className="text-[10.5px] text-stone-400">{date(r.createdAt)}</span>
              </div>
            </div>
          </div>
          <div className="mt-1.5 flex flex-wrap gap-x-3 gap-y-0.5">
            {starKeys.map((k) => (
              <span key={k} className="text-[10.5px] font-semibold text-stone-500">
                {t(LABELS[k])}: {r.stars && r.stars[k] ? r.stars[k] : '—'}
              </span>
            ))}
          </div>
          {r.text ? <p className="mt-2 text-[12.5px] leading-relaxed text-stone-700">{r.text}</p> : null}
          {r.reply ? (
            <div className="mt-2 rounded-lg bg-stone-50 p-2.5">
              <p className="text-[10.5px] font-bold uppercase tracking-wide text-stone-400">{t('providerReply')}</p>
              <p className="text-[12px] text-stone-700">{r.reply}</p>
            </div>
          ) : isOwner && onReply ? (
            <button
              onClick={() => onReply(r)}
              className="mt-2 inline-flex items-center gap-1 text-[11.5px] font-bold text-primary"
            >
              <MessageSquareQuote className="h-3.5 w-3.5" />
              {t('replyToReview')}
            </button>
          ) : null}
        </div>
      ))}
    </div>
  );
}

export function ReplyBox({ review, biz, onDone }) {
  const { t } = useLang();
  const [flash, showFlash] = useFlash();
  const [text, setText] = useState('');
  const [saving, setSaving] = useState(false);
  const save = async () => {
    if (!text.trim()) return;
    setSaving(true);
    try {
      await replyToReview(review, biz, text);
      showFlash(t('saved'));
      if (onDone) onDone();
    } catch {
      showFlash(t('reviewOnce'));
    } finally {
      setSaving(false);
    }
  };
  return (
    <div className="mt-2">
      <textarea value={text} onChange={(e) => setText(e.target.value)} rows={3} placeholder={t('replyPh')} className={inputCls} />
      <button
        onClick={save}
        disabled={saving}
        className="mt-2 inline-flex items-center gap-1.5 rounded-xl bg-primary px-4 py-2 text-[12.5px] font-bold text-white disabled:opacity-60"
      >
        <Send className="h-3.5 w-3.5" />
        {t('save')}
      </button>
      <Flash msg={flash} />
    </div>
  );
}
