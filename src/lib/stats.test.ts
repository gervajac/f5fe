import { describe, expect, it } from "vitest";
import { balanceTeams, computeStats, outcomeFor, playerDetail, seasonsOf, sortStats } from "./stats";
import { suggestDates, weekdayOf, formatDate } from "./dates";
import { looksLikeSamePerson, parsePastedList, shortNames } from "./names";
import { defaultSeason } from "../derived";
import type { Match, Result } from "./types";

let id = 0;
const match = (date: string, team1: string[], team2: string[], result: Result): Match => ({
  _id: String(++id),
  date: `${date}T00:00:00.000Z`,
  team1,
  team2,
  result,
  team1Goals: null,
  team2Goals: null,
});

const matches = [
  match("2024-06-03", ["A", "B"], ["C", "D"], "team1"),
  match("2024-06-10", ["A", "C"], ["B", "D"], "tie"),
  match("2025-01-06", ["A", "D"], ["B", "E"], "team1"),
  match("2025-01-13", ["A", "B"], ["C", "E"], "team2"),
  match("2025-01-20", ["A", "B"], ["C", "D"], null), // pendiente: no cuenta
];

describe("estadísticas", () => {
  const stats = new Map(computeStats(matches).map((s) => [s.name, s]));

  it("cuenta PJ / PG / PE / PP y deja afuera los pendientes", () => {
    expect(stats.get("A")).toMatchObject({ pj: 4, pg: 2, pe: 1, pp: 1, pct: 50 });
    expect(stats.get("D")).toMatchObject({ pj: 3, pg: 1, pe: 1, pp: 1 });
    expect(stats.get("E")).toMatchObject({ pj: 2, pg: 1, pe: 0, pp: 1 });
  });

  it("calcula rachas, forma y asistencia", () => {
    expect(stats.get("A")).toMatchObject({ form: ["W", "D", "W", "L"], winStreak: 0, loseStreak: 1, attendance: 4, bestWinStreak: 1 });
    expect(stats.get("C")).toMatchObject({ winStreak: 1, unbeaten: 2, attendance: 1 });
    expect(stats.get("D")).toMatchObject({ attendance: 0, winStreak: 1 });
  });

  it("empate vale para los dos equipos", () => {
    expect(outcomeFor(matches[1], "A")).toBe("D");
    expect(outcomeFor(matches[1], "D")).toBe("D");
    expect(outcomeFor(matches[1], "E")).toBeNull();
  });

  it("ordena y separa por temporada", () => {
    expect(sortStats([...stats.values()], "pg")[0].name).toBe("A");
    expect(seasonsOf(matches)).toEqual(["2025", "2024"]);
  });

  it("detalle del jugador: socios y rivales", () => {
    const detail = playerDetail("A", matches);
    expect(detail.partners.find((p) => p.name === "B")).toMatchObject({ pj: 2, pg: 1, pp: 1 });
    expect(detail.rivals.find((p) => p.name === "C")).toMatchObject({ pj: 2, pg: 1, pp: 1 });
    expect(detail.history).toHaveLength(4);
    expect(detail.history[0].match.date).toContain("2025-01-13");
  });
});

describe("armado de equipos", () => {
  it("reparte parejo y no pierde ni repite jugadores", () => {
    const names = ["a", "b", "c", "d", "e", "f", "g", "h", "i", "j"];
    const level: Record<string, number> = { a: 0.9, b: 0.8, c: 0.7, d: 0.6, e: 0.5, f: 0.5, g: 0.4, h: 0.3, i: 0.2, j: 0.1 };
    const [t1, t2] = balanceTeams(names, (n) => level[n]);
    expect(t1).toHaveLength(5);
    expect(t2).toHaveLength(5);
    expect([...t1, ...t2].sort()).toEqual(names);
    const sum = (team: string[]) => team.reduce((acc, n) => acc + level[n], 0);
    expect(Math.abs(sum(t1) - sum(t2))).toBeLessThanOrEqual(0.11);
  });

  it("anda con cantidad impar", () => {
    const [t1, t2] = balanceTeams(["a", "b", "c"], () => 0.5);
    expect(t1.length + t2.length).toBe(3);
  });
});

