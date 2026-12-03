import { useEffect, useRef, useState } from 'react';
import { HashRouter, Routes, Route, Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  Home as HomeIcon,
  Search,
  Plus,
  MessageCircle,
  User,
  Car,
  ShieldCheck,
  Languages,
  Settings2,
  Wrench,
  Building2,
  Sparkles,
  Store,
  Briefcase,
  Siren,
  Cog,
  ClipboardList,
} from 'lucide-react';
import { LangProvider, useLang } from './hooks/lang';
import { SessionProvider, useSession } from './hooks/useSession';
import { BusinessProvider, useBusiness } from './hooks/business';
import { Modal } from './components/UI';
import ModeBar from './components/ModeBar';

import HomePage from './pages/Home';
import Browse from './pages/Browse';
import ListingDetail from './pages/ListingDetail';
import Sell from './pages/Sell';
import Messages from './pages/Messages';
import Chat from './pages/Chat';
import Account from './pages/Account';
import MyListings from './pages/MyListings';
import Favorites from './pages/Favorites';
import Notifications from './pages/Notifications';
import Admin from './pages/Admin';
import SearchPage from './pages/Search';
import Directory from './pages/Directory';
import BusinessProfile from './pages/BusinessProfile';
import BusinessForm from './pages/BusinessForm';
import MyBusinesses from './pages/MyBusinesses';
import ServiceForm from './pages/ServiceForm';
import Subscription from './pages/Subscription';
import Parts from './pages/Parts';
import PartForm from './pages/PartForm';
import PartDetail from './pages/PartDetail';
import Requests from './pages/Requests';
import RequestNew from './pages/RequestNew';
import RequestDetail from './pages/RequestDetail';

function ScrollReset({ scrollRef }) {
  const { pathname } = useLocation();
  useEffect(() => {
    if (scrollRef.current) scrollRef.current.scrollTop = 0;
    window.scrollTo(0, 0);
  }, [pathname, scrollRef]);
  return null;
}

function Brand({ compact }) {
  const { t } = useLang();
  return (
    <Link to="/" className="flex items-center gap-2.5">
      <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary text-white shadow-sm">
        <Car className="h-5 w-5" strokeWidth={2.2} />
      </span>
      <span className="leading-tight">
        <span className="block font-display text-[15px] font-extrabold text-stone-900">{t('appName')}</span>
        {!compact ? (
          <span className="block text-[10.5px] font-medium text-stone-400">{t('tagline')}</span>
        ) : null}
      </span>
    </Link>
  );
}

