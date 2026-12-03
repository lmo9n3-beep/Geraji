import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams, useSearchParams, Link } from 'react-router-dom';
import { ArrowLeft, Send, Image as ImageIcon, MoreVertical, Ban, Flag, Car, ShieldAlert } from 'lucide-react';
import { messaging } from '../lib/messaging';
import { storage } from '../lib/storage';
import { db } from '../lib/db';
import { useLang } from '../hooks/lang';
import { useSession } from '../hooks/useSession';
import { listingMark, parseMsg } from '../hooks/msgText';
import { SmartImg, Loading, Modal, Flash, useFlash, inputCls } from '../components/UI';
import { carTitle } from '../components/ListingCard';

export default function Chat() {
  const { channelId } = useParams();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const { t, money } = useLang();
  const { user, signIn } = useSession();
  const [flash, showFlash] = useFlash();

  const [msgs, setMsgs] = useState([]);
  const [other, setOther] = useState(null);
  const [loading, setLoading] = useState(true);
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [blocked, setBlocked] = useState(false);
  const [menu, setMenu] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const [reason, setReason] = useState('');
  const [listings, setListings] = useState({});
  const endRef = useRef(null);
  const greeted = useRef(false);
  const fileRef = useRef(null);

  const listingId = params.get('listing');

  // load channel meta + messages
  useEffect(() => {
    let alive = true;
    if (!user) {
      setLoading(false);
      return;
    }
    (async () => {
      try {
        const chs = await messaging.getChannels();
        const ch = (chs || []).find((c) => c.id === channelId);
        if (alive) setOther(ch?.otherUser || null);
      } catch {
        /* ignore */
      }
      try {
        const list = await messaging.getMessages(channelId);
        if (alive) setMsgs(Array.isArray(list) ? list : []);
      } catch {
        if (alive) setMsgs([]);
      }
      if (alive) setLoading(false);
    })();
    return () => {
      alive = false;
    };
  }, [channelId, user && user.id]);

  // block state
  useEffect(() => {
    let alive = true;
    if (!user || !other?.id) return;
    db.get('blocks', `${user.id}:${other.id}`)
      .then((row) => alive && setBlocked(!!row))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [user && user.id, other && other.id]);

  // realtime
  useEffect(() => {
    if (!user) return;
    const sub = messaging.onMessage(channelId, (msg) => {
      setMsgs((prev) => (prev.some((m) => m.id === msg.id) ? prev : [...prev, msg]));
    });
    return () => {
      if (sub && typeof sub.unsubscribe === 'function') sub.unsubscribe();
    };
  }, [channelId, user && user.id]);

  // listing context
  useEffect(() => {
    if (!listingId || listings[listingId]) return;
    db.getShared('listings', listingId)
      .then((row) => row && setListings((prev) => ({ ...prev, [listingId]: row })))
      .catch(() => {});
  }, [listingId, listings]);

  const ctxListing = listingId ? listings[listingId] : null;

  // auto greeting on an empty thread opened from a listing
  useEffect(() => {
    if (!user || loading || greeted.current || !listingId) return;
    if (msgs.length > 0) return;
    const l = listings[listingId];
    if (!l) return;
    greeted.current = true;
    messaging
      .send(channelId, { text: `${listingMark(listingId)} ${t('greet', { car: carTitle(l) })}` })
      .then(() => messaging.getMessages(channelId))
      .then((list) => setMsgs(Array.isArray(list) ? list : []))
      .catch(() => {});
  }, [user, loading, msgs.length, listingId, listings, channelId]);

  useEffect(() => {
    if (endRef.current) endRef.current.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [msgs.length]);

  const otherName = other?.displayName || other?.email || '—';

  const refresh = async () => {
    try {
      const list = await messaging.getMessages(channelId);
      setMsgs(Array.isArray(list) ? list : []);
    } catch {
      /* ignore */
    }
  };

  const send = async () => {
    const body = text.trim();
    if (!body || sending || blocked) return;
    setText('');
    setSending(true);
    try {
      await messaging.send(channelId, { text: body });
      await refresh();
    } catch {
      showFlash(t('error'));
    } finally {
      setSending(false);
    }
  };

  const sendImage = async (e) => {
    const file = (e.target.files || [])[0];
    e.target.value = '';
    if (!file) return;
    setSending(true);
    try {
      const { url } = await storage.upload(file, file.name);
      if (url) {
        await messaging.send(channelId, { image: url });
        await refresh();
      }
    } catch {
      showFlash(t('error'));
    } finally {
      setSending(false);
    }
  };

  const toggleBlock = async () => {
    if (!other?.id) return;
    try {
      if (blocked) {
        await db.delete('blocks', `${user.id}:${other.id}`);
        setBlocked(false);
      } else {
        await db.insert('blocks', { userId: other.id, name: otherName }, `${user.id}:${other.id}`);
        setBlocked(true);
      }
      setMenu(false);
    } catch {
      showFlash(t('error'));
    }
  };

  const submitReport = async () => {
    try {
      await db.insertShared('reports', {
        kind: 'conversation',
        otherUserId: other?.id || null,
        otherUserName: otherName,
        channelId,
        reason: reason.trim(),
        reporterId: user.id,
        handled: false,
      });
      setReportOpen(false);
      setReason('');
      setMenu(false);
      showFlash(t('reportSent'));
    } catch {
      showFlash(t('error'));
    }
  };

  if (!user) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-3 px-6 text-center">
        <ShieldAlert className="h-10 w-10 text-stone-300" />
        <p className="font-display text-lg font-bold text-stone-800">{t('signInMessages')}</p>
        <button onClick={signIn} className="rounded-xl bg-primary px-5 py-2.5 text-sm font-bold text-white">
          {t('signIn')}
        </button>
      </div>
    );
  }

  return (
    <div className="flex h-full flex-col bg-[rgb(var(--color-bg))]">
      {/* header */}
      <div className="flex shrink-0 items-center gap-2 border-b border-stone-200/80 bg-white px-2 pb-2.5 pt-[calc(env(safe-area-inset-top,0px)+0.5rem)]">
        <button
          onClick={() => navigate('/messages')}
          className="flex h-10 w-10 items-center justify-center rounded-full text-stone-600 transition hover:bg-stone-100"
        >
          <ArrowLeft className="h-5 w-5 rtl:rotate-180" />
        </button>
        <span className="flex h-9 w-9 items-center justify-center rounded-full bg-primary/10 font-display text-sm font-extrabold text-primary">
          {otherName.charAt(0).toUpperCase()}
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate font-display text-[14px] font-bold text-stone-900">{otherName}</p>
          {blocked ? <p className="text-[10.5px] font-semibold text-red-500">{t('blocked')}</p> : null}
        </div>
        <button
          onClick={() => setMenu(true)}
          className="flex h-10 w-10 items-center justify-center rounded-full text-stone-500 transition hover:bg-stone-100"
        >
          <MoreVertical className="h-5 w-5" />
        </button>
      </div>

      {/* messages */}
      <div className="min-h-0 flex-1 overflow-y-auto px-3 py-3">
        {loading ? (
          <Loading label={t('loading')} />
        ) : (
          <div className="mx-auto flex max-w-2xl flex-col gap-2">
            {msgs.map((m) => {
              const mine = m.senderId === user.id;
              const raw = typeof m.content === 'string' ? m.content : m.content?.text || '';
              const { listingId: lid, text: body } = parseMsg(raw);
              const img = typeof m.content === 'object' && m.content ? m.content.image : null;
              const l = lid ? listings[lid] : null;
              return (
                <div key={m.id} className={`flex ${mine ? 'justify-end' : 'justify-start'}`}>
                  <div
                    className={`max-w-[82%] overflow-hidden rounded-2xl text-[13.5px] leading-relaxed ${
                      mine ? 'bg-primary text-white' : 'bg-white text-stone-800 sand-shadow'
                    }`}
                  >
                    {lid ? (
                      <Link
                        to={`/listing/${lid}`}
                        className={`flex items-center gap-2 p-2 ${mine ? 'bg-black/10' : 'bg-stone-50'}`}
                      >
                        <SmartImg
                          src={l?.photos?.[0]}
                          alt=""
                          icon={Car}
                          className="h-12 w-16 shrink-0 rounded-lg"
                        />
                        <span className="min-w-0">
                          <span className="block truncate text-[11.5px] font-bold opacity-80">
                            {l ? carTitle(l) : t('aboutListing')}
                          </span>
                          <span className="block text-[12px] font-extrabold">
                            {l ? money(l.price) : ''}
                          </span>
                        </span>
                      </Link>
                    ) : null}
                    {img ? (
                      <a href={img} target="_blank" rel="noreferrer" className="block">
                        <img src={img} alt="" className="max-h-64 w-full object-cover" />
                      </a>
                    ) : null}
                    {body ? <p className="whitespace-pre-line px-3 py-2">{body}</p> : null}
                  </div>
                </div>
              );
            })}
            {msgs.length === 0 && !ctxListing ? (
              <p className="py-10 text-center text-[13px] text-stone-400">{t('typeMessage')}</p>
            ) : null}
            <div ref={endRef} />
          </div>
        )}
      </div>

      {/* listing context chip */}
      {ctxListing ? (
        <Link
          to={`/listing/${ctxListing.id}`}
          className="mx-3 mb-1 flex shrink-0 items-center gap-2 rounded-xl border border-stone-200 bg-white p-2"
        >
          <SmartImg src={ctxListing.photos?.[0]} alt="" icon={Car} className="h-9 w-12 rounded-lg" />
          <span className="min-w-0 flex-1">
            <span className="block truncate text-[11.5px] font-bold text-stone-800">{carTitle(ctxListing)}</span>
            <span className="block text-[11px] font-extrabold text-primary">{money(ctxListing.price)}</span>
          </span>
        </Link>
      ) : null}

      {/* composer */}
      <div className="shrink-0 border-t border-stone-200/80 bg-white px-2.5 pb-[calc(env(safe-area-inset-bottom,0px)+0.55rem)] pt-2.5">
        {blocked ? (
          <div className="flex items-center justify-between gap-2 rounded-xl bg-red-50 px-3 py-2.5">
            <p className="text-[12.5px] font-semibold text-red-700">{t('blocked')}</p>
            <button onClick={toggleBlock} className="rounded-lg bg-red-600 px-3 py-1.5 text-[11.5px] font-bold text-white">
              {t('unblockUser')}
            </button>
          </div>
        ) : (
          <div className="mx-auto flex max-w-2xl items-end gap-1.5">
            <button
              onClick={() => fileRef.current && fileRef.current.click()}
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-stone-500 transition hover:bg-stone-100"
            >
              <ImageIcon className="h-5 w-5" />
            </button>
            <input ref={fileRef} type="file" accept="image/*" hidden onChange={sendImage} />
            <textarea
              value={text}
              onChange={(e) => setText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  send();
                }
              }}
              rows={1}
              placeholder={t('typeMessage')}
              className="max-h-28 min-h-[40px] flex-1 resize-none rounded-2xl border border-stone-200 px-3.5 py-2.5 text-[14px] outline-none focus:border-primary"
            />
            <button
              onClick={send}
              disabled={!text.trim() || sending}
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary text-white transition disabled:opacity-40"
            >
              <Send className="h-[18px] w-[18px] rtl:-scale-x-100" />
            </button>
          </div>
        )}
      </div>

      <Modal open={menu} onClose={() => setMenu(false)} title={otherName}>
        <div className="space-y-2 pb-1">
          <button
            onClick={toggleBlock}
            className="flex w-full items-center gap-3 rounded-xl border border-stone-200 px-3.5 py-3 text-start text-[13.5px] font-bold text-stone-700 transition hover:bg-stone-50"
          >
            <Ban className="h-4 w-4 text-red-500" />
            {t(blocked ? 'unblockUser' : 'blockUser')}
          </button>
          <button
            onClick={() => {
              setMenu(false);
              setReportOpen(true);
            }}
            className="flex w-full items-center gap-3 rounded-xl border border-stone-200 px-3.5 py-3 text-start text-[13.5px] font-bold text-stone-700 transition hover:bg-stone-50"
          >
            <Flag className="h-4 w-4 text-amber-600" />
            {t('reportListing')}
          </button>
        </div>
      </Modal>

      <Modal open={reportOpen} onClose={() => setReportOpen(false)} title={t('reportListing')}>
        <textarea
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          rows={4}
          placeholder={t('reportPh')}
          className={inputCls}
        />
        <button
          onClick={submitReport}
          disabled={!reason.trim()}
          className="mt-4 w-full rounded-xl bg-secondary py-3 text-sm font-bold text-white disabled:opacity-50"
        >
          {t('reportSubmit')}
        </button>
      </Modal>

      <Flash msg={flash} />
    </div>
  );
}
