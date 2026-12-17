import { useState, useRef } from 'react';
import {
  AltArrowDownOutlineIcon as ChevronDown, AltArrowRightOutlineIcon as ChevronRight, CloseCircleOutlineIcon as X,
  HamburgerMenuOutlineIcon as Menu, LetterOutlineIcon as Mail,
} from '@solar-icons/react';
import { DISCORD_URL, SELLING, SUPPORT_EMAIL } from '../lib/brand';
import { FAQS } from '../lib/faq';
import { NETWORKS, NETWORK_IDS, PLANS } from '../lib/tracker';
import { PENDING_ADD_KEY } from '../lib/intents';
import { AuthModal } from './AuthModal';
import { Features, McpDemo, McpSteps, Orbit, Who, Window } from './LandingParts';
import { NetworkIcon } from './NetworkIcon';
import { Plans } from './Plans';

// One column and one gutter, the same pair the app uses.
const SECTION = 'w-full max-w-5xl mx-auto px-5 sm:px-8';

// Kept in step with the sameAs array in index.html - the two are one claim
// made from two ends, and a profile in only one of them is half a signal.
const SOCIALS = [
  { label: 'YouTube', href: 'https://www.youtube.com/@chumokuhq' },
  { label: 'Instagram', href: 'https://www.instagram.com/chumokuhq/' },
  { label: 'TikTok', href: 'https://www.tiktok.com/@chumokuhq' },
];
const navLinks = [{ label: 'Features', id: 'features' }, { label: 'Pricing', id: 'pricing' }, { label: 'MCP', id: 'mcp' }, { label: 'FAQ', id: 'faq' }];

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

        {/* ── Hero: the mascot, the promise, the one thing to do, the product ── */}
        <div className="dawn">
          <header className={`${SECTION} relative pt-10 sm:pt-14 pb-20 sm:pb-28`}>
            <Orbit />
            <h1 className="animate-fade-in-up text-center font-medium mx-auto mt-6 sm:mt-8" style={{ fontSize: 'clamp(2.5rem, 1.2rem + 5vw, 5rem)', letterSpacing: '-0.045em', lineHeight: 1 }}>
              <span className="block">Post everywhere.</span>
              <span className="block">Know what works.</span>
            </h1>
            <p className="animate-fade-in-up delay-100 text-center text-balance text-[16px] sm:text-[18px] leading-relaxed max-w-[34ch] sm:max-w-[46ch] mx-auto mt-5" style={{ color: 'rgba(255,255,255,0.72)' }}>All your accounts in one place, and an AI that has seen every number.</p>
            <form onSubmit={start} className="animate-fade-in-up delay-100 ask max-w-md mx-auto mt-8" style={{ alignItems: 'center' }}>
              <input
                value={accounts} onChange={e => setAccounts(e.target.value)} placeholder="@name or profile link" aria-label="@name or profile link"
                autoCapitalize="none" autoCorrect="off" spellCheck={false}
                className="flex-1 min-w-0 bg-transparent outline-none text-[15px] h-9 placeholder:text-[var(--text-faint)]"
              />
              <button type="submit" className="!w-auto px-5 text-[14px] font-medium">Track</button>
            </form>
            <p className="animate-fade-in-up delay-100 text-[13px] text-center mt-3" style={{ color: 'var(--text-muted)' }}>{SELLING ? `Free for ${PLANS.free.accounts} accounts` : 'Free while it is new'}</p>

            <div className="animate-fade-in-up delay-200 mt-14 sm:mt-20"><Window onOpen={() => setAuthModal('signup')} /></div>
            <p className="text-[12px] text-center mt-4" style={{ color: 'var(--text-faint)' }}>Example numbers</p>
          </header>
        </div>

        <section className={`${SECTION} pb-20 sm:pb-32`}>
          <p className="text-center text-[15px] font-medium mb-7">{NETWORK_IDS.length} networks</p>
          <div className="flex flex-wrap justify-center gap-x-7 gap-y-5 max-w-2xl mx-auto" style={{ color: 'var(--text-muted)' }}>
            {NETWORK_IDS.map(n => <span key={n} title={NETWORKS[n].name}><NetworkIcon network={n} className="w-6 h-6" /><span className="sr-only">{NETWORKS[n].name}</span></span>)}
          </div>
        </section>

        <section id="features" className={`${SECTION} pb-20 sm:pb-32 scroll-mt-20`}>
          <h2 className="land-h mb-9 sm:mb-12">Stop checking<br />five apps.</h2>
          <Features />
        </section>

        <section className={`${SECTION} pb-20 sm:pb-32`}>
          <h2 className="land-h mb-9 sm:mb-12">Made for you if</h2>
          <Who />
        </section>

        {/* ── MCP: what it is, how it is done, what it is like ──────────────── */}
        <section id="mcp" className={`${SECTION} pb-20 sm:pb-32 scroll-mt-20`}>
          <div className="claude-panel px-5 py-10 sm:p-12 grid gap-10 lg:gap-14 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)]">
            <div>
              <p className="mcp-tag">MCP</p>
              <h2 className="land-h mt-5">Your AI has never seen your channel.</h2>
              <p className="text-[16px] leading-relaxed mt-4 mb-9 text-balance" style={{ color: 'var(--text-muted)' }}>MCP is a link that shows it. Paste it once, and every answer is about your videos.</p>
              <McpSteps />
            </div>
            <McpDemo />
          </div>
        </section>

        <section id="pricing" className={`${SECTION} pb-20 sm:pb-32 scroll-mt-20`}>
          <h2 className="land-h mb-9 sm:mb-12">{SELLING ? 'Start free.' : 'Free while it is new.'}</h2>
          <Plans off={SELLING ? [] : ['unlimited']} action={n => (n === 'free' ? 'Start free' : SELLING ? `Get ${PLANS[n].label}` : 'Free for now')} onPick={() => setAuthModal('signup')} />
        </section>

        {/* ── FAQ ──────────────────────────────────────────────────────────── */}
        <section id="faq" className={`${SECTION} pb-20 sm:pb-32 scroll-mt-20`}>
          <h2 className="land-h mb-9 sm:mb-12">Questions</h2>
          <FAQSection />
        </section>

        <section className={`${SECTION} pb-20 sm:pb-32`}>
          <div className="land-end">
            <img src="/mascot/chumoku-excited.svg" alt="" loading="lazy" width={400} height={440} className="w-28 sm:w-36 h-auto mx-auto bob" />
            <h2 className="land-h mt-6">Go see what worked.</h2>
            <button onClick={() => setAuthModal('signup')} className="btn btn--primary mt-8">Get started<ChevronRight className="w-3.5 h-3.5" /></button>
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
                ...navLinks.map(l => ({ label: l.label, onClick: () => scrollTo(l.id) })),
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
