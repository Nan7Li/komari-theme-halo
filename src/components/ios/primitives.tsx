import { useEffect, useState, useSyncExternalStore, type ReactNode } from 'react';
import { AnimatePresence, m } from 'motion/react';
import { CaretRight, IconContext } from '@phosphor-icons/react';
import { cx } from '../../lib/motion.ts';
import { useMotionMode } from '../../lib/motionMode.ts';

const TILE_ICON = { weight: 'fill' as const };
const EASE = [0.25, 0.1, 0.25, 1] as const;

export function InsetGroup({ title, footer, action, className, children }: {
  title?: ReactNode; footer?: ReactNode; action?: ReactNode; className?: string; children: ReactNode;
}) {
  return (
    <section className={className}>
      {(title || action) && (
        <div className="group-heading">
          {title ? <h2>{title}</h2> : <span />}
          {action}
        </div>
      )}
      <div className="surface-card overflow-hidden">{children}</div>
      {footer && <p className="mt-2 px-1 text-[12px] leading-relaxed text-label-2">{footer}</p>}
    </section>
  );
}

/** Grouped-list row: icon tile, title and subtitle, then trailing detail and an optional chevron. */
export function ListRow({ icon, iconBg, leading, title, subtitle, trailing, chevron = false, onClick, divider = true, className }: {
  icon?: ReactNode; iconBg?: string; leading?: ReactNode; title: ReactNode; subtitle?: ReactNode; trailing?: ReactNode;
  chevron?: boolean; onClick?: () => void; divider?: boolean; className?: string;
}) {
  const Tag = onClick ? 'button' : 'div';
  const hasLeading = Boolean(leading || icon);
  return (
    <div className="relative">
      <Tag type={onClick ? 'button' : undefined} onClick={onClick}
        className={cx('flex w-full items-center gap-3 px-4 text-left transition-colors', onClick && 'ios-press cursor-pointer hover:bg-black/[0.025] dark:hover:bg-white/[0.04]', className)}
        style={{ paddingTop: 'var(--row-py)', paddingBottom: 'var(--row-py)' }}>
        {leading ?? (icon && (
          <span className={cx('list-row-icon flex shrink-0 items-center justify-center', iconBg ?? 'bg-tint', iconBg && 'text-white')}>
            <IconContext.Provider value={TILE_ICON}>{icon}</IconContext.Provider>
          </span>
        ))}
        <div className="min-w-0 flex-1">
          <div className="list-row-title truncate text-label">{title}</div>
          {subtitle && <div className="list-row-subtitle mt-0.5 truncate text-label-2">{subtitle}</div>}
        </div>
        {(trailing || chevron) && (
          <div className="flex shrink-0 items-center gap-2 text-[14px] text-label-2">
            {trailing}
            {chevron && <CaretRight className="h-4 w-4 text-label-3" aria-hidden="true" />}
          </div>
        )}
      </Tag>
      {divider && <div className={cx('ios-divider', hasLeading ? 'ml-[58px]' : 'ml-4')} />}
    </div>
  );
}