function LangButton({ light }) {
  const { t, toggle } = useLang();
  return (
    <button
      onClick={toggle}
      className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[12px] font-bold transition ${
        light ? 'bg-white/15 text-white hover:bg-white/25' : 'bg-stone-100 text-stone-700 hover:bg-stone-200'
      }`}
    >
      <Languages className="h-4 w-4" strokeWidth={2} />
      {t('langOther')}
    </button>
  );
}

function AccountChip({ light }) {
  const { user, profile, signIn } = useSession();
  const { t } = useLang();
  if (!user) {
    return (
      <button
        onClick={signIn}
        className="rounded-full bg-primary px-4 py-2 text-[13px] font-bold text-white transition hover:brightness-110"
      >
        {t('signIn')}
      </button>
    );
  }
  const initial = (profile?.displayName || user.email || '?').trim().charAt(0).toUpperCase();
  return (
    <Link
      to="/account"
      className={`flex h-9 w-9 items-center justify-center rounded-full font-display text-sm font-extrabold ${
        light ? 'bg-white/20 text-white' : 'bg-primary text-white'
      }`}
    >
      {initial}
    </Link>
  );
}

const NAV = [
  { to: '/', label: 'navHome', icon: HomeIcon, end: true },
  { to: '/browse', label: 'navBrowse', icon: Search },
  { to: '/add', label: 'navAdd', icon: Plus, isAdd: true },
  { to: '/messages', label: 'navMessages', icon: MessageCircle },
  { to: '/account', label: 'navAccount', icon: User },
];

const DIR_LINKS = [
  { to: '/parts', label: 'catParts', icon: Cog },
  { to: '/requests', label: 'requestsTitle', icon: ClipboardList },
  { to: '/requests/new?type=roadside', label: 'req_roadside', icon: Siren },
  { to: '/directory/mechanics', label: 'mechanicsDir', icon: Wrench },
  { to: '/directory/garages', label: 'garagesDir', icon: Building2 },
  { to: '/directory/specialized', label: 'specializedDir', icon: Sparkles },
  { to: '/directory/dealerships', label: 'dealershipsDir', icon: Store },
];

function Sidebar() {
  const { t } = useLang();
  const { isOwner } = useSession();
  const { businesses } = useBusiness();
  return (
    <aside className="hidden w-64 shrink-0 flex-col border-e border-stone-200/80 bg-white/70 p-4 md:flex">
      <div className="px-1 py-1.5">
        <Brand />
      </div>

      <nav className="mt-5 flex flex-col gap-1">
        {NAV.filter((n) => !n.isAdd).map((n) => (
          <NavLink
            key={n.to}
            to={n.to}
            end={n.end}
            className={({ isActive }) =>
              `flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition ${
                isActive ? 'bg-primary text-white shadow-sm' : 'text-stone-600 hover:bg-stone-100'
              }`
            }
          >
            <n.icon className="h-[18px] w-[18px]" strokeWidth={2} />
            {t(n.label)}
          </NavLink>
        ))}
        <Link
          to="/sell"
          className="mt-2 flex items-center justify-center gap-2 rounded-xl bg-secondary px-3 py-2.5 text-sm font-bold text-white shadow-sm transition hover:brightness-110"
        >
          <Plus className="h-[18px] w-[18px]" strokeWidth={2.6} />
          {t('sellCar')}
        </Link>
      </nav>

      <div className="mt-4 min-h-0 flex-1 overflow-y-auto">
        <p className="px-3 pb-1.5 text-[10.5px] font-bold uppercase tracking-wider text-stone-400">
          {t('directory')}
        </p>
        <nav className="flex flex-col gap-0.5">
          {DIR_LINKS.map((d) => (
            <NavLink
              key={d.to}
              to={d.to}
              className={({ isActive }) =>
                `flex items-center gap-2.5 rounded-lg px-3 py-2 text-[12.5px] font-semibold transition ${
                  isActive ? 'bg-primary/10 text-primary' : 'text-stone-500 hover:bg-stone-100'
                }`
              }
            >
              <d.icon className="h-4 w-4" strokeWidth={2} />
              {t(d.label)}
            </NavLink>
          ))}
          <NavLink
            to="/business"
            className={({ isActive }) =>
              `mt-1 flex items-center gap-2.5 rounded-lg px-3 py-2 text-[12.5px] font-semibold transition ${
                isActive ? 'bg-primary/10 text-primary' : 'text-stone-500 hover:bg-stone-100'
              }`
            }
          >
            <Briefcase className="h-4 w-4" strokeWidth={2} />
            {t('myBusinesses')}
            {businesses.length ? (
              <span className="ms-auto rounded-full bg-stone-200 px-1.5 text-[10px] font-bold text-stone-600">
                {businesses.length}
              </span>
            ) : null}
          </NavLink>
          {isOwner ? (
            <NavLink
              to="/admin"
              className={({ isActive }) =>
                `mt-1 flex items-center gap-2.5 rounded-lg px-3 py-2 text-[12.5px] font-semibold transition ${
                  isActive ? 'bg-primary/10 text-primary' : 'text-stone-500 hover:bg-stone-100'
                }`
              }
            >
              <ShieldCheck className="h-4 w-4" strokeWidth={2} />
              {t('adminEntry')}
            </NavLink>
          ) : null}
        </nav>
      </div>

      <div className="mt-2">
        <ModeBar compact />
      </div>
      <div className="mt-2 rounded-2xl bg-stone-100/70 p-2">
        <AccountRow />
      </div>
    </aside>
  );
}

function AccountRow() {
  const { t } = useLang();
  const { user, profile, signIn } = useSession();
  if (!user) {
    return (
      <button
        onClick={signIn}
        className="w-full rounded-xl bg-primary px-3 py-2 text-[13px] font-bold text-white"
      >
        {t('signIn')}
      </button>
    );
  }
  return (
    <Link to="/account" className="flex items-center gap-2 truncate">
      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary text-xs font-extrabold text-white">
        {(profile?.displayName || user.email || '?').charAt(0).toUpperCase()}
      </span>
      <span className="min-w-0">
        <span className="block truncate text-[12.5px] font-bold text-stone-800">
          {profile?.displayName || '—'}
        </span>
        <span className="block truncate text-[11px] text-stone-500">{t('navAccount')}</span>
      </span>
    </Link>
  );
}

function AddSheet({ open, onClose }) {
  const { t } = useLang();
  const navigate = useNavigate();
  const { user } = useSession();
  const { businesses } = useBusiness();

  const go = (to) => {
    onClose();
    navigate(to);
  };

  const item = (Icon, title, sub, to, tone) => (
    <button
      onClick={() => go(to)}
      className="flex w-full items-center gap-3 rounded-2xl border border-stone-200 p-3.5 text-start transition hover:border-primary hover:bg-primary/5"
    >
      <span
        className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-white ${
          tone === 'secondary' ? 'bg-secondary' : tone === 'dark' ? 'bg-stone-900' : 'bg-primary'
        }`}
      >
        <Icon className="h-5 w-5" strokeWidth={2.2} />
      </span>
      <span className="min-w-0">
        <span className="block font-display text-[14.5px] font-bold text-stone-900">{title}</span>
        <span className="block text-[11.5px] leading-snug text-stone-500">{sub}</span>
      </span>
    </button>
  );

  return (
    <Modal open={open} onClose={onClose} title={t('navAdd')}>
      <div className="space-y-2">
        {item(Car, t('sellCar'), t('sellSub'), '/sell')}
        {item(Cog, t('addPart'), t('partsSub'), '/parts/new', 'dark')}
        {item(Siren, t('req_roadside'), t('roadsideQuickHint'), '/requests/new?type=roadside', 'secondary')}
        {user ? item(ClipboardList, t('requestNew'), t('myRequests'), '/requests/new', 'primary') : null}
        {user ? item(Building2, t('addBusiness'), t('joinProviderHint'), '/business/new', 'dark') : null}
        {user && businesses.length
          ? item(Wrench, t('publishService'), t('myServices'), '/business', 'secondary')
          : null}
        {!user ? (
          <p className="px-1 text-[11.5px] text-stone-400">{t('signInPromptBody')}</p>
        ) : null}
      </div>
      <p className="mt-3 flex items-center gap-1.5 px-1 text-[11.5px] text-stone-400">
        <Settings2 className="h-3.5 w-3.5" />
        {t('catTrucks')} · {t('catMoto')} · {t('catRental')} — {t('comingSoon')}
      </p>
    </Modal>
  );
}

