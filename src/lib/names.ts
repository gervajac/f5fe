import { normalize } from "./dates";

export function firstName(fullname: string): string {
  return fullname.trim().split(/\s+/)[0] || fullname;
}

export function initials(fullname: string): string {
  const parts = fullname.trim().split(/\s+/);
  return ((parts[0]?.[0] || "") + (parts[1]?.[0] || "")).toUpperCase();
}

/** Nombre corto sin ambigüedad dentro de un grupo: "Guido" o "Guido J." si hay dos Guidos. */
export function shortNames(names: string[]): Map<string, string> {
  const counts = new Map<string, number>();
  for (const name of names) counts.set(firstName(name), (counts.get(firstName(name)) || 0) + 1);
  const result = new Map<string, string>();
  for (const name of names) {
    const first = firstName(name);
    const rest = name.trim().split(/\s+/).slice(1);
    result.set(name, (counts.get(first) || 0) > 1 && rest.length ? `${first} ${rest[rest.length - 1][0]}.` : first);
  }
  return result;
}

export function matchesSearch(fullname: string, query: string): boolean {
  const q = normalize(query);
  if (!q) return true;
  const name = normalize(fullname);
  return q.split(" ").every((token) => name.split(" ").some((part) => part.startsWith(token)) || name.includes(token));
}

export interface PastedLine {
  text: string;
  match: string | null;
}

/**
 * Interpreta una lista pegada (WhatsApp): saca numeración, viñetas y emojis,
 * y busca cada renglón entre los jugadores. Ante varios candidatos gana el más habitual.
 */
export function parsePastedList(text: string, names: string[], score: (name: string) => number): PastedLine[] {
  const taken = new Set<string>();
  const lines = text
    .split(/[\n,;]+/)
    .map((line) =>
      line
        .replace(/^[\s\d.\-)*•·:]+/, "")
        .replace(/[^\p{L}\p{N}\s.'-]/gu, " ")
        .replace(/\s+/g, " ")
        .trim(),
    )
    .filter((line) => line.length >= 2 && /\p{L}/u.test(line));

  return lines.map((line) => {
    const tokens = normalize(line).split(" ");
    const candidates = names.filter((name) => {
      if (taken.has(name)) return false;
      const parts = normalize(name).split(" ");
      return tokens.every((token) => parts.some((part) => part.startsWith(token)));
    });
    const exact = candidates.find((name) => normalize(name) === normalize(line));
    const match = exact || candidates.sort((a, b) => score(b) - score(a))[0] || null;
    if (match) taken.add(match);
    return { text: line, match };
  });
}

function editDistance(a: string, b: string): number {
  const row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    let previous = row[0];
    row[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const current = row[j];
      row[j] = Math.min(row[j] + 1, row[j - 1] + 1, previous + (a[i - 1] === b[j - 1] ? 0 : 1));
      previous = current;
    }
  }
  return row[b.length];
}

function commonPrefix(a: string, b: string): number {
  let n = 0;
  while (n < a.length && n < b.length && a[n] === b[n]) n++;
  return n;
}

/**
 * ¿Dos nombres parecen la misma persona? ("Gerva Jacob" / "Gervasio Jacob", "Juan Wagner" / "Juan Wagnerr").
 * Solo sugiere: la confirmación siempre es de quien administra.
 */
export function looksLikeSamePerson(a: string, b: string): boolean {
  const ta = normalize(a).split(" ");
  const tb = normalize(b).split(" ");
  const first = (x: string, y: string) =>
    x === y || commonPrefix(x, y) >= 3 || (Math.min(x.length, y.length) >= 4 && editDistance(x, y) <= 1);
  if (!first(ta[0], tb[0])) return false;
  // Un nombre suelto ("Catriel") alcanza si coincide bien con el otro
  if (ta.length === 1 || tb.length === 1) return ta[0] === tb[0] || commonPrefix(ta[0], tb[0]) >= 5;
  const surname = (x: string, y: string) =>
    x === y || (Math.min(x.length, y.length) >= 4 && (editDistance(x, y) <= 1 || x.startsWith(y) || y.startsWith(x)));
  return ta.slice(1).some((x) => tb.slice(1).some((y) => surname(x, y)));
}
