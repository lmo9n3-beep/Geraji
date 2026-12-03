import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useLiveShared } from '../lib/useLive';
import { useSession } from './useSession';

const Ctx = createContext(null);
const MODE_KEY = 'ss_mode';
const BIZ_KEY = 'ss_business';

function readStored(key, fallback) {
  try {
    const v = localStorage.getItem(key);
    return v == null ? fallback : v;
  } catch {
    return fallback;
  }
}

export function BusinessProvider({ children }) {
  const { user } = useSession();
  const [mode, setModeState] = useState(() => (readStored(MODE_KEY, 'personal') === 'business' ? 'business' : 'personal'));
  const [activeId, setActiveIdState] = useState(() => readStored(BIZ_KEY, ''));
  const [saving, setSaving] = useState(false);

  const { data, loading, refetch } = useLiveShared('businesses', {
    order: '-createdAt',
    filters: { ownerId: user ? user.id : 'no-session' },
  });

  const businesses = useMemo(() => (Array.isArray(data) ? data : []), [data]);

  const activeBusiness = useMemo(() => {
    if (!businesses.length) return null;
    return businesses.find((b) => b.id === activeId) || businesses[0];
  }, [businesses, activeId]);

  useEffect(() => {
    if (activeBusiness && activeBusiness.id !== activeId) setActiveIdState(activeBusiness.id);
  }, [activeBusiness && activeBusiness.id]);

  const setActiveId = useCallback((id) => {
    setActiveIdState(id);
    try {
      localStorage.setItem(BIZ_KEY, id);
    } catch {
      /* ignore */
    }
  }, []);

  const setMode = useCallback(
    (next) => {
      const value = next === 'business' ? 'business' : 'personal';
      setModeState(value);
      try {
        localStorage.setItem(MODE_KEY, value);
      } catch {
        /* ignore */
      }
    },
    []
  );

  // Business mode only makes sense while the person owns at least one profile.
  useEffect(() => {
    if (mode === 'business' && !loading && businesses.length === 0) setMode('personal');
  }, [mode, loading, businesses.length, setMode]);

  const value = useMemo(
    () => ({
      businesses,
      loading,
      refresh: refetch,
      saving,
      setSaving,
      mode,
      setMode,
      activeBusiness,
      activeId: activeBusiness ? activeBusiness.id : '',
      setActiveId,
      isBusiness: mode === 'business' && !!activeBusiness,
      activeBusinessId: mode === 'business' && activeBusiness ? activeBusiness.id : '',
    }),
    [businesses, loading, refetch, saving, mode, setMode, activeBusiness, setActiveId]
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useBusiness() {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error('useBusiness outside provider');
  return ctx;
}
