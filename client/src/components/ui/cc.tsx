/**
 * Couple Chaos UI primitives. Spec: ./DESIGN.md
 * Small, dependency-light building blocks shared by every screen.
 */
import {
  forwardRef,
  useEffect,
  useId,
  useRef,
  type ButtonHTMLAttributes,
  type HTMLAttributes,
  type ReactNode,
} from "react";
import { AnimatePresence, m as motion } from "framer-motion";
import { ChevronLeft, ChevronRight, X } from "lucide-react";
import { springs } from "@/lib/motion";
import { cn } from "@/lib/utils";

/* ── Screen ─────────────────────────────────────────────────────────── */

/** Full-height column that never scrolls; one child should be `flex-1 min-h-0`. */
export function Screen({ className, children, ...rest }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn("cc-surface relative flex flex-col h-[100dvh] w-full overflow-hidden bg-cc-bg text-cc-ink", className)}
      {...rest}
    >
      {children}
    </div>
  );
}

/* ── IconButton ─────────────────────────────────────────────────────── */

type IconButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  label: string;
  variant?: "surface" | "plain" | "overlay";
};

export const IconButton = forwardRef<HTMLButtonElement, IconButtonProps>(function IconButton(
  { label, variant = "surface", className, children, type = "button", ...rest },
  ref,
) {
  return (
    <button
      ref={ref}
      type={type}
      aria-label={label}
      className={cn(
        "cc-press inline-flex size-11 shrink-0 items-center justify-center rounded-full text-cc-ink-2 disabled:opacity-40",
        variant === "surface" && "bg-cc-surface-2 border border-cc-hairline",
        variant === "overlay" && "bg-black/55 border border-white/10 backdrop-blur-sm text-white/85",
        className,
      )}
      {...rest}
    >
      {children}
    </button>
  );
});

/* ── ScreenHeader ───────────────────────────────────────────────────── */

export function ScreenHeader({
  onBack,
  backLabel,
  backIcon = "back",
  title,
  trailing,
  leading,
  className,
}: {
  onBack?: () => void;
  backLabel?: string;
  backIcon?: "back" | "close";
  title?: ReactNode;
  trailing?: ReactNode;
  leading?: ReactNode;
  className?: string;
}) {
  return (
    <header className={cn("app-title relative z-10 flex h-[60px] shrink-0 items-center gap-2 px-4 pt-2", className)}>
      <div className="flex min-w-11 items-center">
        {leading ??
          (onBack ? (
            <IconButton label={backLabel || "Back"} onClick={onBack}>
              {backIcon === "close" ? <X className="size-5" aria-hidden /> : <ChevronLeft className="size-[22px] -ml-0.5" aria-hidden />}
            </IconButton>
          ) : null)}
      </div>
      <div className="min-w-0 flex-1 text-center">
        {typeof title === "string" ? (
          <h1 className="truncate font-display text-[17px] font-bold tracking-[-0.01em]">{title}</h1>
        ) : (
          title
        )}
      </div>
      <div className="flex min-w-11 items-center justify-end gap-2">{trailing}</div>
    </header>
  );
}

/* ── Button ─────────────────────────────────────────────────────────── */

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "secondary" | "ghost" | "gold" | "light";
  size?: "lg" | "md";
  icon?: ReactNode;
  trailingIcon?: ReactNode;
};

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant = "primary", size = "lg", icon, trailingIcon, className, children, type = "button", ...rest },
  ref,
) {
  return (
    <button
      ref={ref}
      type={type}
      className={cn(
        "cc-press relative inline-flex min-w-0 items-center justify-center gap-2 rounded-2xl font-semibold disabled:opacity-40",
        size === "lg" ? "h-[54px] px-4 text-[16px]" : "h-[46px] gap-1.5 px-3 text-[14.5px]",
        variant === "primary" && "font-bold cc-e2",
        variant === "secondary" && "bg-cc-surface-2 text-cc-ink border border-cc-hairline cc-e1",
        variant === "ghost" && "min-h-11 bg-transparent text-cc-ink-2",
        variant === "gold" && "bg-cc-gold text-[color:var(--ink)] font-bold cc-e2",
        variant === "light" && "bg-cc-ink text-cc-bg font-bold",
        className,
      )}
      {...rest}
    >
      {icon}
      <span className="min-w-0 truncate">{children}</span>
      {trailingIcon}
    </button>
  );
});