/** Segmented control: one thumb moved with a CSS transform, so it retargets mid-flight. */
export function SegmentedControl<T extends string>({ value, options, onChange, className, label }: {
  value: T; options: Array<{ value: T; label: ReactNode }>; onChange: (next: T) => void; className?: string; label?: string;
}) {
  const index = Math.max(0, options.findIndex((o) => o.value === value));
  return (
    <div role="group" aria-label={label} className={cx('segmented relative inline-flex items-center rounded-full bg-[var(--ios-fill-3)] p-[3px]', className)}>
      <span aria-hidden="true" className="segmented-thumb glass-seg-thumb absolute top-[3px] bottom-[3px] left-[3px] rounded-full"
        style={{ width: `calc((100% - 6px) / ${options.length})`, transform: `translateX(${index * 100}%)` }} />
      {options.map((o) => {
        const active = o.value === value;
        return (
          <button key={o.value} type="button" aria-pressed={active} onClick={() => onChange(o.value)}
            className={cx('relative z-10 inline-flex flex-1 cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap rounded-full px-3 py-1 text-[13px] font-medium transition-colors duration-150',
              active ? 'font-semibold text-label' : 'text-label-2 hover:text-label')}>
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

/** Sticky title bar that turns into glass once the page scrolls under it. */
export function ScrollHeader({ title, subtitle, scrolled, leading, trailing }: {
  title: ReactNode; subtitle?: ReactNode; scrolled: boolean; leading?: ReactNode; trailing?: ReactNode;
}) {
  return (
    <header className={cx('sticky top-0 z-20 transition-[background-color,box-shadow] duration-150', scrolled ? 'glass-chrome' : 'bg-transparent')}>
      <div className="workspace-page-header mx-auto flex max-w-[1180px] items-center justify-between gap-3 px-4 py-4 sm:px-7">
        <div className="flex min-w-0 items-center gap-2.5">
          {leading}
          <div className="min-w-0">
            <h1 className="truncate text-label">{title}</h1>
            {subtitle && <p className="truncate">{subtitle}</p>}
          </div>
        </div>
        {trailing && <div className="flex shrink-0 items-center gap-2">{trailing}</div>}
      </div>
    </header>
  );
}

/** Page scroller with the scroll-edge state the title bar needs. */
export function Page({ header, children }: { header: (scrolled: boolean) => ReactNode; children: ReactNode }) {
  const [scrolled, setScrolled] = useState(false);
  return (
    <div className="ios-scroll min-h-0 flex-1" onScroll={(e) => setScrolled(e.currentTarget.scrollTop > 4)}>
      {header(scrolled)}
      <div className="page-pad mx-auto w-full max-w-[1180px] px-4 sm:px-7">{children}</div>
    </div>
  );
}

/* ------------------------------------------------------------------ toasts */

export type Toast = { id: number; text: string; tone?: 'info' | 'success' | 'error' };
let toasts: Toast[] = [];
let nextId = 1;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

export function toast(text: string, tone: Toast['tone'] = 'info') {
  const id = nextId++;
  toasts = [...toasts, { id, text, tone }].slice(-3);
  emit();
  setTimeout(() => dismissToast(id), 3200);
}
export function dismissToast(id: number) {
  toasts = toasts.filter((t) => t.id !== id);
  emit();
}
const subscribe = (cb: () => void) => { listeners.add(cb); return () => { listeners.delete(cb); }; };

export function ToastHost() {
  const list = useSyncExternalStore(subscribe, () => toasts);
  const mode = useMotionMode();
  return (
    <div className="pointer-events-none fixed inset-x-0 top-3 z-60 flex flex-col items-center gap-2 px-4">
      <AnimatePresence>
        {list.map((t) => (
          <m.button key={t.id} type="button" onClick={() => dismissToast(t.id)}
            initial={mode === 'full' ? { opacity: 0, transform: 'translateY(-100%)' } : { opacity: mode === 'off' ? 1 : 0 }}
            animate={mode === 'full' ? { opacity: 1, transform: 'translateY(0%)' } : { opacity: 1 }}
            exit={{ opacity: 0, transition: { duration: mode === 'off' ? 0 : 0.18, ease: EASE } }}
            transition={mode === 'off' ? { duration: 0 } : { duration: 0.4, ease: EASE }}
            className="glass glass-thick pointer-events-auto flex max-w-md cursor-pointer items-center gap-2 rounded-full px-4 py-2 text-[13px] font-medium text-label">
            <span className={cx('h-2 w-2 shrink-0 rounded-full', t.tone === 'error' ? 'bg-[rgb(var(--ios-red))]' : t.tone === 'success' ? 'bg-[rgb(var(--ios-green))]' : 'bg-tint')} />
            <span className="truncate">{t.text}</span>
          </m.button>
        ))}
      </AnimatePresence>
    </div>
  );
}

/** Re-renders every `ms` so relative times stay fresh. */
export function useTick(ms: number) {
  const [, set] = useState(0);
  useEffect(() => { const id = setInterval(() => set((n) => n + 1), ms); return () => clearInterval(id); }, [ms]);
}
