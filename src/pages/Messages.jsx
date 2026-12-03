import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { MessageCircle, LogIn, ChevronRight, Ban } from 'lucide-react';
import { messaging } from '../lib/messaging';
import { db } from '../lib/db';
import { useLang } from '../hooks/lang';
import { useSession } from '../hooks/useSession';
import { previewOf } from '../hooks/msgText';
import { Empty, Loading } from '../components/UI';

export default function Messages() {
  const { t, date } = useLang();
  const { user, signIn } = useSession();
  const [channels, setChannels] = useState([]);
  const [blocked, setBlocked] = useState(new Set());
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let alive = true;
    if (!user) {
      setLoading(false);
      return;
    }
    setLoading(true);
    Promise.all([
      messaging.getChannels().catch(() => []),
      db.select('blocks').catch(() => []),
    ]).then(([chs, blocks]) => {
      if (!alive) return;
      setChannels(Array.isArray(chs) ? chs : []);
      setBlocked(new Set((blocks || []).map((b) => b.userId)));
      setLoading(false);
    });
    return () => {
      alive = false;
    };
  }, [user && user.id]);

  if (!user) {
    return (
      <div className="mx-auto max-w-md px-4 py-16 text-center">
        <MessageCircle className="mx-auto mb-3 h-10 w-10 text-stone-300" />
        <p className="font-display text-lg font-bold text-stone-800">{t('signInMessages')}</p>
        <button onClick={signIn} className="mt-4 rounded-xl bg-primary px-5 py-2.5 text-sm font-bold text-white">
          {t('signIn')}
        </button>
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-5 md:px-8">
      <h1 className="mb-4 font-display text-xl font-extrabold text-stone-900 md:text-2xl">{t('msgTitle')}</h1>

      {loading ? (
        <Loading label={t('loading')} />
      ) : channels.length === 0 ? (
        <Empty icon={MessageCircle} title={t('noConvos')} hint={t('noConvosHint')} />
      ) : (
        <div className="space-y-2">
          {channels.map((ch) => {
            const other = ch.otherUser || {};
            const name = other.displayName || other.email || ch.name || '—';
            const isBlocked = blocked.has(other.id);
            const prev = previewOf(ch.lastMessage);
            return (
              <Link
                key={ch.id}
                to={`/chat/${ch.id}`}
                className="flex items-center gap-3 rounded-2xl bg-white p-3 sand-shadow transition hover:bg-stone-50"
              >
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-primary/10 font-display text-base font-extrabold text-primary">
                  {name.charAt(0).toUpperCase()}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex items-center justify-between gap-2">
                    <span className="truncate font-display text-[14px] font-bold text-stone-900">{name}</span>
                    <span className="shrink-0 text-[10.5px] font-semibold text-stone-400">
                      {ch.lastMessage ? date(ch.lastMessage.createdAt) : ''}
                    </span>
                  </span>
                  <span className="mt-0.5 flex items-center gap-1.5 truncate text-[12.5px] text-stone-500">
                    {isBlocked ? <Ban className="h-3.5 w-3.5 text-red-400" /> : null}
                    <span className="truncate">{isBlocked ? t('blocked') : prev || '—'}</span>
                  </span>
                </span>
                <ChevronRight className="h-4 w-4 shrink-0 text-stone-300 rtl:rotate-180" />
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
