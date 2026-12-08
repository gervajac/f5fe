import type { Match } from "./types";

export type Outcome = "W" | "D" | "L";

export interface PlayerStats {
  name: string;
  pj: number;
  pg: number;
  pe: number;
  pp: number;
  /** % de victorias (0-100) */
  pct: number;
  /** últimos resultados, del más viejo al más nuevo (máx. 5) */
  form: Outcome[];
  winStreak: number;
  loseStreak: number;
  /** partidos seguidos sin perder */
  unbeaten: number;
  /** partidos seguidos presente, contando desde el último de la liga */
  attendance: number;
  bestWinStreak: number;
  lastPlayed: string | null;
}

export function outcomeFor(match: Match, name: string): Outcome | null {
  if (!match.result) return null;
  const in1 = match.team1.includes(name);
  if (!in1 && !match.team2.includes(name)) return null;
  if (match.result === "tie") return "D";
  return (match.result === "team1") === in1 ? "W" : "L";
}

export const played = (matches: Match[]) => matches.filter((m) => m.result !== null);

export function yearOf(match: Match): string {
  return match.date.slice(0, 4);
}

/** Años con partidos jugados, del más nuevo al más viejo. */
export function seasonsOf(matches: Match[]): string[] {
  return [...new Set(played(matches).map(yearOf))].sort().reverse();
}

export function bySeason(matches: Match[], season: string): Match[] {
  return season === "all" ? matches : matches.filter((m) => yearOf(m) === season);
}

/** Estadísticas por jugador. `matches` tiene que venir en orden cronológico. */
export function computeStats(matches: Match[]): PlayerStats[] {
  const done = played(matches);
  const log = new Map<string, { outcomes: Outcome[]; indexes: number[]; last: string }>();

  done.forEach((match, index) => {
    for (const name of [...match.team1, ...match.team2]) {
      const outcome = outcomeFor(match, name);
      if (!outcome) continue;
      let entry = log.get(name);
      if (!entry) log.set(name, (entry = { outcomes: [], indexes: [], last: match.date }));
      entry.outcomes.push(outcome);
      entry.indexes.push(index);
      entry.last = match.date;
    }
  });

  const result: PlayerStats[] = [];
  for (const [name, { outcomes, indexes, last }] of log) {
    const count = (o: Outcome) => outcomes.filter((x) => x === o).length;
    const trailing = (test: (o: Outcome) => boolean) => {
      let n = 0;
      for (let i = outcomes.length - 1; i >= 0 && test(outcomes[i]); i--) n++;
      return n;
    };
    let best = 0;
    let run = 0;
    for (const o of outcomes) {
      run = o === "W" ? run + 1 : 0;
      best = Math.max(best, run);
    }
    let attendance = 0;
    for (let i = indexes.length - 1, expected = done.length - 1; i >= 0 && indexes[i] === expected; i--, expected--) {
      attendance++;
    }
    const pj = outcomes.length;
    const pg = count("W");
    result.push({
      name,
      pj,
      pg,
      pe: count("D"),
      pp: count("L"),
      pct: pj ? Math.round((pg / pj) * 100) : 0,
      form: outcomes.slice(-5),
      winStreak: trailing((o) => o === "W"),
      loseStreak: trailing((o) => o === "L"),
      unbeaten: trailing((o) => o !== "L"),
      attendance,
      bestWinStreak: best,
      lastPlayed: last,
    });
  }
  return result;
}

export type SortKey = "pg" | "pj" | "pe" | "pp" | "pct";

/** Mínimo de partidos para figurar arriba cuando se ordena por porcentaje. */
export function minMatchesForPct(stats: PlayerStats[]): number {
  const max = Math.max(0, ...stats.map((s) => s.pj));
  return Math.max(1, Math.min(5, Math.ceil(max / 4)));
}

export function sortStats(stats: PlayerStats[], key: SortKey): PlayerStats[] {
  const min = minMatchesForPct(stats);
  return [...stats].sort((a, b) => {
    if (key === "pct") {
      const qa = a.pj >= min ? 1 : 0;
      const qb = b.pj >= min ? 1 : 0;
      if (qa !== qb) return qb - qa;
    }
    return b[key] - a[key] || b.pg - a.pg || b.pct - a.pct || a.pj - b.pj || a.name.localeCompare(b.name, "es");
  });
}

