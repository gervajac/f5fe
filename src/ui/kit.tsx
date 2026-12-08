import { useEffect, useState, type ButtonHTMLAttributes, type ReactNode } from "react";
import { initials } from "../lib/names";
import type { Outcome } from "../lib/stats";

export function cx(...parts: (string | false | null | undefined)[]): string {
  return parts.filter(Boolean).join(" ");
}

const ICONS = {
  home: "M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z",
  table: "M4 5h16M4 10h16M4 15h16M4 20h10",
  ball: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zm0-12.5 3.3 2.4-1.26 3.9H9.96L8.7 10.9zM12 3v5.5M20.5 9.5l-5.2 1.4M17.3 19.3l-3.3-4.5M6.7 19.3l3.3-4.5M3.5 9.5l5.2 1.4",
  users: "M16 20v-1.5a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4V20M9 10.5a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM22 20v-1.5a4 4 0 0 0-3-3.87M15.5 3.63a3.5 3.5 0 0 1 0 6.74",
  plus: "M12 5v14M5 12h14",
  close: "M6 6l12 12M18 6 6 18",
  lock: "M6 11h12a1 1 0 0 1 1 1v8a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1v-8a1 1 0 0 1 1-1zM8 11V7.5a4 4 0 0 1 8 0V11",
  menu: "M4 7h16M4 12h16M4 17h16",
  chevron: "M6 9l6 6 6-6",
  right: "M9 6l6 6-6 6",
  search: "M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM20 20l-3.8-3.8",
  edit: "M4 20h4L19 9l-4-4L4 16zM13.5 6.5l4 4",
  trash: "M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v6M14 11v6",
  swap: "M7 7h11l-3-3M17 17H6l3 3",
  shuffle: "M3 7h3.5a4 4 0 0 1 3.3 1.75l4.4 6.5A4 4 0 0 0 17.5 17H21M18 14l3 3-3 3M3 17h3.5a4 4 0 0 0 3.3-1.75M14.2 8.75A4 4 0 0 1 17.5 7H21M18 4l3 3-3 3",
  scale: "M12 4v16M7 20h10M5 7h14M5 7l-3 7a3.5 3.5 0 0 0 6 0zM19 7l-3 7a3.5 3.5 0 0 0 6 0z",
  paste: "M9 4h6v3H9zM9 5.5H6a1 1 0 0 0-1 1V20a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V6.5a1 1 0 0 0-1-1h-3M9 12h6M9 16h4",
  history: "M4 12a8 8 0 1 0 2.6-5.9M4 4v4h4M12 8v4.5l3 1.8",
  share: "M4 12v7a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-7M12 15V4M8 7.5 12 4l4 3.5",
  check: "M5 12.5l4.5 4.5L19 7.5",
  pin: "M12 21s-6.5-5.6-6.5-10.5a6.5 6.5 0 0 1 13 0C18.5 15.4 12 21 12 21zM12 12.5a2 2 0 1 0 0-4 2 2 0 0 0 0 4z",
  clock: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 7v5l3 2",
  logout: "M10 4H5a1 1 0 0 0-1 1v14a1 1 0 0 0 1 1h5M16 8l4 4-4 4M20 12H9",
  refresh: "M20 12a8 8 0 1 1-2.6-5.9M20 4v4h-4",
} as const;

export type IconName = keyof typeof ICONS;

export function Icon({ name, size = 20, className }: { name: IconName; size?: number; className?: string }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={cx("shrink-0", className)}
      aria-hidden="true"
    >
      <path d={ICONS[name]} />
    </svg>
  );
}

export function Spinner({ size = 16 }: { size?: number }) {
  return (
    <span
      className="inline-block animate-spin rounded-full border-2 border-current border-r-transparent"
      style={{ width: size, height: size }}
      role="status"
      aria-label="Cargando"
    />
  );
}

// Foto genérica que el sistema viejo ponía por defecto: se trata como "sin foto".
const isRealPhoto = (url: string | null | undefined) => !!url && !url.includes("garnacho");

export function Avatar({ name, image, size = 36 }: { name: string; image?: string | null; size?: number }) {
  const [broken, setBroken] = useState(false);
  useEffect(() => setBroken(false), [image]);
  return (
    <span
      className="relative inline-flex shrink-0 items-center justify-center overflow-hidden rounded-md border border-ink/20 bg-card2 font-display font-bold text-ink select-none"
      style={{
        width: size,
        height: size,
        fontSize: size * 0.46,
      }}
    >
      {initials(name)}
      {isRealPhoto(image) && !broken && (
        <img
          src={image!}
          alt=""
          loading="lazy"
          referrerPolicy="no-referrer"
          onError={() => setBroken(true)}
          className="absolute inset-0 h-full w-full object-cover"
        />
      )}
    </span>
  );
}

const OUTCOME_STYLE: Record<Outcome, string> = {
  W: "bg-win",
  D: "bg-tie",
  L: "bg-loss",
};
const OUTCOME_LABEL: Record<Outcome, string> = { W: "Ganó", D: "Empató", L: "Perdió" };

