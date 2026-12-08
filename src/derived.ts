import { useMemo } from "react";
import { shortNames } from "./lib/names";
import { bySeason, computeStats, seasonsOf, type PlayerStats } from "./lib/stats";
import type { Match, Player } from "./lib/types";
import { useStore } from "./store";

const NO_MATCHES: Match[] = [];
const NO_PLAYERS: Player[] = [];

/** Todo lo que se calcula a partir de la liga cargada, memorizado una sola vez por cambio de datos. */
export function useDerived() {
  const { data, season } = useStore();
  const matches = data?.matches ?? NO_MATCHES;
  const players = data?.players ?? NO_PLAYERS;

  return useMemo(() => {
    const stats = computeStats(matches);
    const seasonMatches = bySeason(matches, season);
    const seasonStats = season === "all" ? stats : computeStats(seasonMatches);
    return {
      matches,
      players,
      pending: matches.filter((m) => m.result === null),
      seasons: seasonsOf(matches),
      seasonMatches,
      /** histórico completo: rachas actuales, perfiles, armado de equipos */
      stats,
      statsByName: new Map<string, PlayerStats>(stats.map((s) => [s.name, s])),
      /** según la temporada elegida */
      seasonStats,
      playerByName: new Map<string, Player>(players.map((p) => [p.fullname, p])),
      short: shortNames(players.map((p) => p.fullname)),
    };
  }, [matches, players, season]);
}