function BottomNav({ onAdd }) {
  const { t } = useLang();
  const { pathname } = useLocation();
  return (
    <nav className="fixed bottom-0 left-0 right-0 z-30 border-t border-stone-200/80 bg-white/95 pb-[env(safe-area-inset-bottom,0px)] backdrop-blur md:hidden">
      <div className="flex items-stretch justify-around px-1">
        {NAV.map((n) => {
          const active = n.end ? pathname === n.to : pathname.startsWith(n.to) && n.to !== '/add';
          if (n.isAdd) {
            return (
              <button
                key={n.to}
                onClick={onAdd}
                className="flex flex-1 flex-col items-center justify-center py-1.5"
                aria-label={t('navAdd')}
              >
                <span className="-mt-5 flex h-12 w-12 items-center justify-center rounded-2xl bg-secondary text-white shadow-lg shadow-secondary/30">
                  <Plus className="h-6 w-6" strokeWidth={2.8} />
                </span>
              </button>
            );
          }
          return (
            <NavLink
              key={n.to}
              to={n.to}
              end={n.end}
              className={`flex min-w-0 flex-1 flex-col items-center gap-0.5 py-2 text-[10.5px] font-bold transition ${
                active || (n.to === '/browse' && pathname === '/browse') ? 'text-primary' : 'text-stone-400'
              }`}
            >
              <n.icon className="h-[21px] w-[21px]" strokeWidth={active ? 2.4 : 1.9} />
              {t(n.label)}
            </NavLink>
          );
        })}
      </div>
    </nav>
  );
}

