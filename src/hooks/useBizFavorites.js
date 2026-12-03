import { useCallback, useMemo } from 'react';
import { useLive } from '../lib/useLive';
import { db } from '../lib/db';
import { useSession } from './useSession';

export function useBizFavorites() {
  const { user } = useSession();
  const { data } = useLive('business_favorites', { order: '-createdAt' });
  const rows = useMemo(() => (Array.isArray(data) ? data : []), [data]);
  const ids = useMemo(() => new Set(rows.map((r) => r.businessId)), [rows]);

  const toggle = useCallback(
    async (businessId) => {
      if (!user) return false;
      const existing = rows.find((r) => r.businessId === businessId);
      try {
        if (existing) {
          await db.delete('business_favorites', existing.id);
          return false;
        }
        await db.insert('business_favorites', { businessId }, `${user.id}:${businessId}`);
        return true;
      } catch {
        return null;
      }
    },
    [rows, user]
  );

  return { ids, rows, toggle, signedIn: !!user };
}
