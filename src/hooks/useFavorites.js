import { useCallback, useMemo } from 'react';
import { useLive } from '../lib/useLive';
import { db } from '../lib/db';
import { useSession } from './useSession';

export function useFavorites() {
  const { user } = useSession();
  const { data } = useLive('favorites', { order: '-createdAt' });

  const rows = useMemo(() => (Array.isArray(data) ? data : []), [data]);
  const ids = useMemo(() => new Set(rows.map((r) => r.listingId)), [rows]);

  const toggle = useCallback(
    async (listingId) => {
      if (!user) return false;
      const existing = rows.find((r) => r.listingId === listingId);
      try {
        if (existing) {
          await db.delete('favorites', existing.id);
          return false;
        }
        await db.insert('favorites', { listingId }, `${user.id}:${listingId}`);
        return true;
      } catch {
        return null;
      }
    },
    [rows, user]
  );

  return { ids, rows, toggle, signedIn: !!user };
}