function Shell() {
  const scrollRef = useRef(null);
  const { pathname } = useLocation();
  const [addOpen, setAddOpen] = useState(false);
  const isChat = pathname.startsWith('/chat/');

  return (
    <div className="flex h-full w-full bg-[rgb(var(--color-bg))]">
      <Sidebar />
      <div className="flex min-w-0 flex-1 flex-col">
        {!isChat ? (
          <header className="flex shrink-0 items-center justify-between gap-3 border-b border-stone-200/70 bg-white/80 px-4 pb-2.5 pt-[calc(env(safe-area-inset-top,0px)+0.55rem)] backdrop-blur md:hidden">
            <Brand compact />
            <div className="flex items-center gap-2">
              <LangButton />
              <AccountChip />
            </div>
          </header>
        ) : null}

        <main
          ref={scrollRef}
          className={`flex-1 min-h-0 ${isChat ? 'overflow-hidden' : 'overflow-y-auto'}`}
        >
          <ScrollReset scrollRef={scrollRef} />
          <Routes>
            <Route path="/" element={<HomePage />} />
            <Route path="/search" element={<SearchPage />} />
            <Route path="/browse" element={<Browse />} />
            <Route path="/listing/:id" element={<ListingDetail />} />
            <Route path="/sell" element={<Sell />} />
            <Route path="/sell/:id" element={<Sell />} />
            <Route path="/directory/:group" element={<Directory />} />
            <Route path="/providers/:id" element={<BusinessProfile />} />
            <Route path="/business" element={<MyBusinesses />} />
            <Route path="/business/new" element={<BusinessForm />} />
            <Route path="/business/:id/subscription" element={<Subscription />} />
            <Route path="/business/:id" element={<BusinessForm />} />
            <Route path="/business/:businessId/service/new" element={<ServiceForm />} />
            <Route path="/business/:businessId/service/:serviceId" element={<ServiceForm />} />
            <Route path="/parts" element={<Parts />} />
            <Route path="/parts/new" element={<PartForm />} />
            <Route path="/parts/:id/edit" element={<PartForm />} />
            <Route path="/part/:id" element={<PartDetail />} />
            <Route path="/requests" element={<Requests />} />
            <Route path="/requests/new" element={<RequestNew />} />
            <Route path="/requests/:id" element={<RequestDetail />} />
            <Route path="/messages" element={<Messages />} />
            <Route path="/chat/:channelId" element={<Chat />} />
            <Route path="/account" element={<Account />} />
            <Route path="/account/listings" element={<MyListings />} />
            <Route path="/favorites" element={<Favorites />} />
            <Route path="/notifications" element={<Notifications />} />
            <Route path="/admin" element={<Admin />} />
            <Route path="*" element={<HomePage />} />
          </Routes>
          {!isChat ? <div className="h-24 md:h-0" /> : null}
        </main>

        {!isChat ? <BottomNav onAdd={() => setAddOpen(true)} /> : null}
        <AddSheet open={addOpen} onClose={() => setAddOpen(false)} />
      </div>
    </div>
  );
}

export default function App() {
  return (
    <LangProvider>
      <SessionProvider>
        <BusinessProvider>
          <HashRouter>
            <Shell />
          </HashRouter>
        </BusinessProvider>
      </SessionProvider>
    </LangProvider>
  );
}