/* ── Card ───────────────────────────────────────────────────────────── */

export function Card({ className, children, ...rest }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div className={cn("rounded-[22px] border border-cc-hairline bg-cc-surface-1 cc-e1", className)} {...rest}>
      {children}
    </div>
  );
}

/* ── ListRow ────────────────────────────────────────────────────────── */

export function IconTile({ children, tone = "neutral", className }: { children: ReactNode; tone?: "neutral" | "pink" | "gold" | "violet" | "green"; className?: string }) {
  return (
    <span
      aria-hidden
      className={cn(
        "inline-flex size-8 shrink-0 items-center justify-center rounded-[10px]",
        tone === "neutral" && "bg-cc-surface-3 text-cc-ink-2",
        tone === "pink" && "bg-cc-pink/15 text-cc-pink",
        tone === "gold" && "bg-cc-gold/15 text-cc-gold",
        tone === "violet" && "bg-cc-violet/18 text-cc-ink-2",
        tone === "green" && "bg-cc-green/15 text-cc-green",
        className,
      )}
    >
      {children}
    </span>
  );
}

type ListRowProps = Omit<ButtonHTMLAttributes<HTMLButtonElement>, "title"> & {
  icon?: ReactNode;
  title: ReactNode;
  detail?: ReactNode;
  trailing?: ReactNode;
  chevron?: boolean;
  as?: "button" | "div";
};

export function ListRow({ icon, title, detail, trailing, chevron, as = "button", className, type = "button", ...rest }: ListRowProps) {
  const body = (
    <>
      {icon}
      <span className="min-w-0 flex-1 text-left">
        <span className="block truncate text-[15px] font-medium leading-5 text-cc-ink">{title}</span>
        {detail && <span className="block truncate text-[12.5px] leading-4 text-cc-ink-3">{detail}</span>}
      </span>
      {trailing}
      {chevron && <ChevronRight className="size-4 shrink-0 text-cc-ink-3" aria-hidden />}
    </>
  );
  const classes = cn("flex min-h-[52px] w-full items-center gap-3 px-4 py-2", as === "button" && "cc-press", className);
  if (as === "div") return <div className={classes}>{body}</div>;
  return (
    <button type={type} className={classes} {...rest}>
      {body}
    </button>
  );
}

/* ── Chip / Badge ───────────────────────────────────────────────────── */

type ChipProps = ButtonHTMLAttributes<HTMLButtonElement> & { selected?: boolean; tone?: "neutral" | "gold" };

export function Chip({ selected, tone = "neutral", className, children, type = "button", ...rest }: ChipProps) {
  return (
    <button
      type={type}
      className={cn(
        "cc-press inline-flex h-11 shrink-0 items-center gap-1.5 rounded-full px-3.5 text-[13.5px] font-semibold",
        selected ? "bg-cc-pink text-white" : "bg-cc-surface-2 text-cc-ink border border-cc-hairline",
        tone === "gold" && !selected && "text-cc-gold",
        className,
      )}
      {...rest}
    >
      {children}
    </button>
  );
}

export function Badge({ tone = "gold", className, children }: { tone?: "gold" | "pink" | "neutral" | "green"; className?: string; children: ReactNode }) {
  return (
    <span
      className={cn(
        "inline-flex h-5 shrink-0 items-center rounded-full px-2 text-[10.5px] font-bold uppercase tracking-[0.06em]",
        tone === "gold" && "bg-cc-gold text-[color:var(--ink)]",
        tone === "pink" && "bg-cc-pink text-white",
        tone === "neutral" && "bg-cc-surface-3 text-cc-ink-2",
        tone === "green" && "bg-cc-green text-white",
        className,
      )}
    >
      {children}
    </span>
  );
}

/* ── Stat ───────────────────────────────────────────────────────────── */

export function StatGroup({ items, className }: { items: Array<{ label: ReactNode; value: ReactNode; tone?: "gold" | "ink" }>; className?: string }) {
  return (
    <Card className={cn("flex items-stretch divide-x divide-cc-hairline", className)}>
      {items.map((item, index) => (
        <div key={index} className="min-w-0 flex-1 px-3 py-2.5 text-center">
          <dd className={cn("font-display text-[20px] font-bold leading-6 tabular-nums", item.tone === "gold" ? "text-cc-gold" : "text-cc-ink")}>
            {item.value}
          </dd>
          <dt className="mt-0.5 line-clamp-2 text-[12px] font-medium leading-[14px] text-cc-ink-3">{item.label}</dt>
        </div>
      ))}
    </Card>
  );
}