describe("fechas", () => {
  it("reconoce el día de la liga", () => {
    expect(weekdayOf("miercoles")).toBe(3);
    expect(weekdayOf("Miércoles")).toBe(3);
    expect(weekdayOf("lunes")).toBe(1);
    expect(weekdayOf("cuando se pueda")).toBeNull();
  });

  it("sugiere la fecha según el día en que se carga", () => {
    // 2026-12-08 es martes
    expect(suggestDates("lunes", "2026-12-08").initial).toBe("2026-12-07"); // se jugó ayer
    expect(suggestDates("miercoles", "2026-12-08").initial).toBe("2026-12-09"); // se juega mañana
    expect(suggestDates("martes", "2026-12-08").initial).toBe("2026-12-08");
    expect(suggestDates("lunes", "2026-12-08").options.map((o) => o.iso)).toEqual(["2026-12-07", "2026-12-08", "2026-12-14"]);
  });

  it("no corre la fecha por la zona horaria", () => {
    expect(formatDate("2025-11-12T00:00:00.000Z")).toMatch(/12/);
    expect(formatDate("2025-11-12T00:00:00.000Z")).toMatch(/mi[ée]/);
  });
});

describe("nombres", () => {
  const names = ["Gervasio Jacob", "Guido Jacob", "Guido Perez", "Francis Jacob", "Tomi Leaniz"];
  const score = (n: string) => (n === "Guido Jacob" ? 10 : 1);

  it("interpreta una lista pegada de WhatsApp", () => {
    const lines = parsePastedList("1. Gerva ⚽\n2- guido\n3) Tomi leaniz\n4. Pepe\n\n", names, score);
    expect(lines.map((l) => l.match)).toEqual(["Gervasio Jacob", "Guido Jacob", "Tomi Leaniz", null]);
    expect(lines[3].text).toBe("Pepe");
  });

  it("no asigna el mismo jugador dos veces", () => {
    const lines = parsePastedList("Guido\nGuido", names, score);
    expect(lines.map((l) => l.match)).toEqual(["Guido Jacob", "Guido Perez"]);
  });

  it("sugiere quién es la misma persona en otra liga", () => {
    const same: [string, string][] = [
      ["Gervasio Jacob", "Gerva Jacob"],
      ["Dario Jacob", "Dario Agustin Jacob"],
      ["Damian Jacob", "Damian Jacob Falcone"],
      ["Franco Enrique Maier", "Franco Maier"],
      ["Juan Wagner", "Juan Wagnerr"],
      ["Bufa Gottig", "Bufa Gotig"],
      ["Matias Mildenberger", "Mati milden"],
      ["Roman Ruiz Moreno", "Roman R Moreno"],
      ["Catriel Bauer", "Catriel"],
      ["Eric Jacob", "Eric  Jacob"],
      ["Luciano Goette", "Lucho Goette"],
      ["Tomi Leaniz", "Tomas Leaniz"],
    ];
    for (const [a, b] of same) expect([a, b, looksLikeSamePerson(a, b)]).toEqual([a, b, true]);
    const different: [string, string][] = [
      ["Dario Jacob", "Damian Jacob Falcone"],
      ["Elias Jacob", "Eric  Jacob"],
      ["Gervasio Jacob", "Guido Raul Jacob"],
      ["Tati Goette", "Lucho Goette"],
      ["Juan Wagner", "Juan Bolzan"],
      ["Juanjo Weinbinder", "Juan Wagnerr"],
      ["Mauro Usinger", "Lautaro Usinger"],
      ["Francis Jacob", "Fran Boretto"],
      ["Leo Erhardt", "Leo vera"],
    ];
    for (const [a, b] of different) expect([a, b, looksLikeSamePerson(a, b)]).toEqual([a, b, false]);
  });

  it("temporada por defecto: el año en curso o el último con partidos", () => {
    expect(defaultSeason(["2026", "2025", "2024"], "2026")).toBe("2026");
    expect(defaultSeason(["2025", "2024"], "2026")).toBe("2025");
    expect(defaultSeason([], "2026")).toBe("all");
  });

  it("acorta nombres sin ambigüedad", () => {
    const short = shortNames(names);
    expect(short.get("Gervasio Jacob")).toBe("Gervasio");
    expect(short.get("Guido Perez")).toBe("Guido P.");
  });
});
