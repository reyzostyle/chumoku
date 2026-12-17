import { RefreshOutlineIcon as Loader2, CloseCircleOutlineIcon as Cancel, AltArrowLeftOutlineIcon as ArrowLeft } from '@solar-icons/react';
import { useLayoutEffect, useRef, useState } from 'react';
import { Check } from './BrandIcons';

// ─── Page primitives ─────────────────────────────────────────────────────────
// The ruled grid is the app's ground, and it used to run straight through the
// type: every screen put transparent text on top of a background-image of
// lines, so a heading and a hairline could land on the same pixel row. The fix
// is one idea applied everywhere rather than a panel bolted on per screen —
// content sits on a SHEET, a solid column with hairline edges, and the grid
// stays in the margins beside it where it reads as precision instead of noise.
//
// Every tab is built from these four pieces, so "standardise Analytics and
// Competitors" is a matter of them using the same Page/PageHead/Panel/Tile as
// the hub rather than each screen inventing its own header and spacing.

// ONE column width, one gutter, one top offset, on every tab.
//
// There used to be four - 672 for the hub and Analytics, 768 for Settings, 896
// for Upgrade, 1024 for Competitors - each picked when that screen was written
// and never compared against the others. Switching tabs moved the left edge of
// the page, so the product read as several products. Worse, Upgrade set 896 on
// the header and 672 on the cards below it, so the heading and the content it
// described did not even start at the same x.
//
// What varies between screens is what goes INSIDE the column, never how wide
// the column is. Prose is kept readable within it by capping the paragraph, not
// by narrowing the page: see PageHead's subtitle.
const COLUMN = 'max-w-5xl';

export function Page({
  children,
  className = '',
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className="min-h-full flex justify-center">
      {/* flex column so a child can claim the leftover height - Loading needs
          it to sit in the middle of the page rather than in the middle of an
          arbitrary min-height. */}
      <div className={`sheet w-full ${COLUMN} flex flex-col px-5 sm:px-8 pt-8 sm:pt-16 pb-20 ${className}`}>
        {children}
      </div>
    </div>
  );
}

// One header shape for the whole product. The mono eyebrow names the tab, the
// display line names what you are looking at, and the sub-line is the one
// sentence explaining it — the same three notes in the same order on every
// screen, which is most of what "standardised" means here.
export function PageHead({
  eyebrow,
  title,
  tagline,
  subtitle,
  action,
}: {
  // Optional since 2026-09-30: a label that repeats the title ("Saved / Saved")
  // says nothing, so most screens drop it.
  eyebrow?: string;
  title: string;
  // X Money's two-tone headline: a second line at the same size in 60% white.
  tagline?: string;
  subtitle?: string;
  action?: React.ReactNode;
}) {
  return (
    <header className="mb-6">
      {eyebrow && <p className="label-mono mb-4">{eyebrow}</p>}
      {/* The action sits beside the title on a wide screen and drops below it on
          a narrow one. Sharing a row with a segmented control was squeezing the
          display line into three ragged lines on a phone. */}
      <div className="flex flex-wrap items-start gap-x-4 gap-y-3">
        <h1 className="t-title w-full sm:w-auto sm:flex-1 min-w-0" style={{ color: 'var(--text)' }}>
          {title}
          {tagline && <><br /><span className="t-quiet">{tagline}</span></>}
        </h1>
        {action && <div className="flex-shrink-0 sm:pt-1">{action}</div>}
      </div>
      {subtitle && (
        <p className="text-[15px] mt-3 max-w-md text-balance" style={{ color: 'var(--text-muted)' }}>
          {subtitle}
        </p>
      )}
    </header>
  );
}

// The way out of a screen you went into.
//
// Three screens had written their own version of this line and a fourth
// (Affiliate) had none at all, because it used to be a sidebar tab and a
// sidebar tab needs no way back. It is opened from Settings now, and a page you
// can enter but not leave is the oldest bug in navigation.
//
// The browser's own Back works everywhere too - see lib/navigation.ts - but a
// visible control is not the same thing as a gesture: it says where back goes.
export function BackLink({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      className="flex items-center gap-1.5 mb-6 text-[13px] transition-colors hover:text-[var(--text)]"
      style={{ color: 'var(--text-muted)' }}
    >
      <ArrowLeft className="w-4 h-4" /> {label}
    </button>
  );
}

