import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Loader2, ImageOff, X } from 'lucide-react';

const portalRoot = () =>
  (typeof document !== 'undefined' && document.getElementById('app-shell')) || document.body;

export const inputCls =
  'w-full rounded-xl border border-stone-200 bg-white px-3.5 py-2.5 text-[15px] text-stone-900 outline-none transition placeholder:text-stone-400 focus:border-primary focus:ring-2 focus:ring-primary/15';

export const labelCls =
  'mb-1.5 block text-[13px] font-semibold text-stone-600';

export function Spinner({ className = '' }) {
  return <Loader2 className={`animate-spin ${className}`} strokeWidth={2.2} />;
}

export function Loading({ label }) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 py-16 text-stone-400">
      <Spinner className="h-6 w-6" />
      {label ? <p className="text-sm">{label}</p> : null}
    </div>
  );
}

export function Empty({ icon: Icon, title, hint, action }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-3xl border border-dashed border-stone-200 bg-white/60 px-6 py-14 text-center">
      {Icon ? (
        <div className="mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-primary/10 text-primary">
          <Icon className="h-7 w-7" strokeWidth={1.7} />
        </div>
      ) : null}
      <p className="font-display text-lg font-bold text-stone-800">{title}</p>
      {hint ? <p className="mt-1 max-w-xs text-sm text-stone-500">{hint}</p> : null}
      {action ? <div className="mt-5">{action}</div> : null}
    </div>
  );
}

export function Modal({ open, onClose, title, children, wide }) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e) => e.key === 'Escape' && onClose && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;
  return createPortal(
    <div
      className="fixed inset-0 z-40 flex items-end justify-center bg-stone-900/45 backdrop-blur-[2px] md:items-center"
      style={{ height: 'var(--visual-height, 100dvh)' }}
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className={`flex w-full flex-col overflow-hidden rounded-t-3xl bg-white shadow-2xl md:rounded-3xl ${
          wide ? 'md:max-w-2xl' : 'md:max-w-md'
        }`}
        style={{ maxHeight: 'calc(var(--visual-height, 100dvh) - 1.5rem)' }}
      >
        {title ? (
          <div className="flex shrink-0 items-center justify-between border-b border-stone-100 px-5 py-4">
            <h3 className="font-display text-lg font-bold text-stone-900">{title}</h3>
            <button
              onClick={onClose}
              className="flex h-9 w-9 items-center justify-center rounded-full text-stone-500 transition hover:bg-stone-100"
              aria-label="close"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        ) : null}
        <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4">{children}</div>
      </div>
    </div>,
    portalRoot()
  );
}

export function useFlash() {
  const [msg, setMsg] = useState(null);
  const show = (m) => {
    setMsg(m);
    window.setTimeout(() => setMsg(null), 2800);
  };
  return [msg, show];
}

export function Flash({ msg }) {
  if (!msg) return null;
  return createPortal(
    <div className="pointer-events-none fixed inset-x-0 bottom-24 z-50 flex justify-center px-4 md:bottom-10">
      <div className="rounded-full bg-stone-900 px-5 py-2.5 text-sm font-medium text-white shadow-xl">
        {msg}
      </div>
    </div>,
    portalRoot()
  );
}

export function SmartImg({ src, alt, className = '', imgClassName = '', icon: Icon }) {
  const [state, setState] = useState(src ? 'loading' : 'error');
  useEffect(() => {
    setState(src ? 'loading' : 'error');
  }, [src]);

  if (!src || state === 'error') {
    return (
      <div
        className={`flex items-center justify-center bg-gradient-to-br from-stone-100 via-stone-50 to-emerald-50 text-stone-300 ${className}`}
      >
        {Icon ? <Icon className="h-8 w-8" strokeWidth={1.5} /> : <ImageOff className="h-8 w-8" strokeWidth={1.5} />}
      </div>
    );
  }

  return (
    <div className={`relative overflow-hidden bg-stone-100 ${className}`}>
      {state === 'loading' ? (
        <div className="absolute inset-0 flex items-center justify-center">
          <Spinner className="h-5 w-5 text-stone-400" />
        </div>
      ) : null}
      <img
        src={src}
        alt={alt || ''}
        loading="lazy"
        onLoad={() => setState('ready')}
        onError={() => setState('error')}
        className={`h-full w-full object-cover transition-opacity duration-300 ${
          state === 'ready' ? 'opacity-100' : 'opacity-0'
        } ${imgClassName}`}
      />
    </div>
  );
}

export function Badge({ children, tone = 'neutral' }) {
  const tones = {
    neutral: 'bg-stone-100 text-stone-600',
    primary: 'bg-primary text-white',
    green: 'bg-emerald-100 text-emerald-800',
    amber: 'bg-amber-100 text-amber-800',
    red: 'bg-red-100 text-red-700',
    outline: 'border border-stone-200 text-stone-600',
  };
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-bold ${tones[tone]}`}
    >
      {children}
    </span>
  );
}
