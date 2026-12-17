import { useEffect, useState, useRef } from 'react';
import {
  AltArrowDownOutlineIcon as ChevronDown, AltArrowRightOutlineIcon as ChevronRight, CloseCircleOutlineIcon as X,
  HamburgerMenuOutlineIcon as Menu, LetterOutlineIcon as Mail,
} from '@solar-icons/react';
import { DISCORD_URL, SELLING, SUPPORT_EMAIL } from '../lib/brand';
import { CARD, drawRecap } from '../lib/cards';
import { DEMO_ACCOUNTS, DEMO_ANSWER, DEMO_DATE, DEMO_QUESTION } from '../lib/demo';
import { FAQS } from '../lib/faq';
import { NETWORKS, NETWORK_IDS, PLANS, type Board } from '../lib/tracker';
import { PENDING_ADD_KEY } from '../lib/intents';
import { Prose } from './Prose';
import { AuthModal } from './AuthModal';
import { BoardTable } from './BoardView';
import { Claude, Codex } from './BrandIcons';
import { NetworkIcon } from './NetworkIcon';
import { Seg } from './Page';
import { Plans } from './Plans';
import { Medal } from './Share';

// One column and one gutter, the same pair the app uses.
const SECTION = 'w-full max-w-5xl mx-auto px-5 sm:px-8';
const NONE = new Set<string>();

// Kept in step with the sameAs array in index.html - the two are one claim
// made from two ends, and a profile in only one of them is half a signal.
const SOCIALS = [
  { label: 'YouTube', href: 'https://www.youtube.com/@chumokuhq' },
  { label: 'Instagram', href: 'https://www.instagram.com/chumokuhq/' },
  { label: 'TikTok', href: 'https://www.tiktok.com/@chumokuhq' },
];
const navLinks = [{ label: 'Chat', id: 'chat' }, { label: 'Share', id: 'share' }, { label: 'Claude and Codex', id: 'claude' }, ...(SELLING ? [{ label: 'Pricing', id: 'pricing' }] : []), { label: 'FAQ', id: 'faq' }];

