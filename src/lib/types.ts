export type Result = "team1" | "team2" | "tie" | null;

export interface LeagueInfo {
  _id: string;
  name: string;
  days: string;
  stadium: string;
  hour: string;
  matchCount?: number;
  playerCount?: number;
}

export interface Player {
  _id: string;
  fullname: string;
  image: string | null;
  /** igual en todos los jugadores que son la misma persona (otra liga, otro nombre) */
  person: string | null;
}

export interface PlayerWithLeagues extends Player {
  leagues: { _id: string; name: string }[];
}

/** Partidos de una persona en una liga, con el nombre que usa ahí. */
export interface CareerEntry {
  league: { _id: string; name: string };
  player: Player;
  matches: Match[];
}

export interface Match {
  _id: string;
  date: string;
  team1: string[];
  team2: string[];
  result: Result;
  team1Goals: number | null;
  team2Goals: number | null;
}

export interface LeagueData {
  league: LeagueInfo;
  players: Player[];
  matches: Match[];
}

export interface MatchInput {
  date: string;
  team1: string[];
  team2: string[];
  result: Result;
  team1Goals: number | null;
  team2Goals: number | null;
}