export function Form({ form, size = 8 }: { form: Outcome[]; size?: number }) {
  return (
    <span className="inline-flex items-center gap-[3px]" aria-label={`Últimos: ${form.map((o) => OUTCOME_LABEL[o]).join(", ")}`}>
      {form.map((outcome, i) => (
        <span
          key={i}
          title={OUTCOME_LABEL[outcome]}
          className={cx("rounded-[1px]", OUTCOME_STYLE[outcome], i < form.length - 1 && "opacity-70")}
          style={{ width: size, height: size }}
        />
      ))}
    </span>
  );
}

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "soft" | "ghost" | "danger";
  busy?: boolean;
  icon?: IconName;
};

export function Button({ variant = "soft", busy, icon, className, children, disabled, ...rest }: ButtonProps) {
  return (
    <button
      type="button"
      {...rest}
      disabled={disabled || busy}
      className={cx(
        "inline-flex h-11 items-center justify-center gap-2 rounded-md px-4 font-display text-lg leading-none font-bold tracking-wide uppercase transition active:translate-y-px disabled:opacity-50",
        variant === "primary" && "bg-accent text-white hover:bg-ink",
        variant === "soft" && "border-[1.5px] border-ink bg-card text-ink hover:bg-card2",
        variant === "ghost" && "text-mute hover:bg-card2 hover:text-ink",
        variant === "danger" && "border-[1.5px] border-loss bg-card text-loss hover:bg-loss/10",
        className,
      )}
    >
      {busy ? <Spinner /> : icon ? <Icon name={icon} size={18} /> : null}
      {children}
    </button>
  );
}

export function Chip({
  active,
  children,
  onClick,
  className,
}: {
  active?: boolean;
  children: ReactNode;
  onClick?: () => void;
  className?: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cx(
        "h-9 shrink-0 rounded-md border-[1.5px] px-3.5 font-display text-base leading-none font-bold tracking-wide whitespace-nowrap uppercase transition",
        active ? "border-ink bg-ink text-bg" : "border-ink/25 bg-transparent text-ink/70 hover:border-ink hover:text-ink",
        className,
      )}
    >
      {children}
    </button>
  );
}

export function Card({ children, className }: { children: ReactNode; className?: string }) {
  return <section className={cx("rounded-md border border-line bg-card", className)}>{children}</section>;
}

export function SectionTitle({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <div className="mb-3 flex items-end justify-between border-t-[3px] border-ink pt-1.5">
      <h2 className="text-2xl font-extrabold">{children}</h2>
      {action}
    </div>
  );
}

export function Field({ label, children, hint }: { label: string; children: ReactNode; hint?: string }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-xs font-semibold tracking-wide text-mute uppercase">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-xs text-mute">{hint}</span>}
    </label>
  );
}

export const inputClass =
  "h-11 w-full rounded-md border-[1.5px] border-ink/40 bg-card px-3.5 text-base text-ink placeholder:text-mute/70 focus:border-accent focus:outline-none";

/** Hoja modal: sube desde abajo en el celular, centrada en pantallas grandes. */
export function SheetFrame({
  title,
  onClose,
  children,
  footer,
  tall,
}: {
  title: ReactNode;
  onClose: () => void;
  children: ReactNode;
  footer?: ReactNode;
  tall?: boolean;
}) {
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => event.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = previous;
    };
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-40 flex items-end justify-center sm:items-center sm:p-6" role="dialog" aria-modal="true">
      <div className="absolute inset-0 animate-fade bg-ink/60" onClick={onClose} />
      <div
        className={cx(
          "relative flex w-full max-w-xl animate-sheet flex-col overflow-hidden rounded-t-3xl border-t-[3px] border-ink bg-bg shadow-2xl sm:rounded-md sm:border-[3px]",
          tall ? "h-[94dvh] sm:h-[88dvh]" : "max-h-[90dvh]",
        )}
      >
        <header className="flex shrink-0 items-center justify-between gap-3 border-b border-line px-5 py-3.5">
          <h2 className="min-w-0 truncate text-2xl font-extrabold">{title}</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar"
            className="-mr-2 flex h-10 w-10 items-center justify-center rounded-full text-mute hover:bg-card2 hover:text-ink"
          >
            <Icon name="close" />
          </button>
        </header>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 py-4">{children}</div>
        {footer && (
          <footer className="shrink-0 border-t border-line bg-bg px-5 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
            {footer}
          </footer>
        )}
      </div>
    </div>
  );
}

export function EmptyState({ title, text, action }: { title: string; text?: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-2xl border border-dashed border-line px-6 py-12 text-center">
      <span className="flex h-12 w-12 items-center justify-center rounded-md bg-ink text-bg">
        <Icon name="ball" size={24} />
      </span>
      <p className="font-display text-2xl font-bold uppercase">{title}</p>
      {text && <p className="max-w-xs text-sm text-mute">{text}</p>}
      {action}
    </div>
  );
}
