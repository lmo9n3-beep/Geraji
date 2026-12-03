import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { auth } from '../lib/auth';
import { db } from '../lib/db';

const SessionCtx = createContext(null);

async function loadOrCreateProfile(user) {
  if (!user) return null;
  let row = null;
  try {
    row = await db.getShared('profiles', user.id);
  } catch {
    row = null;
  }
  if (!row) {
    try {
      row = await db.upsertShared(
        'profiles',
        {
          userId: user.id,
          displayName: user.displayName || (user.email ? String(user.email).split('@')[0] : ''),
          email: user.email || '',
          phone: '',
          status: 'active',
        },
        user.id
      );
    } catch {
      row = null;
    }
  }
  return row;
}

export function SessionProvider({ children }) {
  const [user, setUser] = useState(() => auth.getCurrentUser());
  const [isOwner, setIsOwner] = useState(() => {
    try {
      return !!auth.isAppOwner();
    } catch {
      return false;
    }
  });
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let alive = true;
    const unsub = auth.onAuthChange((u) => {
      if (!alive) return;
      setUser(u || null);
      try {
        setIsOwner(!!auth.isAppOwner());
      } catch {
        setIsOwner(false);
      }
    });
    return () => {
      alive = false;
      if (typeof unsub === 'function') unsub();
    };
  }, []);

  useEffect(() => {
    let alive = true;
    if (!user) {
      setProfile(null);
      setLoading(false);
      return;
    }
    setLoading(true);
    loadOrCreateProfile(user).then((row) => {
      if (!alive) return;
      setProfile(row);
      setLoading(false);
    });
    return () => {
      alive = false;
    };
  }, [user && user.id]);

  const refreshProfile = useCallback(async () => {
    if (!user) return null;
    const row = await loadOrCreateProfile(user);
    setProfile(row);
    return row;
  }, [user && user.id]);

  const signIn = useCallback(async () => {
    try {
      const u = await auth.signIn();
      if (u) setUser(u);
      return u;
    } catch {
      return null;
    }
  }, []);

  const value = useMemo(
    () => ({ user, isOwner, profile, setProfile, loading, refreshProfile, signIn }),
    [user, isOwner, profile, loading, refreshProfile, signIn]
  );

  return <SessionCtx.Provider value={value}>{children}</SessionCtx.Provider>;
}

export function useSession() {
  const ctx = useContext(SessionCtx);
  if (!ctx) throw new Error('useSession outside provider');
  return ctx;
}
