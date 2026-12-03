import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Car, Plus, Pencil, PauseCircle, PlayCircle, CheckCircle2, RefreshCw, Trash2, LogIn } from 'lucide-react';
import { db } from '../lib/db';
import { useLiveShared } from '../lib/useLive';
import { useLang } from '../hooks/lang';
import { useSession } from '../hooks/useSession';
import { STATUS_LABELS, daysLeft, expiryDate } from '../hooks/constants';
import { SmartImg, Empty, Loading, Modal, Flash, useFlash, Badge } from '../components/UI';
import { carTitle } from '../components/ListingCard';

const TONE = {
  active: 'green',
  paused: 'amber',
  sold: 'red',
  hidden: 'neutral',
  pending: 'amber',
};

export default function MyListings() {
  const { t, money } = useLang();
  const navigate = useNavigate();
  const { user, signIn } = useSession();
  const { data, loading } = useLiveShared('listings', {
    filters: user ? { sellerId: user.id } : { sellerId: '__none__' },
    order: '-createdAt',
  });
  const [flash, showFlash] = useFlash();
  const [toDelete, setToDelete] = useState(null);
  const [busy, setBusy] = useState(false);

  const rows = Array.isArray(data) ? data : [];

  if (!user) {
    return (
      <div className="mx-auto max-w-md px-4 py-16 text-center">
        <LogIn className="mx-auto mb-3 h-10 w-10 text-stone-300" />
        <p className="font-display text-lg font-bold text-stone-800">{t('signInPrompt')}</p>
        <button onClick={signIn} className="mt-4 rounded-xl bg-primary px-5 py-2.5 text-sm font-bold text-white">
          {t('signIn')}
        </button>
      </div>
    );
  }

  const act = async (fn, msg) => {
    setBusy(true);
    try {
      await fn();
      if (msg) showFlash(msg);
    } catch {
      showFlash(t('error'));
    } finally {
      setBusy(false);
    }
  };

  const renew = (l) =>
    act(() => db.updateShared('listings', l.id, { expiresAt: expiryDate(), status: 'active' }), t('updated'));

  const remove = async () => {
    if (!toDelete) return;
    setBusy(true);
    try {
      await db.deleteShared('listings', toDelete.id);
      setToDelete(null);
    } catch {
      showFlash(t('error'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto w-full max-w-4xl px-4 py-5 md:px-8">
      <div className="mb-4 flex items-center justify-between">
        <h1 className="font-display text-xl font-extrabold text-stone-900 md:text-2xl">{t('myListings')}</h1>
        <Link
          to="/sell"
          className="inline-flex items-center gap-1.5 rounded-xl bg-secondary px-3.5 py-2 text-[12.5px] font-bold text-white"
        >
          <Plus className="h-4 w-4" strokeWidth={2.6} />
          {t('sellCar')}
        </Link>
      </div>

      {loading ? (
        <Loading label={t('loading')} />
      ) : rows.length === 0 ? (
        <Empty
          icon={Car}
          title={t('noAds')}
          hint={t('noAdsHint')}
          action={
            <Link to="/sell" className="rounded-xl bg-primary px-4 py-2.5 text-[13px] font-bold text-white">
              {t('sellCar')}
            </Link>
          }
        />
      ) : (
        <div className="space-y-2.5">
          {rows.map((l) => {
            const d = daysLeft(l.expiresAt);
            return (
              <div key={l.id} className="rounded-2xl bg-white p-3 sand-shadow">
                <div className="flex gap-3">
                  <Link to={`/listing/${l.id}`} className="shrink-0">
                    <SmartImg src={(l.photos || [])[0]} alt="" icon={Car} className="h-[74px] w-[96px] rounded-xl" />
                  </Link>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-2">
                      <Link to={`/listing/${l.id}`} className="min-w-0">
                        <p className="truncate font-display text-[14.5px] font-bold text-stone-900">
                          {carTitle(l)}
                        </p>
                        <p className="font-display text-[13.5px] font-extrabold text-primary">{money(l.price)}</p>
                      </Link>
                      <Badge tone={TONE[l.status] || 'neutral'}>{t(STATUS_LABELS[l.status] || 'statusActive')}</Badge>
                    </div>
                    <p className="mt-0.5 text-[11px] font-semibold text-stone-400">
                      {d === null
                        ? ''
                        : d > 0
                        ? t('expiresIn', { n: d })
                        : t('expired')}
                    </p>
                  </div>
                </div>

                <div className="mt-2.5 flex flex-wrap gap-1.5 border-t border-stone-100 pt-2.5">
                  <ActionBtn icon={Pencil} onClick={() => navigate(`/sell/${l.id}`)} disabled={busy}>
                    {t('editListing')}
                  </ActionBtn>
                  {l.status === 'active' ? (
                    <ActionBtn
                      icon={PauseCircle}
                      onClick={() => act(() => db.updateShared('listings', l.id, { status: 'paused' }), t('updated'))}
                      disabled={busy}
                    >
                      {t('pause')}
                    </ActionBtn>
                  ) : null}
                  {l.status === 'paused' || l.status === 'hidden' ? (
                    <ActionBtn
                      icon={PlayCircle}
                      onClick={() => act(() => db.updateShared('listings', l.id, { status: 'active' }), t('updated'))}
                      disabled={busy}
                    >
                      {t('reactivate')}
                    </ActionBtn>
                  ) : null}
                  {l.status !== 'sold' ? (
                    <ActionBtn
                      icon={CheckCircle2}
                      onClick={() => act(() => db.updateShared('listings', l.id, { status: 'sold' }), t('updated'))}
                      disabled={busy}
                    >
                      {t('markSold')}
                    </ActionBtn>
                  ) : null}
                  <ActionBtn icon={RefreshCw} onClick={() => renew(l)} disabled={busy}>
                    {t('renew')}
                  </ActionBtn>
                  <ActionBtn icon={Trash2} onClick={() => setToDelete(l)} disabled={busy} danger>
                    {t('deleteListing')}
                  </ActionBtn>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <Modal open={!!toDelete} onClose={() => setToDelete(null)} title={t('deleteListing')}>
        <p className="text-sm text-stone-600">{t('confirmDelete')}</p>
        <div className="mt-5 flex gap-2">
          <button
            onClick={() => setToDelete(null)}
            className="flex-1 rounded-xl border border-stone-200 py-3 text-sm font-bold text-stone-600"
          >
            {t('cancel')}
          </button>
          <button
            onClick={remove}
            disabled={busy}
            className="flex-1 rounded-xl bg-red-600 py-3 text-sm font-bold text-white disabled:opacity-60"
          >
            {t('deleteListing')}
          </button>
        </div>
      </Modal>

      <Flash msg={flash} />
    </div>
  );
}

function ActionBtn({ icon: Icon, children, onClick, disabled, danger }) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-[11.5px] font-bold transition disabled:opacity-40 ${
        danger ? 'text-red-600 hover:bg-red-50' : 'text-stone-600 hover:bg-stone-100'
      }`}
    >
      <Icon className="h-3.5 w-3.5" strokeWidth={2.1} />
      {children}
    </button>
  );
}