// A raised plate. Anything denser than a paragraph goes on one, so a chart or
// a block of numbers has an edge of its own rather than floating on the page.
export function Panel({
  children,
  className = '',
  padded = true,
  onClick,
}: {
  children: React.ReactNode;
  className?: string;
  padded?: boolean;
  // A plate is sometimes the whole click target - a saved idea in a project
  // opens the video it came from. Optional, so a plain panel stays a plain
  // panel and does not acquire a role it cannot fulfil.
  onClick?: () => void;
}) {
  return (
    <div
      className={`${padded ? 'p-5 sm:p-6' : ''} ${className}`}
      style={{ background: 'var(--bg-raised)', border: '1px solid var(--line)', borderRadius: 'var(--r-md)' }}
      {...(onClick ? {
        onClick,
        role: 'button',
        tabIndex: 0,
        onKeyDown: (e: React.KeyboardEvent) => {
          if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onClick(); }
        },
      } : {})}
    >
      {children}
    </div>
  );
}

// ─── The row ─────────────────────────────────────────────────────────────────
// Every list of things you can open is one of these: a tool on the hub, a
// conversation, a project, a settings group. The look is in `.row` (index.css)
// so the landing page can use the same object without importing the app.
//
// It comes in two shapes because of one HTML rule: a button cannot contain a
// button. A row with no inline controls IS the button; a row that carries
// rename and delete is a plate with a role, and the controls inside it stop the
// click from reaching the plate. Both render identically.
export function Row({
  icon,
  iconStyle,
  title,
  subtitle,
  meta,
  actions,
  arrow,
  onClick,
  className = '',
}: {
  icon?: React.ReactNode;
  iconStyle?: React.CSSProperties;
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  // Right-aligned and quiet — a date, a count, a plan. Sits before the arrow.
  meta?: React.ReactNode;
  // Controls that belong to the row rather than to the page.
  actions?: React.ReactNode;
  arrow?: React.ReactNode;
  onClick?: () => void;
  className?: string;
}) {
  const body = (
    <>
      {icon && <span className="row-icon" style={iconStyle}>{icon}</span>}
      <span className="flex-1 min-w-0">
        <span className="block text-[15px] font-medium truncate" style={{ color: 'var(--text)' }}>{title}</span>
        {subtitle && (
          <span className="block text-[13px] leading-relaxed mt-0.5" style={{ color: 'var(--text-muted)' }}>
            {subtitle}
          </span>
        )}
      </span>
      {meta && <span className="flex-shrink-0 font-mono text-[11px]" style={{ color: 'var(--text-faint)' }}>{meta}</span>}
      {arrow}
    </>
  );

  if (!actions) {
    return (
      <button onClick={onClick} className={`row ${className}`}>
        {body}
      </button>
    );
  }

  return (
    <div
      className={`row ${className}`}
      {...(onClick ? {
        onClick,
        role: 'button',
        tabIndex: 0,
        onKeyDown: (e: React.KeyboardEvent) => {
          if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onClick(); }
        },
      } : {})}
    >
      {body}
      {/* The controls are inside the plate, so a click on one would otherwise
          also open the row it sits on. */}
      <span className="flex items-center gap-1 flex-shrink-0" onClick={e => e.stopPropagation()}>
        {actions}
      </span>
    </div>
  );
}

// A single measured number. Label above in mono, value in the display weight,
// an optional movement line under it in the one colour the app has.
export function Tile({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <Panel className="min-w-0">
      <p className="label-mono mb-2">{label}</p>
      <p className="text-[26px] leading-none font-semibold tracking-tight tabular-nums truncate" style={{ color: 'var(--text)' }}>
        {value}
      </p>
      {/* The row keeps its height with or without a delta, so a grid of tiles
          never comes out ragged along the bottom. */}
      <p className="font-mono text-[11px] mt-2 h-[13px]" style={{ color: sub ? 'var(--process)' : 'transparent' }}>
        {sub ?? '—'}
      </p>
    </Panel>
  );
}

// Section rule inside a page: mono label, optional note, then the content.
export function Section({
  label,
  note,
  action,
  children,
  className = '',
}: {
  label: string;
  note?: string;
  action?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section className={`mt-12 ${className}`}>
      <div className="flex items-baseline gap-4 mb-4">
        <p className="label-mono flex-1">{label}</p>
        {action}
      </div>
      {note && <p className="text-[13px] mb-4 -mt-1" style={{ color: 'var(--text-muted)' }}>{note}</p>}
      {children}
    </section>
  );
}