export function LandingPage() {
  const [authModal, setAuthModal] = useState<null | 'login' | 'signup'>(null);
  const [accounts, setAccounts] = useState('');
  const [mobileMenu, setMobileMenu] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  // The page scrolls in a div, not the window, so anchor hrefs would jump the
  // wrong box.
  const scrollTo = (id: string) => {
    setMobileMenu(false);
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  // What was typed waits in the browser and is in the add field after sign-up.
  const start = (e: React.FormEvent) => {
    e.preventDefault();
    try { if (accounts.trim()) localStorage.setItem(PENDING_ADD_KEY, accounts.trim().slice(0, 2000)); } catch { /* private mode */ }
    setAuthModal('signup');
  };

  return (
    <div className="relative" style={{ background: 'var(--bg-app)', color: 'var(--text)', height: '100dvh' }}>
      <div ref={scrollRef} className="relative h-full overflow-y-auto overflow-x-hidden">

        {/* ── Nav ─────────────────────────────────────────────────────────── */}
        <nav
          className="sticky top-0 z-40 w-full"
          style={{ background: 'rgba(10,10,11,0.78)', backdropFilter: 'blur(16px)', WebkitBackdropFilter: 'blur(16px)', borderBottom: '1px solid var(--line)' }}
        >
          <div className={`${SECTION} flex items-center gap-4 py-3.5`}>
            <button
              onClick={() => scrollRef.current?.scrollTo({ top: 0, behavior: 'smooth' })}
              className="flex items-center gap-2 font-black uppercase tracking-[0.14em] text-[14px] whitespace-nowrap"
              style={{ color: 'var(--text)' }}
            >
              <img src="/chumoku-mark.png" alt="" className="h-[14px] w-auto flex-shrink-0" />
              Chumoku
            </button>

            <div className="hidden md:flex items-center gap-1 ml-6">
              {navLinks.map(link => (
                <button
                  key={link.label}
                  onClick={() => scrollTo(link.id)}
                  className="px-2.5 py-1.5 text-[13px] transition-colors hover:text-[var(--text)]"
                  style={{ color: 'var(--text-muted)' }}
                >
                  {link.label}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-1.5 ml-auto">
              <button
                onClick={() => setAuthModal('login')}
                className="hidden sm:inline-flex px-3 py-1.5 text-[13px] transition-colors hover:text-[var(--text)]"
                style={{ color: 'var(--text-muted)' }}
              >
                Sign in
              </button>
              <button
                onClick={() => setAuthModal('signup')}
                className="px-3.5 py-1.5 text-[13px] font-semibold rounded-full whitespace-nowrap transition-opacity hover:opacity-90"
                style={{ background: 'var(--accent)', color: 'var(--on-accent)' }}
              >
                Get started
              </button>
              <button
                onClick={() => setMobileMenu(o => !o)}
                aria-label={mobileMenu ? 'Close menu' : 'Open menu'}
                aria-expanded={mobileMenu}
                className="md:hidden p-1.5 ml-0.5"
                style={{ color: 'var(--text-muted)' }}
              >
                {mobileMenu ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
              </button>
            </div>
          </div>

          {mobileMenu && (
            <div className="md:hidden animate-fade-in" style={{ borderTop: '1px solid var(--line)', background: 'var(--bg-app)' }}>
              <div className={`${SECTION} py-2`}>
                {navLinks.map(link => (
                  <button
                    key={link.label}
                    onClick={() => scrollTo(link.id)}
                    className="w-full text-left py-3 text-[14px]"
                    style={{ color: 'var(--text-muted)', borderBottom: '1px solid var(--line)' }}
                  >
                    {link.label}
                  </button>
                ))}
                <button onClick={() => { setMobileMenu(false); setAuthModal('login'); }} className="w-full text-left py-3 text-[14px]" style={{ color: 'var(--text-muted)' }}>
                  Sign in
                </button>
              </div>
            </div>
          )}
        </nav>

        {/* ── Hero: the one thing to do, and the product itself under it ───── */}
        <header className={`${SECTION} pt-16 sm:pt-24 pb-16 sm:pb-24`}>
          <h1 className="animate-fade-in-up text-center font-medium mx-auto" style={{ fontSize: 'clamp(2.1rem, 1.1rem + 3.4vw, 3.8rem)', letterSpacing: '-0.035em', lineHeight: 1.06 }}>
            <span className="block">Every account.</span>
            <span className="block" style={{ color: 'var(--text-muted)' }}>One table.</span>
          </h1>
          <form onSubmit={start} className="animate-fade-in-up delay-100 ask max-w-xl mx-auto mt-9" style={{ alignItems: 'center' }}>
            <input
              value={accounts} onChange={e => setAccounts(e.target.value)} placeholder="@name or profile links" aria-label="@name or profile links"
              autoCapitalize="none" autoCorrect="off" spellCheck={false}
              className="flex-1 min-w-0 bg-transparent outline-none text-[15px] h-9 placeholder:text-[var(--text-faint)]"
            />
            <button type="submit" className="!w-auto px-5 text-[14px] font-medium">Track</button>
          </form>
          <p className="animate-fade-in-up delay-100 text-[13px] text-center mt-3" style={{ color: 'var(--text-muted)' }}>{SELLING ? 'Free for 3 accounts' : 'Free while it is new'}</p>

          <div className="animate-fade-in-up delay-200 mt-12 sm:mt-16"><LiveBoard onOpen={() => setAuthModal('signup')} /></div>
          <div className="flex flex-wrap justify-center gap-x-6 gap-y-4 mt-10" style={{ color: 'var(--text-faint)' }}>
            {NETWORK_IDS.map(n => <span key={n} title={NETWORKS[n].name}><NetworkIcon network={n} className="w-5 h-5" /><span className="sr-only">{NETWORKS[n].name}</span></span>)}
          </div>
        </header>

        {/* ── Chat ──────────────────────────────────────────────────────────── */}
        <section id="chat" className={`${SECTION} pb-16 sm:pb-24 scroll-mt-20`}>
          <h2 className="display mb-8 sm:mb-10">Ask why it worked.</h2>
          <div className="plate p-5 sm:p-8">
            <p className="text-[15px] font-medium mb-3">{DEMO_QUESTION}</p>
            <p className="flex items-center gap-2 text-[13px] mb-4" style={{ color: 'var(--text-muted)' }}><NetworkIcon network="tiktok" className="w-3.5 h-3.5" />Watched the video</p>
            <Prose text={DEMO_ANSWER} />
          </div>
        </section>

        {/* ── Share: the picture the app makes, drawn here from the same table ── */}
        <section id="share" className={`${SECTION} pb-16 sm:pb-24 scroll-mt-20`}>
          <h2 className="display mb-8 sm:mb-10">Your month, ready to post.</h2>
          <div className="grid gap-8 sm:grid-cols-2 items-center">
            <DemoCard />
            <div className="grid grid-cols-2 gap-6 justify-items-center mx-auto">
              {[1e3, 1e4, 1e5, 1e6].map(n => <Medal key={n} award={{ n, word: 'followers', account: null, at: '' }} onClick={() => setAuthModal('signup')} />)}
            </div>
          </div>
        </section>

        {/* ── Claude ───────────────────────────────────────────────────────── */}
        <section id="claude" className={`${SECTION} pb-16 sm:pb-24 scroll-mt-20`}>
          <div className="claude-panel px-5 py-10 sm:px-12 sm:py-14">
            <div className="flex items-center justify-center gap-3.5 mb-7">
              <img src="/chumoku-mark.png" alt="Chumoku" className="h-9 w-auto" />
              <span className="text-[20px]" style={{ color: 'var(--text-faint)' }}>+</span>
              <Claude className="w-10 h-10" style={{ color: '#D97757' }} />
              <Codex className="w-9 h-9" />
            </div>
            <h2 className="display text-center text-balance">Also in Claude and Codex.</h2>
            <div className="max-w-lg mx-auto mt-9 space-y-3.5">
              <p className="ml-auto w-fit max-w-[85%] px-4 py-2 rounded-[var(--r-sm)] text-[14px]" style={{ background: 'rgba(255,255,255,0.09)' }}>What did Duolingo do that beat its usual? Watch it.</p>
              <div className="space-y-1">
                {['Get accounts', 'Get posts', 'Watch video'].map(t => (
                  <p key={t} className="flex items-center gap-2 text-[12.5px]" style={{ color: 'var(--text-muted)' }}><span className="w-1 h-1 rounded-full" style={{ background: '#D97757' }} />{t}</p>
                ))}
              </div>
              <p className="text-[15px] leading-relaxed">The classroom post: 3.9M views against a usual 372K. It opens on Duo in a school uniform and pink pigtails, then runs through four anime outfits.</p>
            </div>
          </div>
        </section>

        {SELLING && (
          <section id="pricing" className={`${SECTION} pb-16 sm:pb-24 scroll-mt-20`}>
            <h2 className="display mb-8 sm:mb-10">Pricing</h2>
            <Plans action={n => (n === 'free' ? 'Start free' : `Get ${PLANS[n].label}`)} onPick={() => setAuthModal('signup')} />
          </section>
        )}

        {/* ── FAQ ──────────────────────────────────────────────────────────── */}
        <section id="faq" className={`${SECTION} pb-16 sm:pb-24 scroll-mt-20`}>
          <h2 className="display mb-8 sm:mb-10">Questions</h2>
          <FAQSection />
        </section>

        <section className={`${SECTION} pb-16 sm:pb-24`}>
          <div className="plate px-5 py-4 sm:px-6 flex items-center justify-between gap-4">
            <h2 className="text-[17px] sm:text-[20px] font-medium tracking-tight">Start with your own.</h2>
            <button onClick={() => setAuthModal('signup')} className="btn btn--primary whitespace-nowrap">Get started<ChevronRight className="w-3.5 h-3.5" /></button>
          </div>
        </section>

        {/* ── Footer ──────────────────────────────────────────────────────────
            Columns, then the name set huge and cut off by the bottom edge -
            the page ends on the brand instead of on a row of small links. The
            wordmark is type, not an image, so it costs nothing and never
            blurs. */}
        <footer className="relative overflow-hidden" style={{ borderTop: '1px solid var(--line)' }}>
          <div className={`${SECTION} pt-14 pb-10 grid grid-cols-3 gap-x-6 gap-y-10 sm:grid-cols-[minmax(0,1.4fr)_repeat(3,minmax(0,1fr))]`}>
            <div className="col-span-3 sm:col-span-1">
              <div className="flex items-center gap-2 text-[15px] font-semibold" style={{ color: 'var(--text)' }}>
                <img src="/chumoku-mark.png" alt="" className="h-[14px] w-auto" />
                Chumoku
              </div>
              {/* The other half of the sameAs in index.html: those profiles link
                  back here, and rel="me" is the markup for "this is also me". */}
              <div className="flex flex-wrap gap-x-4 gap-y-2 mt-5 text-[13px]">
                {SOCIALS.map(sn => (
                  <a key={sn.label} href={sn.href} rel="me noopener noreferrer" target="_blank"
                     className="transition-colors hover:text-[var(--text)]" style={{ color: 'var(--text-faint)' }}>
                    {sn.label}
                  </a>
                ))}
              </div>
            </div>

            {[
              { head: 'Product', links: [
                { label: 'Chat', onClick: () => scrollTo('chat') },
                { label: 'Share', onClick: () => scrollTo('share') },
                { label: 'Claude and Codex', onClick: () => scrollTo('claude') },
                { label: 'FAQ', onClick: () => scrollTo('faq') },
              ] },
              // Linked from the most-crawled page on purpose: a page nothing
              // links to is a page a crawler reaches late or never.
              { head: 'Resources', links: [
                { label: 'Blog', href: '/blog' },
                { label: 'Discord', href: DISCORD_URL, external: true },
              ] },
              { head: 'Company', links: [
                { label: 'Contact', href: `mailto:${SUPPORT_EMAIL}` },
                { label: 'Privacy', href: '/privacy' },
                { label: 'Terms', href: '/terms' },
              ] },
            ].map(col => (
              <div key={col.head}>
                <p className="label-mono mb-4">{col.head}</p>
                <ul className="space-y-2.5">
                  {col.links.map(l => (
                    <li key={l.label}>
                      {'href' in l && l.href ? (
                        <a href={l.href} {...('external' in l && l.external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
                           className="text-[13.5px] transition-colors hover:text-[var(--text)]" style={{ color: 'var(--text-muted)' }}>
                          {l.label}
                        </a>
                      ) : (
                        <button onClick={'onClick' in l ? l.onClick : undefined}
                                className="text-[13.5px] transition-colors hover:text-[var(--text)]" style={{ color: 'var(--text-muted)' }}>
                          {l.label}
                        </button>
                      )}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>

          <div className={`${SECTION} pb-6 flex items-center justify-between gap-4`}>
            <p className="label-mono">© {new Date().getFullYear()} Chumoku</p>
            <a href={`mailto:${SUPPORT_EMAIL}`} className="label-mono transition-colors hover:text-[var(--text)] flex items-center gap-1.5">
              <Mail className="w-3 h-3" />{SUPPORT_EMAIL}
            </a>
          </div>

          <p
            aria-hidden="true"
            className="select-none pointer-events-none text-center font-semibold leading-[0.78] -mb-[0.16em] whitespace-nowrap"
            style={{
              fontSize: 'clamp(4.5rem, 1rem + 17vw, 17rem)',
              letterSpacing: '-0.06em',
              color: 'transparent',
              backgroundImage: 'linear-gradient(to bottom, rgba(255,255,255,0.09), rgba(255,255,255,0.015))',
              WebkitBackgroundClip: 'text',
              backgroundClip: 'text',
            }}
          >
            chumoku
          </p>
        </footer>
      </div>

      {authModal && (
        <AuthModal initialMode={authModal} onClose={() => setAuthModal(null)} />
      )}
    </div>
  );
}

// The table from the app, not a picture of it: it sorts, drags and switches
// periods. The numbers are a reading of these accounts, dated.
function LiveBoard({ onOpen }: { onOpen: () => void }) {
  const [board, setBoard] = useState<Board>({ id: 'demo', name: 'Brands', columns: ['followers', 'views', 'usual', 'likes'], sort: null, period: 30, accounts: DEMO_ACCOUNTS.map(a => a.id) });
  const accounts = board.accounts.map(id => DEMO_ACCOUNTS.find(a => a.id === id)!);
  return (
    <>
      <div className="flex items-center justify-between gap-3 mb-4">
        <p className="t-heading">{board.name}</p>
        <Seg<'7' | '30'> options={[{ id: '7', label: '7 days' }, { id: '30', label: '30 days' }]} value={board.period === 7 ? '7' : '30'} onChange={v => setBoard(b => ({ ...b, period: v === '7' ? 7 : 30 }))} />
      </div>
      <div className="plate"><BoardTable board={board} accounts={accounts} reading={NONE} failed={NONE} act={{ save: c => setBoard(b => ({ ...b, ...c })), open: onOpen }} /></div>
      <p className="text-[12px] mt-3" style={{ color: 'var(--text-faint)' }}>Public numbers, {DEMO_DATE}</p>
    </>
  );
}

function DemoCard() {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => { if (canvas.current) drawRecap(canvas.current, 'Brands', DEMO_ACCOUNTS, 30, Date.parse(DEMO_DATE)).catch(() => {}); }, []);
  return <canvas ref={canvas} width={CARD.w} height={CARD.h} className="w-full max-w-[360px] mx-auto h-auto rounded-[var(--r-lg)]" style={{ border: '1px solid var(--line)' }} role="img" aria-label="A month of the Brands table as a picture" />;
}

function FAQSection() {
  const [open, setOpen] = useState<number | null>(0);
  return (
    <div style={{ borderTop: '1px solid var(--line)' }}>
      {FAQS.map((f, i) => (
        <div key={f.q} style={{ borderBottom: '1px solid var(--line)' }}>
          <button
            onClick={() => setOpen(open === i ? null : i)}
            className="w-full flex items-start gap-4 py-4 text-left"
            aria-expanded={open === i}
          >
            <span className="flex-1 text-[15px] font-medium" style={{ color: 'var(--text)' }}>{f.q}</span>
            <ChevronDown
              className="w-4 h-4 flex-shrink-0 mt-0.5 transition-transform duration-200"
              style={{ color: 'var(--text-faint)', transform: open === i ? 'rotate(180deg)' : 'none' }}
            />
          </button>
          {/* Grid-rows trick rather than max-height: the answer opens to its
              real height, so a long one is not clipped and a short one leaves
              no dead space under it. */}
          <div
            className="grid transition-[grid-template-rows] duration-300 ease-out"
            style={{ gridTemplateRows: open === i ? '1fr' : '0fr' }}
          >
            <div className="overflow-hidden">
              {/* textWrap pretty, so the last line of an answer never comes
                  out as one orphan word under a full-width paragraph. The
                  first answer used to end on "only." alone on its own row. */}
              <p className="text-[14px] leading-relaxed pb-4 pr-8 max-w-2xl" style={{ color: 'var(--text-muted)', textWrap: 'pretty' }}>{f.a}</p>
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}
