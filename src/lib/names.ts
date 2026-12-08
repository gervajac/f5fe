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