// Confirm and cancel for anything edited in place.
//
// Enter and Escape are not an interface: they are invisible, and a phone has
// neither. Every inline editor in the app gets the same pair of buttons in the
// same order, so committing a rename is the same gesture wherever you are.
//
// onMouseDown preventDefault matters more than it looks. These sit next to a
// focused input whose onBlur commits; without it, pressing Cancel would blur
// the field first, save the edit, and only then run the handler that was
// supposed to discard it.
export function EditActions({ onSave, onCancel, saving }: {
  onSave: () => void;
  onCancel: () => void;
  saving?: boolean;
}) {
  return (
    <span className="flex items-center gap-1 flex-shrink-0">
      <button
        onMouseDown={e => e.preventDefault()}
        onClick={onSave}
        disabled={saving}
        title="Save"
        className="p-1 rounded-[var(--r-sm)] transition-colors hover:text-[var(--process)] disabled:opacity-40"
        style={{ color: 'var(--text-muted)' }}
      >
        {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />}
      </button>
      <button
        onMouseDown={e => e.preventDefault()}
        onClick={onCancel}
        title="Cancel"
        className="p-1 rounded-[var(--r-sm)] transition-colors hover:text-[var(--text)]"
        style={{ color: 'var(--text-faint)' }}
      >
        <Cancel className="w-4 h-4" />
      </button>
    </span>
  );
}

export function Skeleton({ className = '', style }: { className?: string; style?: React.CSSProperties }) {
  return <span className={`sk block ${className}`} style={style} aria-hidden="true" />;
}

// The three button levels. See .btn in index.css.
export function Button({
  variant = 'secondary',
  size = 'md',
  className = '',
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'primary' | 'secondary' | 'ghost' | 'text';
  size?: 'sm' | 'md';
}) {
  return <button type="button" {...props} className={`btn btn--${variant} ${size === 'sm' ? 'btn--sm' : ''} ${className}`} />;
}

// Dashed, quiet, and always inside the sheet — an empty tab should look like a
// place work has not happened yet, not like a screen that failed to load.
export function Empty({ icon, children }: { icon?: React.ReactNode; children: React.ReactNode }) {
  return (
    <div
      className="rounded-[var(--r-md)] px-6 py-12 flex flex-col items-center justify-center text-center gap-3"
      style={{ background: 'var(--bg-raised)', border: '1px solid var(--line)' }}
    >
      {icon}
      <p className="text-[13px] max-w-sm text-balance" style={{ color: 'var(--text-muted)' }}>{children}</p>
    </div>
  );
}

// The segmented control, with the lifted option sliding between choices rather
// than jumping. The thumb is measured off the active button, so labels of any
// width (and counts that change under it) still land exactly; the first
// placement is not animated, or every screen would open with a slide.
export function Seg<T extends string>({ options, value, onChange, className = '' }: {
  options: { id: T; label: React.ReactNode }[];
  value: T;
  onChange: (v: T) => void;
  className?: string;
}) {
  const track = useRef<HTMLDivElement>(null);
  const [thumb, setThumb] = useState<{ x: number; w: number; animate: boolean } | null>(null);

  useLayoutEffect(() => {
    const el = track.current;
    if (!el) return;
    const place = () => {
      const on = el.querySelector<HTMLElement>('button[data-on="true"]');
      if (!on) return;
      setThumb(t => ({ x: on.offsetLeft, w: on.offsetWidth, animate: t !== null }));
    };
    place();
    const ro = new ResizeObserver(place);
    el.querySelectorAll('button').forEach(b => ro.observe(b));
    return () => ro.disconnect();
  }, [value, options.length]);

  return (
    <div ref={track} className={`seg ${className}`} data-thumb={thumb ? 'true' : undefined}>
      {thumb && (
        <span
          className="seg__thumb"
          aria-hidden="true"
          style={{ width: thumb.w, transform: `translateX(${thumb.x}px)`, transition: thumb.animate ? undefined : 'none' }}
        />
      )}
      {options.map(o => (
        <button key={o.id} type="button" onClick={() => onChange(o.id)} data-on={value === o.id}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

// Opening and closing that moves instead of snapping. The body is always in
// the DOM so it can animate both ways (grid rows 0fr -> 1fr is the one height
// transition CSS can do without measuring); while shut it is inert, so nothing
// inside can be tabbed to or read out.
export function Collapse({ open, children, className = '' }: {
  open: boolean;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={`fold ${className}`} data-open={open ? 'true' : undefined} {...(open ? {} : { inert: '' })}>
      <div className="fold__inner">{children}</div>
    </div>
  );
}