/* ── Coin ───────────────────────────────────────────────────────────── */

export function CoinIcon({ size = 22 }: { size?: number }) {
  return (
    <span
      className="inline-flex shrink-0 items-center justify-center rounded-full bg-[var(--lemon)] shadow-[inset_0_-2px_0_rgba(91,58,0,0.35)]"
      style={{ width: size, height: size }}
      aria-hidden
    >
      <svg width={size * 0.62} height={size * 0.62} viewBox="0 0 24 24" fill="none" stroke="var(--ink)" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
        <path d="M12 5.5l1.9 4 4.4.5-3.3 3 .9 4.3L12 15.2l-3.9 2.1.9-4.3-3.3-3 4.4-.5z" />
      </svg>
    </span>
  );
}

/* ── Sheet ──────────────────────────────────────────────────────────── */

export function Sheet({
  open,
  onClose,
  title,
  subtitle,
  closeLabel,
  children,
  footer,
  className,
  zIndex = 60,
}: {
  open: boolean;
  onClose: () => void;
  title: ReactNode;
  subtitle?: ReactNode;
  closeLabel: string;
  children: ReactNode;
  footer?: ReactNode;
  className?: string;
  zIndex?: number;
}) {
  const titleId = useId();
  const panelRef = useRef<HTMLDivElement>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (!open) return;
    const previous = document.activeElement as HTMLElement | null;
    const frame = requestAnimationFrame(() => panelRef.current?.focus());
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onCloseRef.current();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("keydown", onKey);
      previous?.focus?.();
    };
  }, [open]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          key="scrim"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="studio-veil fixed inset-0 flex items-end justify-center bg-[var(--veil)]"
          style={{ zIndex }}
          onClick={onClose}
        >
          <motion.div
            ref={panelRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby={titleId}
            tabIndex={-1}
            initial={{ y: "100%" }}
            animate={{ y: 0 }}
            exit={{ y: "100%" }}
            transition={springs.smooth}
            onClick={(event) => event.stopPropagation()}
            className={cn(
              "studio-panel flex max-h-[85dvh] w-full max-w-[520px] flex-col rounded-t-[28px] border-t border-cc-hairline bg-cc-surface-1 text-cc-ink shadow-[0_-24px_60px_rgba(0,0,0,0.6)] outline-none",
              className,
            )}
            style={{ paddingBottom: "calc(var(--sab) + 16px)" }}
          >
            <div className="mx-auto mt-2.5 h-1 w-9 shrink-0 rounded-full bg-cc-hairline" aria-hidden />
            <div className="flex shrink-0 items-start gap-3 px-5 pt-3">
              <div className="min-w-0 flex-1 pt-1.5">
                <h2 id={titleId} className="font-display text-[22px] font-bold leading-[26px] tracking-[-0.02em]">
                  {title}
                </h2>
                {subtitle && <p className="mt-1 text-[14px] leading-5 text-cc-ink-2">{subtitle}</p>}
              </div>
              <IconButton label={closeLabel} onClick={onClose} className="-mr-1">
                <X className="size-5" aria-hidden />
              </IconButton>
            </div>
            <div className="cc-scroll min-h-0 flex-1 px-5 pt-4">{children}</div>
            {footer && <div className="shrink-0 px-5 pt-3">{footer}</div>}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/* ── Progress overlay (video making) ────────────────────────────────── */

export function ProgressOverlay({ label, progress }: { label: string; progress: number }) {
  return (
    <div className="fixed inset-0 z-50 flex flex-col items-center justify-center gap-4 bg-black/80 px-10" role="status" aria-live="polite">
      <p className="font-display text-[17px] font-bold text-white">{label}</p>
      <div className="h-1.5 w-full max-w-[240px] overflow-hidden rounded-full bg-white/10">
        <div className="h-full rounded-full bg-cc-gold origin-left transition-transform" style={{ transform: "scaleX("+progress+")" }} />
      </div>
      <p className="font-display text-sm tabular-nums text-cc-ink-3">{Math.round(progress * 100)}%</p>
    </div>
  );
}
