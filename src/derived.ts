import { useMemo } from "react";
import { shortNames } from "./lib/names";
import { bySeason, computeStats, seasonsOf, type PlayerStats } from "./lib/stats";
import type { Match, Player } from "./lib/types";
import { useStore } from "./store";

const NO_MATCHES: Match[] = [];
const NO_PLAYERS: Player[] = [];

/** Temporada que se muestra si nadie eligió: el año en curso, o el último con partidos. */
export function defaultSeason(seasons: string[], thisYear: string = String(new Date().getFullYear())): string {
  if (seasons.includes(thisYear)) return thisYear;
  return seasons[0] ?? "all";
}

/** Todo lo que se calcula a partir de la liga cargada, memorizado una sola vez por cambio de datos. */
export function useDerived() {
  const { data, season: chosen } = useStore();
  const matches = data?.matches ?? NO_MATCHES;
  const players = data?.players ?? NO_PLAYERS;

  return useMemo(() => {
    const stats = computeStats(matches);
    const seasons = seasonsOf(matches);
    const season = chosen ?? defaultSeason(seasons);
    const seasonMatches = bySeason(matches, season);
    const seasonStats = season === "all" ? stats : computeStats(seasonMatches);
    return {
      matches,
      players,
      pending: matches.filter((m) => m.result === null),
      seasons,
      /** temporada en pantalla: un año o "all" (histórico) */
      season,
      seasonLabel: season === "all" ? "histórico" : season,
      seasonMatches,
      /** histórico completo: rachas actuales y armado de equipos */
      stats,
      statsByName: new Map<string, PlayerStats>(stats.map((s) => [s.name, s])),
      /** según la temporada elegida */
      seasonStats,
      playerByName: new Map<string, Player>(players.map((p) => [p.fullname, p])),
      short: shortNames(players.map((p) => p.fullname)),
    };
  }, [matches, players, chosen]);
}