export interface Versus {
  name: string;
  pj: number;
  pg: number;
  pe: number;
  pp: number;
}

export interface PlayerDetail {
  partners: Versus[];
  rivals: Versus[];
  history: { match: Match; outcome: Outcome }[];
}

/** Con quién y contra quién jugó: pg/pp siempre desde el punto de vista del jugador. */
export function playerDetail(name: string, matches: Match[]): PlayerDetail {
  const partners = new Map<string, Versus>();
  const rivals = new Map<string, Versus>();
  const history: PlayerDetail["history"] = [];
  const bump = (map: Map<string, Versus>, other: string, outcome: Outcome) => {
    let v = map.get(other);
    if (!v) map.set(other, (v = { name: other, pj: 0, pg: 0, pe: 0, pp: 0 }));
    v.pj++;
    if (outcome === "W") v.pg++;
    else if (outcome === "D") v.pe++;
    else v.pp++;
  };
  for (const match of matches) {
    const outcome = outcomeFor(match, name);
    if (!outcome) continue;
    history.push({ match, outcome });
    const mine = match.team1.includes(name) ? match.team1 : match.team2;
    const theirs = mine === match.team1 ? match.team2 : match.team1;
    for (const other of mine) if (other !== name) bump(partners, other, outcome);
    for (const other of theirs) bump(rivals, other, outcome);
  }
  const order = (map: Map<string, Versus>) => [...map.values()].sort((a, b) => b.pj - a.pj || b.pg - a.pg);
  return { partners: order(partners), rivals: order(rivals), history: history.reverse() };
}

/** Puntaje de presencia reciente: ordena el armador con los habituales arriba. */
export function recencyScores(matches: Match[]): Map<string, number> {
  const scores = new Map<string, number>();
  const recent = matches.slice(-12);
  recent.forEach((match, i) => {
    const weight = i + 1; // los más nuevos pesan más
    for (const name of [...match.team1, ...match.team2]) scores.set(name, (scores.get(name) || 0) + weight);
  });
  for (const match of matches.slice(0, -12)) {
    for (const name of [...match.team1, ...match.team2]) scores.set(name, (scores.get(name) || 0) + 0.01);
  }
  return scores;
}

/** Nivel estimado 0-1, suavizado para que pocos partidos no den extremos. */
export function rating(stat: PlayerStats | undefined): number {
  if (!stat) return 0.5;
  return (stat.pg + stat.pe * 0.5 + 1) / (stat.pj + 2);
}

/**
 * Reparte en dos equipos parejos según `ratingOf`. Prueba todas las combinaciones
 * y elige al azar entre las más parejas, así cada toque puede dar un armado distinto.
 */
export function balanceTeams(
  names: string[],
  ratingOf: (name: string) => number,
  random: () => number = Math.random,
): [string[], string[]] {
  const n = names.length;
  if (n < 2) return [names.slice(), []];
  const size = Math.ceil(n / 2);
  const ratings = names.map(ratingOf);
  const total = ratings.reduce((a, b) => a + b, 0);
  const target = (total * size) / n;
  const options: { diff: number; picked: number[] }[] = [];
  const picked: number[] = [0]; // el primero siempre va al equipo 1: evita armados espejados

  const walk = (start: number, sum: number) => {
    if (picked.length === size) {
      options.push({ diff: Math.abs(sum - target), picked: picked.slice() });
      return;
    }
    for (let i = start; i <= n - (size - picked.length); i++) {
      picked.push(i);
      walk(i + 1, sum + ratings[i]);
      picked.pop();
    }
  };
  walk(1, ratings[0]);

  options.sort((a, b) => a.diff - b.diff);
  const close = options.filter((o) => o.diff <= options[0].diff + 0.05).slice(0, 12);
  const choice = new Set(close[Math.floor(random() * close.length)].picked);
  const team1 = names.filter((_, i) => choice.has(i));
  const team2 = names.filter((_, i) => !choice.has(i));
  return random() < 0.5 ? [team1, team2] : [team2, team1];
}

export function shuffleTeams(names: string[], random: () => number = Math.random): [string[], string[]] {
  const pool = names.slice();
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  const half = Math.ceil(pool.length / 2);
  return [pool.slice(0, half), pool.slice(half)];
}
