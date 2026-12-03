import { useEffect, useState } from 'react';
import { Heart, LogIn } from 'lucide-react';
import { db } from '../lib/db';
import { useLang } from '../hooks/lang';
import { useSession } from '../hooks/useSession';
import { useFavorites } from '../hooks/useFavorites';
import ListingCard from '../components/ListingCard';
import { Empty, Loading, Flash, useFlash } from '../components/UI';

export default function Favorites() {
  const { t } = useLang();
  const { user, signIn } = useSession();
  const { rows: favRows, ids, toggle, signedIn } = useFavorites();
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [flash, showFlash] = useFlash();

  useEffect(() => {
    let alive = true;
    if (!signedIn) {
      setLoading(false);
      setRows([]);
      return;
    }
    const list = Array.from(ids);
    if (list.length === 0) {
      setRows([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    db.selectShared('listings', { id: { in: list } })
      .then((r) => {
        if (!alive) return;
        const order = new Map(list.map((id, i) => [id, i]));
        const sorted = (Array.isArray(r) ? r : []).sort(
          (a, b) => (order.get(a.id) ?? 99) - (order.get(b.id) ?? 99)
        );
        setRows(sorted);
        setLoading(false);
      })
      .catch(() => {
        if (alive) {
          setRows([]);
          setLoading(false);
        }
      });
    return () => {
      alive = false;
    };
  }, [favRows.map((f) => f.listingId).join(','), signedIn]);

  if (!user) {
    return (
      <div className="mx-auto max-w-md px-4 py-16 text-center">
        <Heart className="mx-auto mb-3 h-10 w-10 text-stone-300" />
        <p className="font-display text-lg font-bold text-stone-800">{t('signInToSave')}</p>
        <button onClick={signIn} className="mt-4 rounded-xl bg-primary px-5 py-2.5 text-sm font-bold text-white">
          {t('signIn')}
        </button>
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-5xl px-4 py-5 md:px-8">
      <h1 className="mb-4 font-display text-xl font-extrabold text-stone-900 md:text-2xl">{t('favoritesTitle')}</h1>

      {loading ? (
        <Loading label={t('loading')} />
      ) : rows.length === 0 ? (
        <Empty icon={Heart} title={t('noFavs')} hint={t('noFavsHint')} />
      ) : (
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
          {rows.map((l) => (
            <ListingCard
              key={l.id}
              listing={l}
              favorited={ids.has(l.id)}
              onToggleFav={async (id) => {
                const on = await toggle(id);
                if (on === null) showFlash(t('error'));
              }}
            />
          ))}
        </div>
      )}
      <Flash msg={flash} />
    </div>
  );
}
