const DAYS = ["domingo", "lunes", "martes", "miercoles", "jueves", "viernes", "sabado"];

export function normalize(text: string): string {
  return text
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

/** Día de la semana (0 = domingo) a partir del texto libre de la liga ("miercoles", "Lunes y jueves"...). */
export function weekdayOf(days: string): number | null {
  const text = normalize(days || "");
  let bestIndex: number | null = null;
  let bestAt = Infinity;
  for (let index = 0; index < DAYS.length; index++) {
    const at = text.indexOf(DAYS[index].slice(0, 3));
    if (at >= 0 && at < bestAt) {
      bestAt = at;
      bestIndex = index;
    }
  }
  return bestIndex;
}

const pad = (n: number) => String(n).padStart(2, "0");

export function toISO(date: Date): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function todayISO(now: Date = new Date()): string {
  return toISO(now);
}

export function addDays(iso: string, days: number): string {
  const [y, m, d] = iso.split("-").map(Number);
  return toISO(new Date(y, m - 1, d + days));
}

function weekdayOfISO(iso: string): number {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, m - 1, d).getDay();
}

export interface DateOption {
  iso: string;
  label: string;
}

/** Fechas sugeridas para un partido: el último día de liga, hoy y el próximo. */
export function suggestDates(days: string, today: string = todayISO()): { options: DateOption[]; initial: string } {
  const weekday = weekdayOf(days);
  if (weekday === null) return { options: [{ iso: today, label: "Hoy" }], initial: today };

  const sinceLast = (weekdayOfISO(today) - weekday + 7) % 7; // 0 = hoy se juega
  const previous = addDays(today, sinceLast === 0 ? -7 : -sinceLast);
  const next = addDays(today, sinceLast === 0 ? 7 : 7 - sinceLast);
  const dayName = DAYS[weekday].slice(0, 3);
  const options: DateOption[] = [
    { iso: previous, label: `${dayName} pasado` },
    { iso: today, label: "Hoy" },
    { iso: next, label: `Próximo ${dayName}` },
  ];
  // Se suele cargar el mismo día o al otro: si el último partido fue hace 1-2 días, proponer ese.
  const initial = sinceLast === 0 ? today : sinceLast <= 2 ? previous : next;
  return { options, initial };
}

/** Las fechas se guardan como medianoche UTC: se leen del texto para que no se corran de día. */
export function formatDate(date: string, style: "short" | "long" = "short"): string {
  const [y, m, d] = date.slice(0, 10).split("-").map(Number);
  const value = new Date(Date.UTC(y, m - 1, d));
  const text = new Intl.DateTimeFormat("es-AR", {
    timeZone: "UTC",
    weekday: "short",
    day: "numeric",
    month: "short",
    ...(style === "long" ? { year: "numeric" } : {}),
  }).format(value);
  return text.replace(/\./g, "");
}
