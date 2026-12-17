import { useEffect, useState } from 'react';
import {
  BoltOutlineIcon as Bolt, ChatRoundLineOutlineIcon as Chat, HamburgerMenuOutlineIcon as Menu, LogoutOutlineIcon as Out, SettingsOutlineIcon as Settings,
  SidebarMinimalisticOutlineIcon as Toggle, UserOutlineIcon as Person,
} from '@solar-icons/react';
import { useAuth } from '../contexts/AuthContext';
import { PLANS, type PlanName } from '../lib/tracker';

export type Tab = 'accounts' | 'chat' | 'settings' | 'upgrade';
const KEY = 'chumoku_sidebar_collapsed';
const kept = () => { try { return localStorage.getItem(KEY) === '1'; } catch { return false; } };

// The left side on a wide screen. Closed it is the icons alone, in the places
// they already had, so nothing jumps while it moves. On a phone the same panel
// slides in from behind the menu button.
export function Rail({ at, here, plan }: { at: Tab; here: string; plan: PlanName | null }) {
  const { user, signOut } = useAuth();
  const [closed, setClosed] = useState(kept);
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (!open) return;
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('keydown', esc);
    return () => document.removeEventListener('keydown', esc);
  }, [open]);
  useEffect(() => { try { localStorage.setItem(KEY, closed ? '1' : '0'); } catch { /* private mode */ } }, [closed]);
  const email = user?.email ?? '', name = closed ? 'Show sidebar' : 'Hide sidebar';
  const link = (tab: Tab, href: string, label: string, icon: React.ReactNode) => (
    <a href={href} className="rail-link" title={closed ? label : undefined} aria-current={at === tab ? 'page' : undefined}>{icon}<span>{label}</span></a>
  );
  return (
    <>
      <header className="topbar">
        <button type="button" className="icon-btn" onClick={() => setOpen(true)} aria-label="Menu" aria-expanded={open}><Menu className="w-5 h-5" /></button>
        <a href="#/" className="rail-brand"><img src="/chumoku-mark.png" alt="" /><span>Chumoku</span></a>
      </header>
      <div className="rail-back" data-open={open} onClick={() => setOpen(false)} />
      <aside className="rail" data-closed={closed} data-open={open} onClick={e => { if ((e.target as Element).closest('a')) setOpen(false); }}>
        <a href="#/" className="rail-brand" title="Chumoku"><img src="/chumoku-mark.png" alt="" /><span>Chumoku</span></a>
        <nav aria-label="Main" className="flex-1">
          {link('accounts', here, 'Accounts', <Person />)}
          {link('chat', '#/chat', 'Chat', <Chat />)}
        </nav>
        <nav aria-label="More">
          {plan !== 'unlimited' && <a href="#/upgrade" className="rail-link rail-up" title={closed ? 'Upgrade' : undefined} aria-current={at === 'upgrade' ? 'page' : undefined}><Bolt /><span>Upgrade</span></a>}
          {link('settings', '#/settings', 'Settings', <Settings />)}
        </nav>
        <div className="rail-me">
          <a href="#/settings" title={email}><i>{email.slice(0, 1).toUpperCase()}</i><span><b>{email}</b>{plan ? PLANS[plan].label : '\u00a0'}</span></a>
          <button type="button" className="icon-btn" onClick={() => signOut()} aria-label="Sign out" title="Sign out" tabIndex={closed ? -1 : 0}><Out className="w-4 h-4" /></button>
        </div>
      </aside>
      <button type="button" className="rail-toggle icon-btn" data-closed={closed} onClick={() => setClosed(c => !c)} aria-label={name} title={name}><Toggle className="w-4 h-4" /></button>
    </>
  );
}
